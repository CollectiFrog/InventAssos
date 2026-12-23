// Data access for availability (V1.4, ADR 0044): which items show when they are free, the outings
// their owner notes, and how many pieces are free each day. The only module that reads or writes
// `bookings` and its lines. An outing is a booking already accepted, with no requester.
import { type Database, sql } from 'remix/data-table'

import { type Day, dayCount } from '../days.ts'
import { isUuid } from './ids.ts'
import { sqlArray } from './sql-array.ts'

/** Whose agenda it is: a person or an active collectif. */
export interface AgendaOwner {
  id: string
  name: string
  ownerCollectifId: string | null
  ownerUserId: string | null
  slug: string | null
}

export async function findAgendaOwner(db: Database, id: string): Promise<AgendaOwner | null> {
  if (!isUuid(id)) return null
  const result = await db.exec(sql`
    select c.id, c.name, c.id as collectif_id, null::uuid as user_id, c.slug from collectifs c
    where c.id = ${id} and c.status = 'active'
    union all
    select u.id, u.name, null, u.id, null from users u where u.id = ${id} and u.status = 'active'
  `)
  const row = result.rows?.[0]
  if (row === undefined) return null
  return {
    id: String(row.id),
    name: String(row.name),
    ownerCollectifId: row.collectif_id == null ? null : String(row.collectif_id),
    ownerUserId: row.user_id == null ? null : String(row.user_id),
    slug: row.slug == null ? null : String(row.slug),
  }
}

/** Bookings that take equipment out; a request or a refusal takes nothing. */
const takesOut = sql`('accepted', 'out')`
/** Pieces that can go out: in the inventory, neither to repair nor broken. */
const usable = sql`u.retired_at is null and coalesce(u.condition, 'good') not in ('repair', 'broken')`

/** How many usable pieces an item has, and how many are free on each day asked for. */
export interface Availability {
  total: number
  free: number[]
}

/**
 * Free pieces per day, from `first`, for these items. The caller passes only items that show their
 * availability to a viewer who sees them. Never below 0: a kit may grow after an outing was noted.
 */
export async function listAvailability(
  db: Database,
  itemIds: readonly string[],
  first: Day,
  last: Day,
): Promise<Map<string, Availability>> {
  const found = new Map<string, Availability>()
  if (itemIds.length === 0) return found
  const result = await db.exec(sql`
    with asked as (
      select unnest(${sqlArray(itemIds)}::uuid[]) as item_id
    ), days as (
      select d::date as day, local_days(d::date, d::date) as range
      from generate_series(${first}::date, ${last}::date, interval '1 day') d
    ), stock as (
      select u.item_id, u.kit_id, count(*)::int as n
      from item_units u join asked a on a.item_id = u.item_id
      where ${usable}
      group by u.item_id, u.kit_id
    ), taken as (
      select s.item_id, d.day, s.n
      from booking_kits bk
      join stock s on s.kit_id = bk.kit_id
      join days d on d.range && bk.period
      where bk.status in ${takesOut} and bk.period && local_days(${first}::date, ${last}::date)
      union all
      select bi.item_id, d.day, bi.quantity
      from booking_items bi
      join asked a on a.item_id = bi.item_id
      join days d on d.range && bi.period
      where bi.status in ${takesOut} and bi.period && local_days(${first}::date, ${last}::date)
    )
    select a.item_id, t.total,
           array_agg(greatest(0, t.total - coalesce(x.n, 0)) order by d.day) as free
    from asked a
    cross join days d
    cross join lateral (
      select coalesce(sum(s.n), 0)::int as total from stock s where s.item_id = a.item_id
    ) t
    left join (
      select item_id, day, sum(n)::int as n from taken group by item_id, day
    ) x on x.item_id = a.item_id and x.day = d.day
    group by a.item_id, t.total
  `)
  for (const row of result.rows ?? []) {
    found.set(String(row.item_id), {
      total: Number(row.total),
      free: (row.free as unknown[]).map(Number),
    })
  }
  return found
}

/**
 * How many usable pieces of each item stay free from `first` to `last`: none of a kit that goes out
 * meanwhile, and the loose ones left on the busiest day. May be less than each day's own count.
 */
export async function countFree(
  db: Database,
  itemIds: readonly string[],
  first: Day,
  last: Day,
): Promise<Map<string, number>> {
  const free = await listLooseFree(db, itemIds, first, last)
  if (itemIds.length === 0) return free
  const result = await db.exec(sql`
    select u.item_id, count(*)::int as n from item_units u
    where u.item_id = any(${sqlArray(itemIds)}::uuid[]) and u.kit_id is not null and ${usable}
      and not exists (
        select 1 from booking_kits bk where bk.kit_id = u.kit_id and bk.status in ${takesOut}
          and bk.period && local_days(${first}::date, ${last}::date)
      )
    group by u.item_id
  `)
  for (const row of result.rows ?? []) {
    const id = String(row.item_id)
    free.set(id, (free.get(id) ?? 0) + Number(row.n))
  }
  return free
}

/** Items that show their availability and have fewer than `quantity` pieces free over these days. */
export async function listShortItems(
  db: Database,
  quantity: number,
  first: Day,
  last: Day,
): Promise<string[]> {
  const result = await db.exec(sql`
    select id from items where shows_availability and archived_at is null
  `)
  const ids = (result.rows ?? []).map((row) => String(row.id))
  const free = await countFree(db, ids, first, last)
  return ids.filter((id) => (free.get(id) ?? 0) < quantity)
}

/** An owner's item in the agenda: its pieces by kit, then those outside any kit. */
export interface AgendaItem {
  id: string
  name: string
  kits: { id: string; label: string; count: number }[]
  /** Usable pieces outside any kit. */
  loose: number
}

/** The owner's active items that show their availability, by name, with their usable pieces. */
export async function listAgendaItems(db: Database, ownerId: string): Promise<AgendaItem[]> {
  const result = await db.exec(sql`
    select i.id, i.name, u.kit_id, k.label, count(u.id)::int as n
    from items i
    left join item_units u on u.item_id = i.id and ${usable}
    left join kits k on k.id = u.kit_id
    where i.owner_id = ${ownerId} and i.archived_at is null and i.shows_availability
    group by i.id, i.name, u.kit_id, k.label
    order by inv_fold(i.name), i.id, inv_fold(k.label) nulls last
  `)
  const byId = new Map<string, AgendaItem>()
  for (const row of result.rows ?? []) {
    const id = String(row.id)
    const item = byId.get(id) ?? { id, name: String(row.name), kits: [], loose: 0 }
    byId.set(id, item)
    if (row.kit_id == null) item.loose = Number(row.n)
    else item.kits.push({ id: String(row.kit_id), label: String(row.label), count: Number(row.n) })
  }
  return [...byId.values()]
}

/** Every active item of the owner, by name, with whether it shows its availability. */
export async function listTracking(
  db: Database,
  ownerId: string,
): Promise<{ id: string; name: string; tracked: boolean }[]> {
  const result = await db.exec(sql`
    select id, name, shows_availability from items
    where owner_id = ${ownerId} and archived_at is null order by inv_fold(name), id
  `)
  return (result.rows ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    tracked: row.shows_availability === true,
  }))
}

/** Turns one item's availability on or off; its outings are kept. Returns whether it changed. */
export async function setItemTracking(
  db: Database,
  itemId: string,
  tracked: boolean,
): Promise<boolean> {
  const result = await db.exec(sql`
    update items set shows_availability = ${tracked}, updated_at = now()
    where id = ${itemId} and archived_at is null and shows_availability <> ${tracked}
    returning id
  `)
  return (result.rows?.length ?? 0) > 0
}

/** Makes exactly these items of the owner show their availability; returns how many do now. */
export async function setOwnerTracking(
  db: Database,
  ownerId: string,
  itemIds: readonly string[],
): Promise<number> {
  const ids = itemIds.filter(isUuid)
  await db.exec(sql`
    update items set shows_availability = not shows_availability, updated_at = now()
    where owner_id = ${ownerId} and archived_at is null
      and shows_availability <> (id = any(${sqlArray(ids)}::uuid[]))
  `)
  const result = await db.exec(sql`
    select count(*)::int as n from items
    where owner_id = ${ownerId} and archived_at is null and shows_availability
  `)
  return Number(result.rows?.[0]?.n ?? 0)
}

/** Something noted as out over whole days, both included. */
export interface Outing {
  id: string
  label: string
  first: Day
  last: Day
  kits: { id: string; label: string }[]
  items: { id: string; name: string; quantity: number }[]
}

/** The owner's outings touching these days, by start; one left without any line is skipped. */
export async function listOutings(
  db: Database,
  ownerId: string,
  first: Day,
  last: Day,
): Promise<Outing[]> {
  const result = await db.exec(sql`
    select b.id, b.purpose,
           (lower(b.period) at time zone 'Europe/Paris')::date::text as first_day,
           ((upper(b.period) - interval '1 microsecond') at time zone 'Europe/Paris')::date::text
             as last_day,
           ks.lines as kits, its.lines as items
    from bookings b
    cross join lateral (
      select coalesce(json_agg(json_build_object('id', k.id, 'label', k.label)
                               order by inv_fold(k.label)), '[]') as lines
      from booking_kits bk join kits k on k.id = bk.kit_id where bk.booking_id = b.id
    ) ks
    cross join lateral (
      select coalesce(json_agg(json_build_object('id', i.id, 'name', i.name,
                               'quantity', bi.quantity) order by inv_fold(i.name)), '[]') as lines
      from booking_items bi join items i on i.id = bi.item_id where bi.booking_id = b.id
    ) its
    where b.owner_id = ${ownerId} and b.status in ${takesOut}
      and b.period && local_days(${first}::date, ${last}::date)
      and (json_array_length(ks.lines) > 0 or json_array_length(its.lines) > 0)
    order by lower(b.period), b.created_at, b.id
  `)
  return (result.rows ?? []).map((row) => ({
    id: String(row.id),
    label: String(row.purpose ?? ''),
    first: String(row.first_day),
    last: String(row.last_day),
    kits: row.kits as Outing['kits'],
    items: row.items as Outing['items'],
  }))
}

/** Longest outing: a year. Longer, the equipment has moved rather than gone out. */
export const maxOutingDays = 366

/** What an outing takes: whole kits, and pieces outside kits by count. */
export interface OutingLines {
  kitIds: readonly string[]
  items: readonly { id: string; quantity: number }[]
}

/** What stops an outing: a line that is not the owner's, or not free over these days. */
export type OutingConflict =
  | { kind: 'unknown' }
  | { kind: 'kit'; id: string; label: string }
  | { kind: 'item'; id: string; name: string; free: number }

/**
 * Notes an outing, in the caller's transaction. The kits and items are locked first, so two people
 * noting the same equipment at once cannot both succeed.
 */
export async function createOuting(
  db: Database,
  input: { ownerId: string; label: string; first: Day; last: Day; by: string } & OutingLines,
): Promise<{ id: string } | { conflict: OutingConflict }> {
  const { ownerId, first, last } = input
  const kitIds = [...new Set(input.kitIds)]
  const itemIds = input.items.map((item) => item.id)
  if (![...kitIds, ...itemIds].every(isUuid) || new Set(itemIds).size !== itemIds.length) {
    return { conflict: { kind: 'unknown' } }
  }
  if (kitIds.length + itemIds.length === 0 || dayCount(first, last) < 1) {
    return { conflict: { kind: 'unknown' } }
  }
  const kits = await db.exec(sql`
    select id from kits
    where id = any(${sqlArray(kitIds)}::uuid[]) and owner_id = ${ownerId} and retired_at is null
    order by id for update
  `)
  const items = await db.exec(sql`
    select id, name from items
    where id = any(${sqlArray(itemIds)}::uuid[]) and owner_id = ${ownerId}
      and archived_at is null and shows_availability
    order by id for update
  `)
  if ((kits.rows?.length ?? 0) !== kitIds.length || (items.rows?.length ?? 0) !== itemIds.length) {
    return { conflict: { kind: 'unknown' } }
  }

  const busy = await db.exec(sql`
    select k.id, k.label from booking_kits bk join kits k on k.id = bk.kit_id
    where bk.kit_id = any(${sqlArray(kitIds)}::uuid[]) and bk.status in ${takesOut}
      and bk.period && local_days(${first}::date, ${last}::date)
    order by inv_fold(k.label) limit 1
  `)
  const kit = busy.rows?.[0]
  if (kit) return { conflict: { kind: 'kit', id: String(kit.id), label: String(kit.label) } }

  const free = await listLooseFree(db, itemIds, first, last)
  for (const line of input.items) {
    const left = free.get(line.id) ?? 0
    if (line.quantity > left) {
      const name = String(items.rows?.find((row) => String(row.id) === line.id)?.name ?? '')
      return { conflict: { kind: 'item', id: line.id, name, free: left } }
    }
  }

  const created = await db.exec(sql`
    insert into bookings (owner_id, period, purpose, status, decided_by, decided_at)
    values (${ownerId}, local_days(${first}::date, ${last}::date), ${input.label}, 'accepted',
            ${input.by}, now())
    returning id
  `)
  const id = String(created.rows?.[0]?.id)
  await db.exec(sql`
    insert into booking_kits (booking_id, owner_id, kit_id, period, status)
    select b.id, b.owner_id, k, b.period, b.status
    from bookings b cross join unnest(${sqlArray(kitIds)}::uuid[]) as k where b.id = ${id}
  `)
  await db.exec(sql`
    insert into booking_items (booking_id, owner_id, item_id, quantity, period, status)
    select b.id, b.owner_id, l.item_id, l.quantity, b.period, b.status
    from bookings b
    cross join unnest(${sqlArray(itemIds)}::uuid[],
                      ${sqlArray(input.items.map((item) => item.quantity))}::int[])
      as l(item_id, quantity)
    where b.id = ${id}
  `)
  return { id }
}

/** Pieces outside any kit free on every one of these days, by item. */
async function listLooseFree(
  db: Database,
  itemIds: readonly string[],
  first: Day,
  last: Day,
): Promise<Map<string, number>> {
  if (itemIds.length === 0) return new Map()
  const result = await db.exec(sql`
    select i.id,
           (select count(*) from item_units u
            where u.item_id = i.id and u.kit_id is null and ${usable})::int
           - coalesce((
               select max(n) from (
                 select sum(bi.quantity)::int as n
                 from generate_series(${first}::date, ${last}::date, interval '1 day') d
                 join booking_items bi on bi.item_id = i.id and bi.status in ${takesOut}
                   and bi.period && local_days(d::date, d::date)
                 group by d
               ) per_day
             ), 0) as free
    from items i where i.id = any(${sqlArray(itemIds)}::uuid[])
  `)
  return new Map((result.rows ?? []).map((row) => [String(row.id), Math.max(0, Number(row.free))]))
}

/** Removes an outing of this owner; false when it is not theirs or already gone. */
export async function deleteOuting(db: Database, ownerId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false
  const result = await db.exec(sql`
    delete from bookings where id = ${id} and owner_id = ${ownerId} and status = 'accepted'
    returning id
  `)
  return (result.rows?.length ?? 0) > 0
}

/** True while the kit is noted as out today or later: it cannot be dissolved. */
export async function kitGoesOut(db: Database, kitId: string): Promise<boolean> {
  const result = await db.exec(sql`
    select 1 from booking_kits
    where kit_id = ${kitId} and status in ${takesOut} and upper(period) > now() limit 1
  `)
  return (result.rows?.length ?? 0) > 0
}

/** Retention: outings over for 12 months, and those whose equipment no longer exists. */
export async function deleteOldOutings(db: Database): Promise<number> {
  const result = await db.exec(sql`
    delete from bookings b
    where upper(b.period) < now() - interval '12 months'
      or (not exists (select 1 from booking_kits bk where bk.booking_id = b.id)
          and not exists (select 1 from booking_items bi where bi.booking_id = b.id))
    returning b.id
  `)
  return result.rows?.length ?? 0
}
