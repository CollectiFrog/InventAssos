// Data access for kits (« lots », US-0.11.5): the only module that reads or writes `kits`. A kit
// is a named set of pieces of one owner, stored and moved together; its pieces sit where it sits.
import { type Database, sql } from 'remix/data-table'

import { isUuid } from './ids.ts'
import { type LocationOwner, ownerIdOf } from './locations.ts'
import { holdsWords, readWords } from './search.ts'
import { sqlArray } from './sql-array.ts'

/** A kit with its owner split by kind and where it is stored. */
export interface Kit {
  id: string
  ownerId: string
  ownerCollectifId: string | null
  ownerUserId: string | null
  ownerName: string
  label: string
  locationId: string
  locationName: string
  city: string
  /** Owner of the kit's location, for the location rules. */
  locationCollectifId: string | null
  locationUserId: string | null
  retiredAt: Date | null
}

const kitColumns = sql`
  k.id, k.owner_id, oc.id as owner_collectif_id, ou.id as owner_user_id,
  coalesce(oc.name, ou.name) as owner_name, k.label, k.location_id, l.name as location_name,
  l.city, lc.id as location_collectif_id, lu.id as location_user_id, k.retired_at
`
const kitJoins = sql`
  join locations l on l.id = k.location_id
  left join collectifs oc on oc.id = k.owner_id
  left join users ou on ou.id = k.owner_id
  left join collectifs lc on lc.id = l.owner_id
  left join users lu on lu.id = l.owner_id
`

function toKit(row: Record<string, unknown>): Kit {
  const text = (value: unknown) => (value == null ? null : String(value))
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    ownerCollectifId: text(row.owner_collectif_id),
    ownerUserId: text(row.owner_user_id),
    ownerName: String(row.owner_name ?? ''),
    label: String(row.label),
    locationId: String(row.location_id),
    locationName: String(row.location_name),
    city: String(row.city),
    locationCollectifId: text(row.location_collectif_id),
    locationUserId: text(row.location_user_id),
    retiredAt: row.retired_at == null ? null : new Date(String(row.retired_at)),
  }
}

/** Finds a kit by ID, retired or not. */
export async function findKit(db: Database, id: string): Promise<Kit | null> {
  if (!isUuid(id)) return null
  const result = await db.exec(sql`select ${kitColumns} from kits k ${kitJoins} where k.id = ${id}`)
  const row = result.rows?.[0]
  return row === undefined ? null : toKit(row)
}

/** Active kits of these owners, with how many pieces each holds, by name. */
export async function listKitsOf(
  db: Database,
  ownerIds: readonly string[],
): Promise<(Kit & { pieces: number })[]> {
  if (ownerIds.length === 0) return []
  const result = await db.exec(sql`
    select ${kitColumns},
           (select count(*)::int from item_units u where u.kit_id = k.id and u.retired_at is null)
             as pieces
    from kits k ${kitJoins}
    where k.retired_at is null and k.owner_id = any(${sqlArray(ownerIds)}::uuid[])
    order by inv_fold(k.label), k.id
  `)
  return (result.rows ?? []).map((row) => ({ ...toKit(row), pieces: Number(row.pieces) }))
}

/** Active kits whose name holds every word, among these owners' or all of them (US-1.5.6). */
export async function searchKits(
  db: Database,
  query: string,
  ownerIds: readonly string[] | 'all',
  limit: number,
): Promise<{ id: string; label: string }[]> {
  const words = await readWords(db, query)
  const owned = ownerIds === 'all' ? sql`true` : sql`owner_id = any(${sqlArray(ownerIds)}::uuid[])`
  const result = await db.exec(sql`
    select id, label from kits
    where retired_at is null and ${owned} and ${holdsWords(sql`label`, words)}
    order by inv_fold(label), id limit ${limit}
  `)
  return (result.rows ?? []).map((row) => ({ id: String(row.id), label: String(row.label) }))
}

/** The message shown when an owner already has an active kit of that name. */
export const kitLabelTakenMessage = 'Vous avez déjà un lot de ce nom.'

/** Whether the owner already has another active kit of that name, compared as the index does. */
export async function kitLabelTaken(
  db: Database,
  owner: LocationOwner,
  label: string,
): Promise<boolean> {
  const result = await db.exec(sql`
    select 1 from kits
    where owner_id = ${ownerIdOf(owner)} and retired_at is null
      and inv_fold(label) = inv_fold(${label})
    limit 1
  `)
  return (result.rows?.length ?? 0) > 0
}

/** Creates an empty kit in a location. */
export async function createKit(
  db: Database,
  input: { owner: LocationOwner; label: string; locationId: string },
): Promise<string> {
  const result = await db.exec(sql`
    insert into kits (owner_id, label, location_id)
    values (${ownerIdOf(input.owner)}, ${input.label}, ${input.locationId})
    returning id
  `)
  return String(result.rows?.[0]?.id)
}

/** What a kit holds, item by item. */
export interface KitContent {
  itemId: string
  itemName: string
  quantity: number
  /** Pieces to repair or broken: shown, never blocking. */
  notInState: number
  labels: string[]
}

/** A kit's active pieces, grouped by item, by item name. */
export async function listKitContents(db: Database, kitId: string): Promise<KitContent[]> {
  const result = await db.exec(sql`
    select i.id as item_id, i.name as item_name, count(*)::int as quantity,
           count(*) filter (where u.condition in ('repair', 'broken'))::int as not_in_state,
           coalesce(array_agg(u.label order by u.label) filter (where u.label is not null), '{}')
             as labels
    from item_units u join items i on i.id = u.item_id
    where u.kit_id = ${kitId} and u.retired_at is null
    group by i.id, i.name
    order by inv_fold(i.name), i.id
  `)
  return (result.rows ?? []).map((row) => ({
    itemId: String(row.item_id),
    itemName: String(row.item_name),
    quantity: Number(row.quantity),
    notInState: Number(row.not_in_state),
    labels: (row.labels as string[]).map(String),
  }))
}

/** An item of the kit's owner with pieces that could go into the kit. */
export interface KitCandidate {
  itemId: string
  itemName: string
  /** Unlabelled pieces outside any kit. */
  free: number
}

/** The owner's active items with unlabelled pieces outside kits, by name. */
export async function listKitCandidates(db: Database, kit: Kit): Promise<KitCandidate[]> {
  const result = await db.exec(sql`
    select i.id, i.name, count(*)::int as free
    from items i join item_units u on u.item_id = i.id
    where i.owner_id = ${kit.ownerId} and i.archived_at is null
      and u.retired_at is null and u.kit_id is null and u.label is null
    group by i.id, i.name
    order by inv_fold(i.name), i.id
  `)
  return (result.rows ?? []).map((row) => ({
    itemId: String(row.id),
    itemName: String(row.name),
    free: Number(row.free),
  }))
}

/**
 * Puts `count` unlabelled pieces of an item into the kit (US-0.11.5), those already where the kit
 * is first; they move to the kit's location. Returns how many went in.
 */
export async function addPiecesToKit(
  db: Database,
  kit: Kit,
  itemId: string,
  count: number,
): Promise<number> {
  const result = await db.exec(sql`
    with picked as (
      select id from item_units
      where item_id = ${itemId} and owner_id = ${kit.ownerId}
        and label is null and kit_id is null and retired_at is null
      order by location_id = ${kit.locationId} desc, created_at desc, id
      limit ${count}
      for update skip locked
    )
    update item_units u
    set kit_id = ${kit.id}, location_id = ${kit.locationId}, updated_at = now()
    from picked where u.id = picked.id
    returning u.id
  `)
  return result.rows?.length ?? 0
}

/** Takes `count` unlabelled pieces of an item out of the kit; they stay where they are. */
export async function takePiecesFromKit(
  db: Database,
  kit: Kit,
  itemId: string,
  count: number,
): Promise<number> {
  const result = await db.exec(sql`
    with picked as (
      select id from item_units
      where kit_id = ${kit.id} and item_id = ${itemId} and retired_at is null
      order by label is not null, created_at desc, id
      limit ${count}
      for update skip locked
    )
    update item_units u set kit_id = null, updated_at = now()
    from picked where u.id = picked.id
    returning u.id
  `)
  return result.rows?.length ?? 0
}

/** Moves the kit, and with it every piece it holds (the foreign key cascades). */
export async function moveKit(db: Database, kitId: string, locationId: string): Promise<void> {
  await db.exec(sql`
    update kits set location_id = ${locationId}, updated_at = now()
    where id = ${kitId} and retired_at is null
  `)
}

/** Renames a kit. */
export async function renameKit(db: Database, kitId: string, label: string): Promise<void> {
  await db.exec(sql`update kits set label = ${label}, updated_at = now() where id = ${kitId}`)
}

/** Empties a kit (its pieces stay where they are) and retires it; its name becomes free. */
export async function dissolveKit(db: Database, kitId: string): Promise<void> {
  await db.exec(
    sql`update item_units set kit_id = null, updated_at = now() where kit_id = ${kitId}`,
  )
  await db.exec(sql`
    update kits set retired_at = now(), lendable = false, updated_at = now() where id = ${kitId}
  `)
}
