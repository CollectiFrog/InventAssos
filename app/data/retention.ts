// Retention applied (US-1.0.6): personal data goes when its announced time is up. The durations
// are the association's choice, written in the record of processing (gdpr-register.md, R5.9).
// Run by the hourly maintenance job; each run that removes something is counted in the audit log.
import { type Database, sql } from 'remix/data-table'

import type { Mail } from '../mail/mailer.ts'
import { inactivityWarningMail } from '../mail/messages.ts'
import { canDeleteNow, deleteAccount, findDeletionObstacles } from './account-deletion.ts'
import { itemHistoryActions, logAction } from './audit-log.ts'
import { deleteOldOutings } from './availability.ts'
import { deleteOldReports } from './reports.ts'
import { deleteOldSignIns } from './sign-ins.ts'
import { sqlArray } from './sql-array.ts'

/** What one run removed; numbers only. */
export interface RetentionCounts {
  signIns: number
  /** Reports decided more than 12 months ago (US-1.0.8). */
  reports: number
  /** Outings over for 12 months, or left without equipment (US-1.4.2). */
  outings: number
  auditEntries: number
  /** Item-history entries older than 12 months whose author's account is deleted: author removed. */
  deletedAuthors: number
  refusalReasons: number
  unvalidatedAccounts: number
  inactivityWarnings: number
  inactiveAccounts: number
  /** Inactive accounts kept because an obstacle stops their deletion (US-1.0.5). */
  inactiveBlocked: number
}

/** How the inactivity warning reaches people. */
export interface RetentionMail {
  send(mail: Mail): Promise<void>
  signInUrl: string
}

/** Applies every retention duration once; `mail` absent, inactive accounts are left for later. */
export async function applyRetention(
  db: Database,
  mail: RetentionMail | null,
): Promise<RetentionCounts> {
  const counts: RetentionCounts = {
    signIns: await deleteOldSignIns(db),
    reports: await deleteOldReports(db),
    outings: await deleteOldOutings(db),
    auditEntries: await deleteOldAuditEntries(db),
    deletedAuthors: await forgetDeletedAuthors(db),
    refusalReasons: await clearOldRefusalReasons(db),
    unvalidatedAccounts: await deleteAccounts(db, await listUnvalidatedAccounts(db)),
    inactivityWarnings: mail ? await warnInactiveAccounts(db, mail) : 0,
    inactiveAccounts: 0,
    inactiveBlocked: 0,
  }
  if (mail) {
    const inactive = await listInactiveAccounts(db)
    counts.inactiveAccounts = await deleteAccounts(db, inactive)
    counts.inactiveBlocked = inactive.length - counts.inactiveAccounts
  }
  if (Object.values(counts).some((n) => n > 0)) {
    await logAction(db, {
      actorId: null,
      action: 'retention.applied',
      entity: 'platform',
      entityId: 'retention',
      payload: { ...counts },
    })
  }
  return counts
}

/** Log entries older than 12 months, except an existing item's history (US-0.5.6). */
async function deleteOldAuditEntries(db: Database): Promise<number> {
  const result = await db.exec(sql`
    delete from audit_log a
    where a.at < now() - interval '12 months'
      and not (
        a.entity = 'item' and a.action = any(${sqlArray(itemHistoryActions)}::text[])
        and exists (select 1 from items i where i.id::text = a.entity_id)
      )
    returning a.id
  `)
  return result.rows?.length ?? 0
}

/**
 * The ID of a deleted account is a pseudonym (R5.14): it leaves the item histories it still
 * signs once those lines are 12 months old; they then read « un compte supprimé » with no ID.
 */
async function forgetDeletedAuthors(db: Database): Promise<number> {
  const result = await db.exec(sql`
    update audit_log a set actor_id = null
    where a.at < now() - interval '12 months' and a.actor_id is not null
      and exists (select 1 from users u where u.id = a.actor_id and u.status = 'deleted')
    returning a.id
  `)
  return result.rows?.length ?? 0
}

/** A collectif's refusal reason, 6 months after the decision. */
async function clearOldRefusalReasons(db: Database): Promise<number> {
  const result = await db.exec(sql`
    update collectifs set rejection_reason = null
    where rejection_reason is not null and validated_at < now() - interval '6 months'
    returning id
  `)
  return result.rows?.length ?? 0
}

/** Sign-up requests never validated, pending or refused, untouched for 6 months. */
async function listUnvalidatedAccounts(db: Database): Promise<string[]> {
  const result = await db.exec(sql`
    select id from users
    where status in ('pending', 'rejected') and updated_at < now() - interval '6 months'
  `)
  return (result.rows ?? []).map((row) => String(row.id))
}

/** Active accounts without a sign-in for 23 months, not yet warned: one e-mail each. */
async function warnInactiveAccounts(db: Database, mail: RetentionMail): Promise<number> {
  const result = await db.exec(sql`
    select id, email from users
    where status = 'active' and inactivity_warned_at is null
      and coalesce(last_active_at, updated_at) < now() - interval '23 months'
  `)
  let warned = 0
  for (const row of result.rows ?? []) {
    // Only a sent warning starts the month before deletion; a failed one is tried again next run.
    try {
      await mail.send(inactivityWarningMail(String(row.email), mail.signInUrl))
    } catch (error) {
      console.error('Inactivity warning not sent', error)
      continue
    }
    await db.exec(sql`update users set inactivity_warned_at = now() where id = ${String(row.id)}`)
    warned++
  }
  return warned
}

/** An inactive account its deletion waits for: the staff contact the person (gdpr-audit C1). */
export interface BlockedInactiveAccount {
  id: string
  name: string
  email: string
  lastActiveAt: Date
}

/**
 * Accounts past their 24 months still there after the hourly run: an obstacle blocks their
 * deletion (US-1.0.5). Administration › Comptes lists them for the staff to settle.
 */
export async function listBlockedInactiveAccounts(db: Database): Promise<BlockedInactiveAccount[]> {
  const result = await db.exec(sql`
    select id, name, email, coalesce(last_active_at, updated_at) as last_active_at from users
    where status = 'active' and coalesce(last_active_at, updated_at) < now() - interval '24 months'
      and inactivity_warned_at < now() - interval '28 days'
    order by last_active_at
  `)
  return (result.rows ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    lastActiveAt: new Date(String(row.last_active_at)),
  }))
}

/**
 * Active accounts without a sign-in for 24 months, warned at least four weeks ago. A sign-in clears
 * the warning, so an account used since is never listed. An account approved but never used counts
 * from its last change.
 */
async function listInactiveAccounts(db: Database): Promise<string[]> {
  const result = await db.exec(sql`
    select id from users
    where status = 'active' and coalesce(last_active_at, updated_at) < now() - interval '24 months'
      and inactivity_warned_at < now() - interval '28 days'
  `)
  return (result.rows ?? []).map((row) => String(row.id))
}

/** Deletes each account that has no obstacle, nothing given; returns how many went. */
async function deleteAccounts(db: Database, ids: readonly string[]): Promise<number> {
  let deleted = 0
  for (const id of ids) {
    const done = await db.transaction(async (tx) => {
      if (!canDeleteNow(await findDeletionObstacles(tx, id))) return false
      const result = await deleteAccount(tx, id, [])
      await logAction(tx, {
        actorId: null,
        action: 'account.deleted',
        entity: 'user',
        entityId: id,
        payload: { given: 0, deleted: result.deleted, retention: true },
      })
      return true
    })
    if (done) deleted++
  }
  return deleted
}
