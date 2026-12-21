// Data access for pieces (`item_units`, ADR 0040): the only module that reads or writes them. An
// item's stock is one row per physical piece; most pieces carry no label (bulk, « vrac »).
import { type Database, sql } from 'remix/data-table'
import { sqlArray } from './sql-array.ts'
import type { ArchiveReason, ItemCondition } from './tables.ts'

/**
 * The stock an item shows, read from its pieces: how many, where most of them are, their most common
 * condition, and the serial number of a single piece. An archived item counts its retired pieces,
 * so its page still says what it was. Joined as `st` on `items i`.
 */
export const stockJoin = sql`
  left join lateral (
    select count(*)::int as quantity,
           mode() within group (order by u.location_id) as location_id,
           mode() within group (order by u.condition) as condition,
           case when count(*) = 1 then min(u.serial_number) end as serial_number
    from item_units u
    where u.item_id = i.id and (u.retired_at is null or i.archived_at is not null)
  ) st on true
`

/** The stock columns of `stockJoin`, named as `Item` carries them. */
export const stockColumns = sql`
  coalesce(st.quantity, 0) as quantity, st.location_id, st.condition, st.serial_number
`

/** Where pieces are created, and in which state. */
export interface NewPieces {
  itemId: string
  ownerId: string
  locationId: string
  quantity: number
  condition: ItemCondition | null
  /** Goes to the piece when there is one; never shared by several pieces. */
  serialNumber: string | null
}

/** Creates the unlabelled pieces of one or several items, in one statement per 500 items. */
export async function addPieces(db: Database, list: readonly NewPieces[]): Promise<void> {
  for (let start = 0; start < list.length; start += 500) {
    const chunk = list.slice(start, start + 500)
    await db.exec(sql`
      insert into item_units (item_id, owner_id, location_id, condition, serial_number)
      select p.item_id, p.owner_id, p.location_id, p.condition,
             case when p.quantity = 1 then p.serial_number end
      from unnest(
        ${sqlArray(chunk.map((p) => p.itemId))}::uuid[], ${sqlArray(chunk.map((p) => p.ownerId))}::uuid[],
        ${sqlArray(chunk.map((p) => p.locationId))}::uuid[], ${sqlArray(chunk.map((p) => p.condition))}::text[],
        ${sqlArray(chunk.map((p) => p.quantity))}::int[], ${sqlArray(chunk.map((p) => p.serialNumber))}::text[]
      ) as p(item_id, owner_id, location_id, condition, quantity, serial_number),
      generate_series(1, p.quantity)
    `)
  }
}

/** What an item's form or an import sets on its stock; null leaves that part as it is. */
export interface StockChange {
  quantity: number
  /**
   * The condition every piece takes; `undefined` leaves each piece's own, so a quantity change
   * never erases « 2 to repair » among 40 good ones. New pieces take it, or the most common one.
   */
  condition: ItemCondition | null | undefined
  serialNumber: string | null
  /** Where the pieces go; null keeps them where they are. */
  locationId: string | null
}

/**
 * Brings an item's pieces in line with its form (US-0.11.1): moves them, sets their condition, adds
 * or removes unlabelled pieces, and puts the serial number on a single piece. Pieces in a kit stay
 * with their kit. Removed pieces are the newest unlabelled ones; a piece with a history is retired
 * rather than deleted.
 */
export async function setStock(db: Database, itemId: string, change: StockChange): Promise<void> {
  const owner = await db.exec(sql`select owner_id from items where id = ${itemId}`)
  const ownerId = owner.rows?.[0]?.owner_id
  if (ownerId == null) return
  const item = { id: itemId, owner_id: String(ownerId) }
  if (change.locationId !== null) await movePieces(db, item.id, change.locationId)
  if (change.condition !== undefined) {
    await db.exec(sql`
      update item_units set condition = ${change.condition}, updated_at = now()
      where item_id = ${item.id} and retired_at is null
        and condition is distinct from ${change.condition}
    `)
  }
  const counted = await db.exec(sql`
    select count(*)::int as n,
           mode() within group (order by location_id) as location_id,
           mode() within group (order by condition) as condition
    from item_units where item_id = ${item.id} and retired_at is null
  `)
  const current = Number(counted.rows?.[0]?.n ?? 0)
  const here = counted.rows?.[0]?.location_id
  const usual = (counted.rows?.[0]?.condition ?? null) as ItemCondition | null
  const locationId = change.locationId ?? (here == null ? null : String(here))
  if (change.quantity > current && locationId !== null) {
    await addPieces(db, [
      {
        itemId: item.id,
        ownerId: item.owner_id,
        locationId,
        quantity: change.quantity - current,
        condition: change.condition === undefined ? usual : change.condition,
        serialNumber: null,
      },
    ])
  } else if (change.quantity < current) {
    await removePieces(db, item.id, current - change.quantity)
  }
  if (change.quantity === 1) {
    await db.exec(sql`
      update item_units set serial_number = ${change.serialNumber}, updated_at = now()
      where item_id = ${item.id} and retired_at is null
        and serial_number is distinct from ${change.serialNumber}
    `)
  }
}

/**
 * Removes the newest unlabelled pieces first, those whose QR label was printed last; one with a
 * condition report or a printed label (US-1.1.4) is retired instead, so its code still answers.
 */
async function removePieces(db: Database, itemId: string, count: number): Promise<void> {
  const picked = await db.exec(sql`
    select u.id,
           u.labelled_at is not null
             or exists (select 1 from condition_reports r where r.unit_id = u.id) as has_history
    from item_units u
    where u.item_id = ${itemId} and u.retired_at is null
    order by u.label is not null, u.labelled_at is not null, u.kit_id is not null,
             u.created_at desc, u.id
    limit ${count}
  `)
  const rows = picked.rows ?? []
  const toDelete = rows.filter((row) => row.has_history !== true).map((row) => String(row.id))
  const toRetire = rows.filter((row) => row.has_history === true).map((row) => String(row.id))
  if (toDelete.length > 0) {
    await db.exec(sql`delete from item_units where id = any(${sqlArray(toDelete)}::uuid[])`)
  }
  if (toRetire.length > 0) {
    await db.exec(sql`
      update item_units set retired_at = now(), retire_reason = 'other', kit_id = null,
        updated_at = now()
      where id = any(${sqlArray(toRetire)}::uuid[])
    `)
  }
}

/** Stores an item's pieces in another location; pieces in a kit move only with their kit. */
export async function movePieces(db: Database, itemId: string, locationId: string): Promise<void> {
  await db.exec(sql`
    update item_units set location_id = ${locationId}, updated_at = now()
    where item_id = ${itemId} and retired_at is null and kit_id is null
      and location_id <> ${locationId}
  `)
}

/** Why a piece left: an item's archive reason, « moderated » being « other » for its pieces. */
function retireReasonOf(reason: ArchiveReason): 'sold' | 'lost' | 'broken' | 'other' {
  return reason === 'moderated' ? 'other' : reason
}

/** Retires every active piece of an archived item, with the item's reason. */
export async function retirePiecesOf(
  db: Database,
  itemId: string,
  reason: ArchiveReason,
): Promise<void> {
  await db.exec(sql`
    update item_units
    set retired_at = now(), retire_reason = ${retireReasonOf(reason)}, kit_id = null, updated_at = now()
    where item_id = ${itemId} and retired_at is null
  `)
}

/** True when pieces, retired ones included, are stored in the location: it cannot be deleted. */
export async function locationHoldsPieces(db: Database, locationId: string): Promise<boolean> {
  const result = await db.exec(sql`
    select 1 from item_units where location_id = ${locationId} limit 1
  `)
  return (result.rows?.length ?? 0) > 0
}

/** Why pieces leave the inventory; `error` deletes pieces entered by mistake (US-0.11.6). */
export const pieceRemovalReasons = ['sold', 'lost', 'broken', 'other', 'error'] as const
export type PieceRemovalReason = (typeof pieceRemovalReasons)[number]

/** One labelled piece, as an item's page lists it. */
export interface LabelledPiece {
  id: string
  label: string
  serialNumber: string | null
}

/** Active pieces of an item that share a location, a condition and a kit (US-0.11.2). */
export interface StockGroup {
  locationId: string
  locationName: string
  city: string
  condition: ItemCondition | null
  kitId: string | null
  kitLabel: string | null
  /** Unlabelled pieces: the bulk (« vrac ») of this group. */
  anonymous: number
  labelled: LabelledPiece[]
}

/** An item's active pieces by place, condition and kit, the bulk counted, labels listed. */
export async function listStockGroups(db: Database, itemId: string): Promise<StockGroup[]> {
  const result = await db.exec(sql`
    select u.location_id, l.name as location_name, l.city, u.condition, u.kit_id,
           k.label as kit_label,
           count(*) filter (where u.label is null)::int as anonymous,
           coalesce(
             json_agg(json_build_object('id', u.id, 'label', u.label, 'serial', u.serial_number)
                      order by u.label) filter (where u.label is not null),
             '[]'
           ) as labelled
    from item_units u
    join locations l on l.id = u.location_id
    left join kits k on k.id = u.kit_id
    where u.item_id = ${itemId} and u.retired_at is null
    group by u.location_id, l.name, l.city, u.condition, u.kit_id, k.label
    order by count(*) desc, l.name, u.condition nulls last, k.label nulls first
  `)
  return (result.rows ?? []).map((row) => ({
    locationId: String(row.location_id),
    locationName: String(row.location_name),
    city: String(row.city),
    condition: (row.condition ?? null) as ItemCondition | null,
    kitId: row.kit_id == null ? null : String(row.kit_id),
    kitLabel: row.kit_label == null ? null : String(row.kit_label),
    anonymous: Number(row.anonymous),
    labelled: (row.labelled as { id: string; label: string; serial: string | null }[]).map((p) => ({
      id: p.id,
      label: p.label,
      serialNumber: p.serial,
    })),
  }))
}

/** The unlabelled pieces of one place and condition: outside kits, or in the kit named. */
export interface PieceGroup {
  itemId: string
  locationId: string
  condition: ItemCondition | null
  kitId?: string | null
}

/** What an operation acts on: some pieces of a group, or one piece, labelled or not. */
export type PieceTarget = PieceGroup | { itemId: string; unitId: string }

/** The active pieces a target names. */
function piecesOf(target: PieceTarget) {
  if ('unitId' in target) {
    return sql`id = ${target.unitId} and item_id = ${target.itemId} and retired_at is null`
  }
  return sql`
    item_id = ${target.itemId} and location_id = ${target.locationId}
      and condition is not distinct from ${target.condition}
      and kit_id is not distinct from ${target.kitId ?? null}
      and label is null and retired_at is null
  `
}

/**
 * Picks `count` pieces of a target, newest first and those with a printed QR label last
 * (US-1.1.4), and locks them; fewer when it holds fewer.
 */
async function pickPieces(db: Database, target: PieceTarget, count: number): Promise<string[]> {
  const result = await db.exec(sql`
    select id from item_units
    where ${piecesOf(target)}
    order by labelled_at is not null, created_at desc, id
    limit ${count}
    for update skip locked
  `)
  return (result.rows ?? []).map((row) => String(row.id))
}

/**
 * Moves some pieces of a target to a location (US-0.11.3); those in a kit leave it, since a kit's
 * pieces sit where it sits. Returns how many moved.
 */
export async function moveSomePieces(
  db: Database,
  target: PieceTarget,
  count: number,
  toLocationId: string,
): Promise<number> {
  const ids = await pickPieces(db, target, count)
  if (ids.length === 0) return 0
  await db.exec(sql`
    update item_units set location_id = ${toLocationId}, kit_id = null, updated_at = now()
    where id = any(${sqlArray(ids)}::uuid[])
  `)
  return ids.length
}

/**
 * Puts some pieces of a target into a kit of their owner (US-0.11.5); they join its location.
 * Returns how many went in: none when the kit is gone or belongs to someone else.
 */
export async function putPiecesInKit(
  db: Database,
  target: PieceTarget,
  count: number,
  kitId: string,
): Promise<number> {
  const ids = await pickPieces(db, target, count)
  if (ids.length === 0) return 0
  const result = await db.exec(sql`
    update item_units u set kit_id = k.id, location_id = k.location_id, updated_at = now()
    from kits k
    where u.id = any(${sqlArray(ids)}::uuid[]) and k.id = ${kitId} and k.retired_at is null
      and k.owner_id = u.owner_id
    returning u.id
  `)
  return result.rows?.length ?? 0
}

/**
 * Some pieces of a target change condition (US-0.11.3): one dated report for them, with its
 * author, attached to the piece when the target is one. Returns how many changed.
 */
export async function reportSomePieces(
  db: Database,
  target: PieceTarget,
  count: number,
  report: { condition: ItemCondition; note: string | null; reportedBy: string },
): Promise<number> {
  const ids = await pickPieces(db, target, count)
  if (ids.length === 0) return 0
  await db.exec(sql`
    update item_units set condition = ${report.condition}, updated_at = now()
    where id = any(${sqlArray(ids)}::uuid[])
  `)
  await db.exec(sql`
    insert into condition_reports (item_id, unit_id, condition, quantity, note, reported_by)
    values (${target.itemId}, ${'unitId' in target ? target.unitId : null}, ${report.condition},
            ${ids.length}, ${report.note}, ${report.reportedBy})
  `)
  return ids.length
}

/** Which unique index a failed write hit: the owner's labels, or the item's serial numbers. */
export function pieceConflictOf(error: unknown): 'label' | 'serial' | null {
  const { code, constraint, cause } = (error ?? {}) as Record<string, unknown>
  if (code === '23505' && constraint === 'item_units_label_uq') return 'label'
  if (code === '23505' && constraint === 'item_units_serial_uq') return 'serial'
  return cause !== undefined && cause !== error ? pieceConflictOf(cause) : null
}

/** Whether the owner already gives this label to another piece, compared as the index does. */
export async function pieceLabelTaken(
  db: Database,
  ownerId: string,
  label: string,
  exceptUnitId: string | null = null,
): Promise<boolean> {
  const result = await db.exec(sql`
    select 1 from item_units
    where owner_id = ${ownerId} and label is not null and inv_fold(label) = inv_fold(${label})
      and id is distinct from ${exceptUnitId}::uuid
    limit 1
  `)
  return (result.rows?.length ?? 0) > 0
}

/**
 * Gives one piece of a target its label and serial number (US-0.11.4), or takes them away with a
 * null label: it goes back to the bulk. Returns its ID, or null when the target is empty.
 */
export async function labelPiece(
  db: Database,
  target: PieceTarget,
  label: string | null,
  serialNumber: string | null,
): Promise<string | null> {
  const [id] = await pickPieces(db, target, 1)
  if (id === undefined) return null
  await db.exec(sql`
    update item_units set label = ${label}, serial_number = ${serialNumber}, updated_at = now()
    where id = ${id}
  `)
  return id
}

/**
 * Some pieces of a target leave (US-0.11.6): sold, lost, broken or other ones are retired
 * and keep their history; pieces entered by mistake are deleted, unless one has a history, which
 * is then retired as « other ». Returns how many left.
 */
export async function removeSomePieces(
  db: Database,
  target: PieceTarget,
  count: number,
  reason: PieceRemovalReason,
): Promise<number> {
  const ids = await pickPieces(db, target, count)
  if (ids.length === 0) return 0
  if (reason === 'error') {
    await db.exec(sql`
      delete from item_units u where u.id = any(${sqlArray(ids)}::uuid[]) and u.labelled_at is null
        and not exists (select 1 from condition_reports r where r.unit_id = u.id)
    `)
  }
  await db.exec(sql`
    update item_units
    set retired_at = now(), retire_reason = ${reason === 'error' ? 'other' : reason},
        kit_id = null, updated_at = now()
    where id = any(${sqlArray(ids)}::uuid[]) and retired_at is null
  `)
  return ids.length
}

/** How many active pieces of an item are at a location in a condition, those in kits apart. */
export interface StockCell {
  locationId: string
  condition: ItemCondition | null
  count: number
  /** Pieces of the cell held in a kit: they move with their kit only. */
  inKits: number
}

/** The stock cells of several items at once, for the import: item ID → cells. */
export async function listStockCells(
  db: Database,
  itemIds: readonly string[],
): Promise<Map<string, StockCell[]>> {
  const cells = new Map<string, StockCell[]>()
  if (itemIds.length === 0) return cells
  const result = await db.exec(sql`
    select item_id, location_id, condition, count(*)::int as n,
           count(*) filter (where kit_id is not null)::int as in_kits
    from item_units
    where item_id = any(${sqlArray([...itemIds])}::uuid[]) and retired_at is null
    group by item_id, location_id, condition
  `)
  for (const row of result.rows ?? []) {
    const id = String(row.item_id)
    const list = cells.get(id) ?? []
    list.push({
      locationId: String(row.location_id),
      condition: (row.condition ?? null) as ItemCondition | null,
      count: Number(row.n),
      inKits: Number(row.in_kits),
    })
    cells.set(id, list)
  }
  return cells
}

/** A cell an import asks for: this many pieces at this location in this condition. */
export interface WantedCell {
  locationId: string
  condition: ItemCondition | null
  count: number
}

const cellKey = (cell: { locationId: string; condition: ItemCondition | null }) =>
  `${cell.locationId}|${cell.condition ?? ''}`

/**
 * Spreads an item's pieces as an import's rows say (US-0.11.7): pieces a cell has in excess move
 * to the cells that lack some (unlabelled ones first, never pieces in a kit); what is still missing
 * is added, what is still in excess is removed (retired when it has a history). The caller checked
 * that no cell asks for fewer pieces than its kits hold.
 */
export async function setDistribution(
  db: Database,
  itemId: string,
  wanted: readonly WantedCell[],
): Promise<void> {
  const owner = await db.exec(sql`select owner_id from items where id = ${itemId}`)
  const ownerId = owner.rows?.[0]?.owner_id
  if (ownerId == null) return
  const units = await db.exec(sql`
    select id, location_id, condition, kit_id is not null as in_kit
    from item_units where item_id = ${itemId} and retired_at is null
    order by label is not null, labelled_at is not null, created_at desc, id
    for update
  `)
  const want = new Map(wanted.map((cell) => [cellKey(cell), cell.count]))
  const byCell = new Map<string, { id: string; inKit: boolean }[]>()
  for (const row of units.rows ?? []) {
    const key = cellKey({
      locationId: String(row.location_id),
      condition: (row.condition ?? null) as ItemCondition | null,
    })
    byCell.set(key, [
      ...(byCell.get(key) ?? []),
      { id: String(row.id), inKit: row.in_kit === true },
    ])
  }
  // Pieces a cell has beyond what is wanted there, kits excepted.
  const spare: string[] = []
  for (const [key, pieces] of byCell) {
    const excess = pieces.length - (want.get(key) ?? 0)
    if (excess > 0) {
      spare.push(
        ...pieces
          .filter((piece) => !piece.inKit)
          .slice(0, excess)
          .map((piece) => piece.id),
      )
    }
  }
  for (const cell of wanted) {
    let missing = cell.count - (byCell.get(cellKey(cell))?.length ?? 0)
    if (missing <= 0) continue
    const moved = spare.splice(0, missing)
    if (moved.length > 0) {
      await db.exec(sql`
        update item_units
        set location_id = ${cell.locationId}, condition = ${cell.condition}, updated_at = now()
        where id = any(${sqlArray(moved)}::uuid[])
      `)
      missing -= moved.length
    }
    if (missing > 0) {
      await addPieces(db, [
        {
          itemId,
          ownerId: String(ownerId),
          locationId: cell.locationId,
          quantity: missing,
          condition: cell.condition,
          serialNumber: null,
        },
      ])
    }
  }
  if (spare.length > 0) await removeUnits(db, spare)
}

/** Deletes the given pieces, or retires those with a condition report or a printed QR label. */
async function removeUnits(db: Database, ids: readonly string[]): Promise<void> {
  await db.exec(sql`
    update item_units set retired_at = now(), retire_reason = 'other', kit_id = null,
      updated_at = now()
    where id = any(${sqlArray([...ids])}::uuid[])
      and (labelled_at is not null
        or exists (select 1 from condition_reports r where r.unit_id = item_units.id))
  `)
  await db.exec(sql`
    delete from item_units
    where id = any(${sqlArray([...ids])}::uuid[]) and retired_at is null
  `)
}
