// Data access for item photos (US-0.12.1, ADR 0041): the only module that reads or writes
// `item_photos` and `storage_garbage`. The files themselves live in the object store; a row knows
// their key. Replacing or deleting a photo, or its item, queues the old key (a trigger, migration 0023).
import { type Database, sql } from 'remix/data-table'

export interface ItemPhoto {
  id: string
  itemId: string
  storageKey: string
  width: number
  height: number
}

function toPhoto(row: Record<string, unknown>): ItemPhoto {
  return {
    id: String(row.id),
    itemId: String(row.item_id),
    storageKey: String(row.storage_key),
    width: Number(row.width),
    height: Number(row.height),
  }
}

/** The item's photo, or null. */
export async function findItemPhoto(db: Database, itemId: string): Promise<ItemPhoto | null> {
  const result = await db.exec(sql`
    select id, item_id, storage_key, width, height from item_photos where item_id = ${itemId}
  `)
  const row = result.rows?.[0]
  return row ? toPhoto(row) : null
}

/** The photo keys of several items at once, for a list: item ID → key. */
export async function photoKeysOf(
  db: Database,
  itemIds: readonly string[],
): Promise<Map<string, string>> {
  if (itemIds.length === 0) return new Map()
  const result = await db.exec(sql`
    select item_id, storage_key from item_photos where item_id = any(${[...itemIds]}::uuid[])
  `)
  return new Map((result.rows ?? []).map((row) => [String(row.item_id), String(row.storage_key)]))
}

/**
 * Sets the item's photo, replacing the one it had: the old key goes to the garbage queue.
 * Returns true when it replaced one.
 */
export async function setItemPhoto(
  db: Database,
  photo: {
    itemId: string
    storageKey: string
    width: number
    height: number
    bytes: number
    createdBy: string
  },
): Promise<boolean> {
  const result = await db.exec(sql`
    insert into item_photos (item_id, storage_key, width, height, bytes, created_by)
    values (${photo.itemId}, ${photo.storageKey}, ${photo.width}, ${photo.height}, ${photo.bytes},
            ${photo.createdBy})
    on conflict (item_id) do update
      set storage_key = excluded.storage_key, width = excluded.width, height = excluded.height,
          bytes = excluded.bytes, created_by = excluded.created_by, created_at = now()
    returning (xmax <> 0) as replaced
  `)
  return result.rows?.[0]?.replaced === true
}

/** Removes the item's photo; its key goes to the garbage queue. Returns false when it had none. */
export async function removeItemPhoto(db: Database, itemId: string): Promise<boolean> {
  const result = await db.exec(sql`delete from item_photos where item_id = ${itemId} returning id`)
  return (result.rows?.length ?? 0) > 0
}

/** Keys whose files are left to delete, oldest first. */
export async function listStorageGarbage(db: Database, limit = 200): Promise<string[]> {
  const result = await db.exec(sql`
    select storage_key from storage_garbage order by queued_at limit ${limit}
  `)
  return (result.rows ?? []).map((row) => String(row.storage_key))
}

/** Forgets keys whose files are gone. */
export async function forgetStorageGarbage(db: Database, keys: readonly string[]): Promise<void> {
  if (keys.length === 0) return
  await db.exec(sql`delete from storage_garbage where storage_key = any(${[...keys]}::text[])`)
}

/** The keys among `keys` that a photo still uses. */
export async function photoKeysInUse(db: Database, keys: readonly string[]): Promise<Set<string>> {
  if (keys.length === 0) return new Set()
  const result = await db.exec(sql`
    select storage_key from item_photos where storage_key = any(${[...keys]}::text[])
  `)
  return new Set((result.rows ?? []).map((row) => String(row.storage_key)))
}
