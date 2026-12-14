// Data access for pieces (`item_units`, ADR 0040): the only module that reads or writes them. An
// item's stock is one row per physical piece; most pieces carry no label (bulk, « vrac »).
import { type Database, sql } from 'remix/data-table'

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
        ${chunk.map((p) => p.itemId)}::uuid[], ${chunk.map((p) => p.ownerId)}::uuid[],
        ${chunk.map((p) => p.locationId)}::uuid[], ${chunk.map((p) => p.condition)}::text[],
        ${chunk.map((p) => p.quantity)}::int[], ${chunk.map((p) => p.serialNumber)}::text[]
      ) as p(item_id, owner_id, location_id, condition, quantity, serial_number),
      generate_series(1, p.quantity)
    `)
  }
}

/** What an item's form or an import sets on its stock; null leaves that part as it is. */
export interface StockChange {
  quantity: number
  condition: ItemCondition | null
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
  await db.exec(sql`
    update item_units set condition = ${change.condition}, updated_at = now()
    where item_id = ${item.id} and retired_at is null and condition is distinct from ${change.condition}
  `)
  const counted = await db.exec(sql`
    select count(*)::int as n,
           mode() within group (order by location_id) as location_id
    from item_units where item_id = ${item.id} and retired_at is null
  `)
  const current = Number(counted.rows?.[0]?.n ?? 0)
  const here = counted.rows?.[0]?.location_id
  const locationId = change.locationId ?? (here == null ? null : String(here))
  if (change.quantity > current && locationId !== null) {
    await addPieces(db, [
      {
        itemId: item.id,
        ownerId: item.owner_id,
        locationId,
        quantity: change.quantity - current,
        condition: change.condition,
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

/** Removes the newest unlabelled pieces first; one with a condition report is retired instead. */
async function removePieces(db: Database, itemId: string, count: number): Promise<void> {
  const picked = await db.exec(sql`
    select u.id, exists (select 1 from condition_reports r where r.unit_id = u.id) as has_history
    from item_units u
    where u.item_id = ${itemId} and u.retired_at is null
    order by u.label is not null, u.kit_id is not null, u.created_at desc, u.id
    limit ${count}
  `)
  const rows = picked.rows ?? []
  const toDelete = rows.filter((row) => row.has_history !== true).map((row) => String(row.id))
  const toRetire = rows.filter((row) => row.has_history === true).map((row) => String(row.id))
  if (toDelete.length > 0) {
    await db.exec(sql`delete from item_units where id = any(${toDelete}::uuid[])`)
  }
  if (toRetire.length > 0) {
    await db.exec(sql`
      update item_units set retired_at = now(), retire_reason = 'other', kit_id = null,
        updated_at = now()
      where id = any(${toRetire}::uuid[])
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
