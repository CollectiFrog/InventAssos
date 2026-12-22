// Data access for storage locations: the only module that reads or writes `locations`.
import { type Database, sql } from 'remix/data-table'

import { isUuid } from './ids.ts'
import { sqlArray } from './sql-array.ts'
import { type Location, locations } from './tables.ts'

/** Who owns a location: a collectif or a person, never both (ADR 0009). */
export type LocationOwner = { collectifId: string } | { userId: string }

/** The editable fields of a location. */
export interface LocationFields {
  name: string
  city: string
  address: string | null
  notes: string | null
}

/** The owner's ID, whichever kind it is: persons and collectifs share one ID space (ADR 0040). */
export function ownerIdOf(owner: LocationOwner): string {
  return 'collectifId' in owner ? owner.collectifId : owner.userId
}

/** A location row with its owner split by kind, as `Location` carries it. */
const locationColumns = sql`
  l.*, lc.id as collectif_id, lu.id as user_id
`
const locationOwnerJoins = sql`
  left join collectifs lc on lc.id = l.owner_id
  left join users lu on lu.id = l.owner_id
`

function toLocation(row: Record<string, unknown>): Location {
  const location = row as unknown as Location
  return {
    ...location,
    collectif_id: row.collectif_id == null ? null : String(row.collectif_id),
    user_id: row.user_id == null ? null : String(row.user_id),
  }
}

async function selectLocations(db: Database, where: ReturnType<typeof sql>): Promise<Location[]> {
  const result = await db.exec(sql`
    select ${locationColumns} from locations l ${locationOwnerJoins}
    where ${where}
    order by inv_fold(l.name), l.id
  `)
  return (result.rows ?? []).map(toLocation)
}

/** Finds a location by ID. */
export async function findLocationById(db: Database, id: string): Promise<Location | null> {
  if (!isUuid(id)) return null
  return (await selectLocations(db, sql`l.id = ${id}`))[0] ?? null
}

/** Creates a location for its owner. */
export async function createLocation(
  db: Database,
  owner: LocationOwner,
  fields: LocationFields,
): Promise<Location> {
  const row = await db.create(
    locations,
    { ...fields, owner_id: ownerIdOf(owner) },
    { returnRow: true },
  )
  return {
    ...row,
    collectif_id: 'collectifId' in owner ? owner.collectifId : null,
    user_id: 'userId' in owner ? owner.userId : null,
  }
}

/** The message shown when an owner already has a location of that name (US-0.11.1). */
export const locationNameTakenMessage = 'Vous avez déjà un lieu de ce nom.'

/**
 * Whether the owner already has another location of that name, compared as the unique index does
 * (`inv_fold`, trimmed): « Cave à vin » and « CAVE A VIN » collide.
 */
export async function locationNameTaken(
  db: Database,
  owner: LocationOwner,
  name: string,
  exceptLocationId: string | null = null,
): Promise<boolean> {
  const result = await db.exec(sql`
    select 1 from locations
    where owner_id = ${ownerIdOf(owner)} and inv_fold(trim(name)) = inv_fold(trim(${name}))
      and (${exceptLocationId}::uuid is null or id <> ${exceptLocationId}::uuid)
    limit 1
  `)
  return (result.rows?.length ?? 0) > 0
}

/** Updates a location's fields; the owner never changes. */
export async function updateLocation(
  db: Database,
  id: string,
  fields: LocationFields,
): Promise<Location> {
  await db.update(locations, id, { ...fields, updated_at: new Date() })
  const location = await findLocationById(db, id)
  if (location === null) throw new Error(`location ${id} vanished during its update`)
  return location
}

/** Deletes a location. From V0.5, PostgreSQL refuses it while items are stored there. */
export async function deleteLocation(db: Database, id: string): Promise<void> {
  await db.delete(locations, id)
}

/** Locations of one collectif, by name. */
export async function listCollectifLocations(
  db: Database,
  collectifId: string,
): Promise<Location[]> {
  return selectLocations(db, sql`l.owner_id = ${collectifId}`)
}

/** A location with the display name of its owner. */
export type LocationWithOwner = Location & { ownerName: string }

/** Locations owned by a person or by any of the given collectifs, with the owner's name. */
export async function listLocationsOwnedBy(
  db: Database,
  userId: string,
  collectifIds: readonly string[],
): Promise<LocationWithOwner[]> {
  const owners = [userId, ...collectifIds]
  const rows = await selectLocations(db, sql`l.owner_id = any(${sqlArray(owners)}::uuid[])`)
  if (rows.length === 0) return []

  const names = await db.exec(sql`
    select id::text, name from collectifs where id = any(${sqlArray(collectifIds)}::uuid[])
  `)
  const collectifNames = new Map((names.rows ?? []).map((r) => [String(r.id), String(r.name)]))
  return rows.map((row) => ({
    ...row,
    ownerName: row.collectif_id ? (collectifNames.get(row.collectif_id) ?? '') : 'Moi',
  }))
}

/**
 * Removes the private fields before a location reaches someone who may not see them
 * (`canSeeFullAddress`): only the city of a storage place is public (ADR 0010).
 */
export function redactLocation<T extends { address: string | null; notes: string | null }>(
  location: T,
  canSeeFullAddress: boolean,
): T {
  return canSeeFullAddress ? location : { ...location, address: null, notes: null }
}

/** Loads a location with its owner's display name (collectif or person). */
export async function findLocationWithOwner(
  db: Database,
  id: string,
): Promise<(Location & { ownerName: string; ownerSlug: string | null }) | null> {
  if (!isUuid(id)) return null
  const result = await db.exec(sql`
    select ${locationColumns}, coalesce(lc.name, lu.name) as owner_name, lc.slug as owner_slug
    from locations l ${locationOwnerJoins}
    where l.id = ${id}
  `)
  const row = result.rows?.[0]
  if (row === undefined) return null
  const { owner_name: _name, owner_slug: _slug, ...rest } = row
  return {
    ...toLocation(rest),
    ownerName: String(row.owner_name ?? ''),
    ownerSlug: row.owner_slug == null ? null : String(row.owner_slug),
  }
}

/** Every location with its owner's name; for platform admins, who may store items anywhere. */
export async function listAllLocations(db: Database): Promise<LocationWithOwner[]> {
  const result = await db.exec(sql`
    select ${locationColumns}, coalesce(lc.name, lu.name) as owner_name
    from locations l ${locationOwnerJoins}
    order by inv_fold(l.name), l.id
  `)
  return (result.rows ?? []).map(({ owner_name, ...row }) => ({
    ...toLocation(row),
    ownerName: String(owner_name ?? ''),
  }))
}
