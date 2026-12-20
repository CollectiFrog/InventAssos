// Reports (US-1.0.8): the only module that reads or writes `reports`. A report names an item, or
// its photo, or, from the public form, a page described in words. Moderators decide it once.
import { type Database, sql } from 'remix/data-table'

export const reportTargets = ['item', 'photo', 'other'] as const
export type ReportTarget = (typeof reportTargets)[number]

export const reportReasons = ['image', 'personal_data', 'illegal', 'other'] as const
export type ReportReason = (typeof reportReasons)[number]

/** How a report ends: the content went, or it stays. */
export type ReportDecision = 'removed' | 'kept'

/** Longest note, page description and e-mail a report keeps. */
export const reportLimits = { note: 1000, page: 500, contact: 254 } as const

export interface NewReport {
  itemId: string | null
  target: ReportTarget
  reason: ReportReason
  note: string | null
  page?: string | null
  contact?: string | null
  /** The member reporting; null for the public form. */
  reportedBy: string | null
}

/** Records a report; returns its ID. */
export async function createReport(db: Database, report: NewReport): Promise<string> {
  const result = await db.exec(sql`
    insert into reports (item_id, target, reason, note, page, contact, reported_by)
    values (${report.itemId}, ${report.target}, ${report.reason}, ${report.note},
            ${report.page ?? null}, ${report.contact ?? null}, ${report.reportedBy})
    returning id
  `)
  return String(result.rows?.[0]?.id)
}

/** An open report as the queue shows it. */
export interface OpenReport {
  id: string
  createdAt: Date
  target: ReportTarget
  reason: ReportReason
  note: string | null
  page: string | null
  contact: string | null
  /** True when a member sent it; false for the public form. */
  fromMember: boolean
  /** Null when no item is named, or it was deleted since. */
  item: { id: string; name: string } | null
  /** The item's photo, if it still has one. */
  photo: { hidden: boolean; storageKey: string } | null
}

function toOpenReport(row: Record<string, unknown>): OpenReport {
  return {
    id: String(row.id),
    createdAt: new Date(String(row.created_at)),
    target: String(row.target) as ReportTarget,
    reason: String(row.reason) as ReportReason,
    note: row.note == null ? null : String(row.note),
    page: row.page == null ? null : String(row.page),
    contact: row.contact == null ? null : String(row.contact),
    fromMember: row.reported_by != null,
    item: row.item_id == null ? null : { id: String(row.item_id), name: String(row.item_name) },
    photo:
      row.photo_id == null
        ? null
        : { hidden: row.hidden_at != null, storageKey: String(row.storage_key) },
  }
}

const openReportColumns = sql`
  r.id, r.created_at, r.target, r.reason, r.note, r.page, r.contact, r.reported_by, r.item_id,
  i.name as item_name, p.id as photo_id, p.hidden_at, p.storage_key
`

/** Open reports, oldest first: each must be answered within a month. */
export async function listOpenReports(db: Database): Promise<OpenReport[]> {
  const result = await db.exec(sql`
    select ${openReportColumns}
    from reports r
    left join items i on i.id = r.item_id
    left join item_photos p on p.item_id = r.item_id
    where r.status = 'open'
    order by r.created_at, r.id
  `)
  return (result.rows ?? []).map(toOpenReport)
}

/** One open report, or null when it does not exist or is decided. */
export async function findOpenReport(db: Database, id: string): Promise<OpenReport | null> {
  const result = await db.exec(sql`
    select ${openReportColumns}
    from reports r
    left join items i on i.id = r.item_id
    left join item_photos p on p.item_id = r.item_id
    where r.id = ${id} and r.status = 'open'
  `)
  const row = result.rows?.[0]
  return row ? toOpenReport(row) : null
}

/** How many reports wait for a decision: shown on the Administration tab. */
export async function countOpenReports(db: Database): Promise<number> {
  const result = await db.exec(sql`select count(*)::int as n from reports where status = 'open'`)
  return Number(result.rows?.[0]?.n ?? 0)
}

/** Whom to tell the decision: the member's e-mail, or the address given on the public form. */
export async function reporterAddress(db: Database, id: string): Promise<string | null> {
  const result = await db.exec(sql`
    select coalesce(u.email, r.contact) as address
    from reports r left join users u on u.id = r.reported_by and u.status = 'active'
    where r.id = ${id}
  `)
  const address = result.rows?.[0]?.address
  return address == null ? null : String(address)
}

/** Decides an open report; false when it was already decided. */
export async function decideReport(
  db: Database,
  id: string,
  decision: ReportDecision,
  decidedBy: string,
): Promise<boolean> {
  const result = await db.exec(sql`
    update reports set status = ${decision}, decided_by = ${decidedBy}, decided_at = now()
    where id = ${id} and status = 'open'
    returning id
  `)
  return (result.rows?.length ?? 0) > 0
}

/**
 * Decides every open report on an item at once, when a moderator removed the item or its photo
 * another way (US-0.8.2); `target` limits it to the photo's reports. Returns their IDs.
 */
export async function decideItemReports(
  db: Database,
  itemId: string,
  decision: ReportDecision,
  decidedBy: string,
  target?: ReportTarget,
): Promise<string[]> {
  const result = await db.exec(sql`
    update reports set status = ${decision}, decided_by = ${decidedBy}, decided_at = now()
    where item_id = ${itemId} and status = 'open'
      ${target ? sql`and target = ${target}` : sql``}
    returning id
  `)
  return (result.rows ?? []).map((row) => String(row.id))
}

/** Reports decided more than 12 months ago are deleted (US-1.0.6); open ones stay. */
export async function deleteOldReports(db: Database): Promise<number> {
  const result = await db.exec(sql`
    delete from reports where decided_at < now() - interval '12 months' returning id
  `)
  return result.rows?.length ?? 0
}

/** The reports a member sent, for their data copy: no item name, no other person. */
export async function listReportsSentBy(db: Database, userId: string) {
  const result = await db.exec(sql`
    select target, reason, note, status, created_at, decided_at from reports
    where reported_by = ${userId} order by created_at
  `)
  return (result.rows ?? []).map((row) => ({
    target: String(row.target),
    reason: String(row.reason),
    note: row.note == null ? null : String(row.note),
    status: String(row.status),
    sentAt: new Date(String(row.created_at)).toISOString(),
    decidedAt: row.decided_at == null ? null : new Date(String(row.decided_at)).toISOString(),
  }))
}
