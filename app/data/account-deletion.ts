// Deleting one's own account (US-1.0.5, GDPR art. 17): the only module that erases a person. The
// account row stays, emptied of every personal field, so the IDs left in the audit log and the item
// history point to « Compte supprimé » (a pseudonym, not an anonymous ID: GDPR audit R5.14).
import { type Database, sql } from 'remix/data-table'

/** What stops a deletion until the person (or someone else) acts: said on the page, with why. */
export interface DeletionObstacles {
  /** Equipment of other owners kept at the person's places: it must be taken back first. */
  othersAtMyPlaces: { itemName: string; placeName: string; ownerName: string; count: number }[]
  /** Active collectifs whose only active responsible is the person: name another first. */
  lastResponsibleOf: { name: string; slug: string }[]
}

/** True when nothing stops the deletion. */
export function canDeleteNow(obstacles: DeletionObstacles): boolean {
  return obstacles.othersAtMyPlaces.length === 0 && obstacles.lastResponsibleOf.length === 0
}

export async function findDeletionObstacles(
  db: Database,
  userId: string,
): Promise<DeletionObstacles> {
  const others = await db.exec(sql`
    select i.name as item_name, l.name as place_name,
           coalesce(oc.name, ou.name, 'un autre propriétaire') as owner_name, count(*)::int as n
    from item_units u
    join locations l on l.id = u.location_id
    join items i on i.id = u.item_id
    left join collectifs oc on oc.id = u.owner_id
    left join users ou on ou.id = u.owner_id
    where l.owner_id = ${userId} and u.owner_id <> ${userId} and u.retired_at is null
    group by i.name, l.name, oc.name, ou.name
    union all
    select k.label, l.name, coalesce(oc.name, ou.name, 'un autre propriétaire'), 0
    from kits k
    join locations l on l.id = k.location_id
    left join collectifs oc on oc.id = k.owner_id
    left join users ou on ou.id = k.owner_id
    where l.owner_id = ${userId} and k.owner_id <> ${userId} and k.retired_at is null
    order by 2, 1
  `)
  const lonely = await db.exec(sql`
    select c.name, c.slug
    from collectifs c
    join collectif_members m on m.collectif_id = c.id
    where c.status = 'active' and m.user_id = ${userId}
      and m.role = 'responsible' and m.status = 'active'
      and not exists (
        select 1 from collectif_members o join users ou on ou.id = o.user_id
        where o.collectif_id = c.id and o.user_id <> ${userId}
          and o.role = 'responsible' and o.status = 'active' and ou.status = 'active'
      )
    order by c.name
  `)
  return {
    othersAtMyPlaces: (others.rows ?? []).map((row) => ({
      itemName: String(row.item_name),
      placeName: String(row.place_name),
      ownerName: String(row.owner_name),
      count: Number(row.n),
    })),
    lastResponsibleOf: (lonely.rows ?? []).map((row) => ({
      name: String(row.name),
      slug: String(row.slug),
    })),
  }
}

/** An item of the person that a collectif keeps: it may be given to that collectif. */
export interface GiftableItem {
  id: string
  name: string
  quantity: number
  collectifId: string
  collectifName: string
}

/**
 * The person's active items whose every active piece sits in places of one active collectif: those
 * are the ones « Donner au collectif » is offered for. An item spread over several owners' places
 * is not giftable and is deleted with the account.
 */
export async function listGiftableItems(db: Database, userId: string): Promise<GiftableItem[]> {
  const result = await db.exec(sql`
    select i.id, i.name, count(*)::int as quantity,
           min(c.id::text) as collectif_id, min(c.name) as collectif_name
    from items i
    join item_units u on u.item_id = i.id and u.retired_at is null
    join locations l on l.id = u.location_id
    left join collectifs c on c.id = l.owner_id and c.status = 'active'
    where i.owner_id = ${userId} and i.archived_at is null
    group by i.id, i.name
    having count(*) filter (where c.id is null) = 0 and count(distinct c.id) = 1
    order by lower(i.name), i.id
  `)
  return (result.rows ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    quantity: Number(row.quantity),
    collectifId: String(row.collectif_id),
    collectifName: String(row.collectif_name),
  }))
}

/** How many items the person owns, archived ones included: all go unless given. */
export async function countOwnItems(db: Database, userId: string): Promise<number> {
  const result = await db.exec(sql`select count(*)::int as n from items where owner_id = ${userId}`)
  return Number(result.rows?.[0]?.n ?? 0)
}

/** Raised when the account cannot be deleted right now (an obstacle appeared meanwhile). */
export class DeletionBlocked extends Error {}

/**
 * Deletes the person's account, in the caller's transaction:
 * - each giftable item listed in `gifts` changes owner (out of the person's kits; a reference or
 *   label the collectif already uses is dropped);
 * - every other item of the person is deleted, with its pieces, photos and reports;
 * - the person's outings and kits go; their places go, or are emptied of name, address and notes when old
 *   pieces of others still point to them;
 * - memberships, requests, imports, sessions and links go;
 * - the account keeps its ID, status `deleted`, and no personal field.
 * Returns the items given and deleted, for the log.
 */
export async function deleteAccount(
  db: Database,
  userId: string,
  gifts: readonly string[],
): Promise<{ given: { itemId: string; collectifId: string }[]; deleted: number }> {
  await db.exec(sql`select id from users where id = ${userId} for update`)
  if (!canDeleteNow(await findDeletionObstacles(db, userId))) throw new DeletionBlocked()

  const giftable = new Map((await listGiftableItems(db, userId)).map((item) => [item.id, item]))
  const given: { itemId: string; collectifId: string }[] = []
  for (const id of gifts) {
    const item = giftable.get(id)
    if (!item) continue
    const to = item.collectifId
    await db.exec(
      sql`update item_units set kit_id = null where item_id = ${id} and kit_id is not null`,
    )
    await db.exec(sql`
      update item_units u set label = null
      where u.item_id = ${id} and u.label is not null and exists (
        select 1 from item_units x where x.owner_id = ${to} and inv_fold(x.label) = inv_fold(u.label)
      )
    `)
    await db.exec(sql`
      update items i
      set owner_id = ${to}, updated_at = now(),
          ref = case when exists (
            select 1 from items x where x.owner_id = ${to} and inv_fold(x.ref) = inv_fold(i.ref)
          ) then null else ref end
      where i.id = ${id}
    `)
    given.push({ itemId: id, collectifId: to })
  }

  await db.exec(sql`delete from bookings where owner_id = ${userId}`)
  // Outings the person noted for a collectif stay; who noted them does not.
  await db.exec(sql`update bookings set decided_by = null where decided_by = ${userId}`)
  const deleted = await db.exec(sql`delete from items where owner_id = ${userId} returning id`)
  await db.exec(sql`delete from kits where owner_id = ${userId}`)
  await db.exec(sql`
    delete from locations l
    where l.owner_id = ${userId}
      and not exists (select 1 from item_units u where u.location_id = l.id)
      and not exists (select 1 from kits k where k.location_id = l.id)
  `)
  // Places old pieces of others still point to: nothing personal left in them.
  await db.exec(sql`
    update locations
    set name = 'Lieu supprimé ' || left(id::text, 8), address = null, notes = null, updated_at = now()
    where owner_id = ${userId}
  `)
  await db.exec(sql`delete from import_templates where owner_id = ${userId}`)
  await db.exec(sql`delete from imports where created_by = ${userId}`)
  await db.exec(sql`delete from item_deletion_requests where requested_by = ${userId}`)
  await db.exec(sql`delete from collectif_members where user_id = ${userId}`)
  await db.exec(sql`delete from sessions where user_id = ${userId}`)
  await db.exec(sql`delete from sign_in_tokens where user_id = ${userId}`)
  await db.exec(sql`delete from sign_ins where user_id = ${userId}`)
  // A model stays in the shared catalogue; its link to the account goes (US-1.2, GDPR review).
  await db.exec(sql`update models set created_by = null where created_by = ${userId}`)
  await db.exec(sql`
    update users
    set name = 'Compte supprimé', email = 'supprime-' || id || '@compte.invalid', phone = null,
        phone_shared_at = null, password_hash = null, rejection_reason = null, role = 'member',
        status = 'deleted', deleted_at = now(), updated_at = now(), last_active_at = null,
        inactivity_warned_at = null
    where id = ${userId}
  `)
  return { given, deleted: deleted.rows?.length ?? 0 }
}
