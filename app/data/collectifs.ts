// Data access for collectifs: the only module that reads or writes the `collectifs` table.
import { and, type Database, inList, ne, sql } from 'remix/data-table'

import { isUuid } from './ids.ts'
import { holdsWords, readWords } from './search.ts'
import { type Collectif, type CollectifStatus, collectifs } from './tables.ts'

/** URL-safe form of a name; two names with the same slug count as the same collectif. */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** The pending or active collectif using this slug, if any (rejected ones free their name). */
export async function findCollectifHoldingSlug(
  db: Database,
  slug: string,
): Promise<Collectif | null> {
  return db.findOne(collectifs, { where: and({ slug }, ne(collectifs.status, 'rejected')) })
}

/** Finds a collectif by ID, whatever its status. */
export async function findCollectifById(db: Database, id: string): Promise<Collectif | null> {
  return isUuid(id) ? db.find(collectifs, id) : null
}

/** Finds the active collectif with this slug. */
export async function findActiveCollectifBySlug(
  db: Database,
  slug: string,
): Promise<Collectif | null> {
  return db.findOne(collectifs, { where: { slug, status: 'active' } })
}

/** Records a request for a new collectif, `pending` until a platform admin decides. */
export async function createCollectifRequest(
  db: Database,
  input: {
    name: string
    city: string
    description: string
    contactPhone: string | null
    /** Show the contact phone to members and to those who see its items (US-1.0.3). */
    contactPhoneShared: boolean
    requestedBy: string
  },
): Promise<Collectif> {
  return db.create(
    collectifs,
    {
      name: input.name,
      slug: slugify(input.name),
      city: input.city,
      description: input.description,
      contact_phone: input.contactPhone,
      contact_phone_shared_at:
        input.contactPhone !== null && input.contactPhoneShared ? new Date() : null,
      requested_by: input.requestedBy,
    },
    { returnRow: true },
  )
}

/** Collectifs with a given status, by name. */
export async function listCollectifs(db: Database, status: CollectifStatus): Promise<Collectif[]> {
  return db.findMany(collectifs, { where: { status }, orderBy: ['name', 'asc'] })
}

/**
 * Active collectifs for the directory, by name; `query` matches the name or the city, ignoring case
 * and accents (US-0.7.12).
 */
export async function searchActiveCollectifs(db: Database, query = ''): Promise<Collectif[]> {
  const typed = query.trim()
  const match = typed
    ? sql`and ${holdsWords(sql`concat_ws('|', name, city)`, await readWords(db, typed))}`
    : sql``
  const result = await db.exec(sql`
    select id from collectifs where status = 'active' ${match}
    order by inv_fold(name), id
  `)
  const ids = (result.rows ?? []).map((row) => String(row.id))
  if (ids.length === 0) return []
  const rows = await db.findMany(collectifs, { where: inList(collectifs.id, ids) })
  const byId = new Map(rows.map((row) => [row.id, row]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

/** Active collectifs whose name holds every word (US-1.5.6). */
export async function searchCollectifNames(
  db: Database,
  query: string,
  limit: number,
): Promise<{ slug: string; name: string }[]> {
  const result = await db.exec(sql`
    select slug, name from collectifs
    where status = 'active' and ${holdsWords(sql`name`, await readWords(db, query))}
    order by inv_fold(name), id limit ${limit}
  `)
  return (result.rows ?? []).map((row) => ({ slug: String(row.slug), name: String(row.name) }))
}

/** Pending requests made by one person. */
export async function listPendingRequestsBy(db: Database, userId: string): Promise<Collectif[]> {
  return db.findMany(collectifs, {
    where: { requested_by: userId, status: 'pending' },
    orderBy: ['created_at', 'asc'],
  })
}

/** Marks a pending collectif active or rejected, recording who decided. */
export async function decideCollectif(
  db: Database,
  id: string,
  decision: { status: 'active' | 'rejected'; adminId: string; rejectionReason?: string | null },
): Promise<Collectif> {
  return db.update(collectifs, id, {
    status: decision.status,
    validated_by: decision.adminId,
    validated_at: new Date(),
    rejection_reason: decision.rejectionReason ?? null,
    updated_at: new Date(),
  })
}

/** A pending collectif with the name and e-mail of whoever asked for it. */
export interface PendingCollectif {
  id: string
  name: string
  city: string
  description: string
  contactPhone: string | null
  requesterName: string | null
  requesterEmail: string | null
  createdAt: Date
}

/** Pending collectif requests for the admin queue, oldest first. */
export async function listPendingCollectifs(db: Database): Promise<PendingCollectif[]> {
  const result = await db.exec(sql`
    select c.id, c.name, c.city, c.description, c.contact_phone, c.created_at,
           u.name as requester_name, u.email as requester_email
    from collectifs c left join users u on u.id = c.requested_by
    where c.status = 'pending'
    order by c.created_at
  `)
  return (result.rows ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    city: String(row.city),
    description: String(row.description),
    contactPhone: row.contact_phone === null ? null : String(row.contact_phone),
    requesterName: row.requester_name === null ? null : String(row.requester_name),
    requesterEmail: row.requester_email === null ? null : String(row.requester_email),
    createdAt: new Date(String(row.created_at)),
  }))
}

/**
 * Updates a collectif's presentation, its name included (US-0.3.5, US-0.10.14). The slug follows
 * the name, so its address reads like it; the caller checks that no other collectif holds it.
 */
export async function updateCollectifProfile(
  db: Database,
  id: string,
  profile: {
    name: string
    city: string
    description: string
    contactPhone: string | null
    contactPhoneShared: boolean
  },
): Promise<Collectif> {
  const before = await db.find(collectifs, id)
  // Sharing keeps the date it started (the proof of consent) while it goes on.
  const sharedAt =
    profile.contactPhone === null || !profile.contactPhoneShared
      ? null
      : (before?.contact_phone_shared_at ?? new Date())
  return db.update(collectifs, id, {
    name: profile.name,
    slug: slugify(profile.name),
    city: profile.city,
    description: profile.description,
    contact_phone: profile.contactPhone,
    contact_phone_shared_at: sharedAt,
    updated_at: new Date(),
  })
}
