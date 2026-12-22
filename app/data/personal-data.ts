// A copy of one person's data (US-1.0.4, GDPR art. 15 and 20): everything the platform holds about
// them, and nothing about anyone else. Other people appear by their collectif or not at all; a
// place's address appears only for the person's own places.
import { type Database, sql } from 'remix/data-table'

import { listReportsSentBy } from './reports.ts'

type Row = Record<string, unknown>

const text = (value: unknown) => (value == null ? null : String(value))
const date = (value: unknown) => (value == null ? null : new Date(String(value)).toISOString())

export interface PersonalData {
  exportedAt: string
  account: Row
  memberships: Row[]
  places: Row[]
  items: Row[]
  conditionReports: Row[]
  actions: Row[]
  signIns: Row[]
  reports: Row[]
  sharing: Row
  outings: Row[]
  modelsAdded: Row[]
}

/** Gathers the person's data; photos are listed by item, without links (they expire). */
export async function collectPersonalData(db: Database, userId: string): Promise<PersonalData> {
  const user = await db.exec(sql`
    select name, email, phone, phone_shared_at, status, role, rejection_reason, created_at,
           last_active_at,
           password_hash is not null as has_password
    from users where id = ${userId}
  `)
  const u = user.rows?.[0] ?? {}
  const memberships = await db.exec(sql`
    select c.name as collectif, m.role, m.status, m.requested_at, m.validated_at
    from collectif_members m join collectifs c on c.id = m.collectif_id
    where m.user_id = ${userId} order by c.name
  `)
  const places = await db.exec(sql`
    select name, city, address, notes, created_at from locations
    where owner_id = ${userId} order by name
  `)
  const items = await db.exec(sql`
    select i.id, i.name, i.ref, cat.name as category, i.brand, i.model, i.description,
           i.replacement_value, i.archived_at, i.archive_reason, i.created_at,
           exists (select 1 from item_photos p where p.item_id = i.id) as has_photo,
           coalesce((
             select json_agg(json_build_object(
               'label', u.label, 'serialNumber', u.serial_number, 'condition', u.condition,
               'place', l.name, 'city', l.city, 'acquiredAt', u.acquired_at,
               'retiredAt', u.retired_at, 'notes', u.notes) order by l.name, u.label nulls last)
             from item_units u join locations l on l.id = u.location_id
             where u.item_id = i.id
           ), '[]') as pieces
    from items i join categories cat on cat.id = i.category_id
    where i.owner_id = ${userId}
    order by lower(i.name), i.id
  `)
  const reports = await db.exec(sql`
    select i.name as item, r.condition, r.quantity, r.note, r.reported_at
    from condition_reports r join items i on i.id = r.item_id
    where r.reported_by = ${userId} order by r.reported_at
  `)
  // The person's own actions; payloads are left out: they may name other people's objects.
  const actions = await db.exec(sql`
    select action, entity, at from audit_log where actor_id = ${userId} order by at
  `)
  // Outings of the person's equipment, and those they noted for a collectif.
  const outings = await db.exec(sql`
    select b.purpose, lower(b.period) as starts, upper(b.period) as ends, b.created_at,
           b.owner_id = ${userId} as own
    from bookings b where b.owner_id = ${userId} or b.decided_by = ${userId}
    order by lower(b.period), b.id
  `)
  const signIns = await db.exec(sql`
    select method, at from sign_ins where user_id = ${userId} order by at
  `)

  return {
    exportedAt: new Date().toISOString(),
    account: {
      name: text(u.name),
      email: text(u.email),
      phone: text(u.phone),
      phoneSharedSince: date(u.phone_shared_at),
      status: text(u.status),
      role: text(u.role),
      hasPassword: u.has_password === true,
      refusalReason: text(u.rejection_reason),
      createdAt: date(u.created_at),
      lastActiveAt: date(u.last_active_at),
    },
    memberships: (memberships.rows ?? []).map((row) => ({
      collectif: text(row.collectif),
      role: text(row.role),
      status: text(row.status),
      requestedAt: date(row.requested_at),
      validatedAt: date(row.validated_at),
    })),
    places: (places.rows ?? []).map((row) => ({
      name: text(row.name),
      city: text(row.city),
      address: text(row.address),
      notes: text(row.notes),
      createdAt: date(row.created_at),
    })),
    items: (items.rows ?? []).map((row) => ({
      id: text(row.id),
      name: text(row.name),
      reference: text(row.ref),
      category: text(row.category),
      brand: text(row.brand),
      model: text(row.model),
      description: text(row.description),
      replacementValue: row.replacement_value == null ? null : Number(row.replacement_value),
      archivedAt: date(row.archived_at),
      archiveReason: text(row.archive_reason),
      createdAt: date(row.created_at),
      hasPhoto: row.has_photo === true,
      pieces: row.pieces,
    })),
    conditionReports: (reports.rows ?? []).map((row) => ({
      item: text(row.item),
      condition: text(row.condition),
      quantity: Number(row.quantity),
      note: text(row.note),
      reportedAt: date(row.reported_at),
    })),
    actions: (actions.rows ?? []).map((row) => ({
      action: text(row.action),
      on: text(row.entity),
      at: date(row.at),
    })),
    signIns: (signIns.rows ?? []).map((row) => ({ method: text(row.method), at: date(row.at) })),
    reports: await listReportsSentBy(db, userId),
    sharing: {
      ownItems: String(
        (await db.exec(sql`select default_visibility from actors where id = ${userId}`)).rows?.[0]
          ?.default_visibility ?? 'collectifs',
      ),
    },
    outings: (outings.rows ?? []).map((row) => ({
      label: text(row.purpose),
      startsAt: date(row.starts),
      endsAt: date(row.ends),
      ofMyEquipment: row.own === true,
      notedAt: date(row.created_at),
    })),
    modelsAdded: (
      (
        await db.exec(sql`
        select brand, model, created_at from models where created_by = ${userId} order by created_at
      `)
      ).rows ?? []
    ).map((row) => ({
      brand: text(row.brand),
      model: text(row.model),
      addedAt: date(row.created_at),
    })),
  }
}
