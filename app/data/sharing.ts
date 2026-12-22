// Sharing beyond one's collectifs (US-1.3.1 to US-1.3.3, ADR 0043): an owner's default visibility,
// the partner collectifs its inventory is shared with, and an item's own visibility. The only module
// that writes `actors.default_visibility`, `items.visibility` and `shares`.
import { type Database, sql } from 'remix/data-table'
import { sqlArray } from './sql-array.ts'

export const visibilityLevels = ['private', 'collectifs', 'public'] as const
export type Visibility = (typeof visibilityLevels)[number]

/** An owner's default: who sees its items unless an item says otherwise. */
export async function getDefaultVisibility(db: Database, ownerId: string): Promise<Visibility> {
  const result = await db.exec(sql`select default_visibility from actors where id = ${ownerId}`)
  return (result.rows?.[0]?.default_visibility ?? 'collectifs') as Visibility
}

/** Sets an owner's default visibility. */
export async function setDefaultVisibility(
  db: Database,
  ownerId: string,
  level: Visibility,
): Promise<void> {
  await db.exec(sql`update actors set default_visibility = ${level} where id = ${ownerId}`)
}

/** A collectif the inventory may be shared with. */
export interface PartnerCollectif {
  id: string
  name: string
  city: string
}

/** The partner collectifs an owner's whole inventory is shared with (« see »), by name. */
export async function listPartners(db: Database, ownerId: string): Promise<PartnerCollectif[]> {
  const result = await db.exec(sql`
    select c.id, c.name, c.city from shares s join collectifs c on c.id = s.grantee_id
    where s.owner_id = ${ownerId} and s.item_id is null and s.access = 'see'
    order by inv_fold(c.name)
  `)
  return (result.rows ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    city: String(row.city ?? ''),
  }))
}

/** Active collectifs other than `exceptId`, to choose partners from. */
export async function listPartnerChoices(
  db: Database,
  exceptId: string,
): Promise<PartnerCollectif[]> {
  const result = await db.exec(sql`
    select id, name, city from collectifs
    where status = 'active' and id <> ${exceptId}
    order by inv_fold(name)
  `)
  return (result.rows ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    city: String(row.city ?? ''),
  }))
}

/**
 * Makes the owner's inventory shared with exactly these collectifs: new ones added, others removed.
 * Unknown or inactive collectifs are ignored. Returns how many partners it has now.
 */
export async function setPartners(
  db: Database,
  ownerId: string,
  collectifIds: readonly string[],
  by: string,
): Promise<number> {
  const ids = [...new Set(collectifIds)].filter((id) => id !== ownerId)
  await db.exec(sql`
    delete from shares
    where owner_id = ${ownerId} and item_id is null and access = 'see'
      and not (grantee_id = any(${sqlArray(ids)}::uuid[]))
  `)
  if (ids.length > 0) {
    await db.exec(sql`
      insert into shares (owner_id, grantee_id, access, created_by)
      select ${ownerId}, c.id, 'see', ${by} from collectifs c
      where c.id = any(${sqlArray(ids)}::uuid[]) and c.status = 'active'
      on conflict do nothing
    `)
  }
  const count = await db.exec(sql`
    select count(*)::int as n from shares
    where owner_id = ${ownerId} and item_id is null and access = 'see'
  `)
  return Number(count.rows?.[0]?.n ?? 0)
}

/** An item's own visibility; null follows its owner's default. */
export async function setItemVisibility(
  db: Database,
  itemId: string,
  level: Visibility | null,
): Promise<void> {
  await db.exec(
    sql`update items set visibility = ${level}, updated_at = now() where id = ${itemId}`,
  )
}
