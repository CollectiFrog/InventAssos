// Limits on what someone can make the server do repeatedly: e-mails sent on their request (ADR 0018,
// issue #70) and whole-inventory exports (US-0.10.4).
import { createHmac } from 'node:crypto'

import type { Database } from 'remix/data-table'

import { hitRateLimit, type RateLimit, type RateLimitResult } from './data/rate-limits.ts'
import { listActiveStaffEmails } from './data/users.ts'
import { type Mail, type Mailer, sendSafely } from './mail/mailer.ts'
import type { AppSettings } from './middleware/services.ts'

/** Every limit the app applies; tests may pass their own. */
export interface RateLimits {
  /** Sign-in links and sign-up answers e-mailed to one address. */
  mailsPerAddress: RateLimit
  /** Sign-in and sign-up forms posted from one client address. */
  formsPerClient: RateLimit
  /** Password tries for one address, right or wrong (ADR 0029): bounds guessing one account. */
  passwordTriesPerAddress: RateLimit
  /** New-collectif, responsibility and re-application requests by one user. */
  requestsPerUser: RateLimit
  /** Contact messages sent by one user (US-0.6.3). */
  contactsPerUser: RateLimit
  /** Reports sent by one member, or through the public form from one client address (US-1.0.8). */
  reportsPerSender: RateLimit
  /** "New request" e-mails to the admins, per kind; the admin queue lists every request anyway. */
  adminNotifications: RateLimit
  /** CSV exports by one user (US-0.10.4): each reads a whole inventory. */
  exportsPerUser: RateLimit
  /** Files sent to the import by one user (US-0.10.1): each is parsed and stored for an hour. */
  uploadsPerUser: RateLimit
  /** Photos sent by one user (US-0.12.1): each is decoded and re-encoded twice. */
  photosPerUser: RateLimit
}

const hour = 60 * 60
const day = 24 * hour

/** Production limits (ADR 0018). */
export const defaultRateLimits: RateLimits = {
  mailsPerAddress: { limit: 5, windowSeconds: hour },
  formsPerClient: { limit: 20, windowSeconds: 15 * 60 },
  passwordTriesPerAddress: { limit: 10, windowSeconds: hour },
  requestsPerUser: { limit: 5, windowSeconds: day },
  contactsPerUser: { limit: 10, windowSeconds: day },
  reportsPerSender: { limit: 10, windowSeconds: day },
  adminNotifications: { limit: 5, windowSeconds: hour },
  exportsPerUser: { limit: 30, windowSeconds: hour },
  uploadsPerUser: { limit: 20, windowSeconds: hour },
  photosPerUser: { limit: 60, windowSeconds: hour },
}

/**
 * The key a counter is stored under: an HMAC with a server secret (US-1.0.9), so an e-mail or an IP
 * address cannot be found again from the table by hashing guesses.
 */
function keyed(settings: AppSettings, key: string): string {
  return createHmac('sha256', settings.rateLimitSecret ?? '')
    .update(key)
    .digest('hex')
}

function limits(settings: AppSettings): RateLimits {
  return settings.rateLimits ?? defaultRateLimits
}

/** One sign-in or sign-up form posted by a visitor, counted per client address. */
export function hitFormFromClient(
  db: Database,
  settings: AppSettings,
  clientAddress: string,
): Promise<RateLimitResult> {
  return hitRateLimit(db, keyed(settings, `form:${clientAddress}`), limits(settings).formsPerClient)
}

/** One e-mail to an address that asked for a link or an account, whether it has one or not. */
export async function mayMailAddress(
  db: Database,
  settings: AppSettings,
  email: string,
): Promise<boolean> {
  return (
    await hitRateLimit(db, keyed(settings, `mail:${email}`), limits(settings).mailsPerAddress)
  ).allowed
}

/** One password try for an address, whether it has an account or not (ADR 0029). */
export function hitPasswordTry(
  db: Database,
  settings: AppSettings,
  email: string,
): Promise<RateLimitResult> {
  return hitRateLimit(
    db,
    keyed(settings, `password:${email}`),
    limits(settings).passwordTriesPerAddress,
  )
}

/** One CSV export by a user (US-0.10.4). */
export function hitExport(
  db: Database,
  settings: AppSettings,
  userId: string,
): Promise<RateLimitResult> {
  return hitRateLimit(db, keyed(settings, `export:${userId}`), limits(settings).exportsPerUser)
}

/** One file sent to the import by a user (US-0.10.1). */
export function hitUpload(
  db: Database,
  settings: AppSettings,
  userId: string,
): Promise<RateLimitResult> {
  return hitRateLimit(db, keyed(settings, `import:${userId}`), limits(settings).uploadsPerUser)
}

/** One photo sent by a user (US-0.12.1). */
export function hitPhotoUpload(
  db: Database,
  settings: AppSettings,
  userId: string,
): Promise<RateLimitResult> {
  return hitRateLimit(db, keyed(settings, `photo:${userId}`), limits(settings).photosPerUser)
}

/** One request that notifies the admins (new collectif, responsibility, re-application). */
export function hitUserRequest(
  db: Database,
  settings: AppSettings,
  userId: string,
): Promise<RateLimitResult> {
  return hitRateLimit(db, keyed(settings, `request:${userId}`), limits(settings).requestsPerUser)
}

/** One contact message sent by a user. */
export function hitContact(
  db: Database,
  settings: AppSettings,
  userId: string,
): Promise<RateLimitResult> {
  return hitRateLimit(db, keyed(settings, `contact:${userId}`), limits(settings).contactsPerUser)
}

/** One report, by a member (their ID) or through the public form (the client address). */
export function hitReport(
  db: Database,
  settings: AppSettings,
  sender: string,
): Promise<RateLimitResult> {
  return hitRateLimit(db, keyed(settings, `report:${sender}`), limits(settings).reportsPerSender)
}

/** Kinds of request the admins and moderators are told about. */
export type AdminNotice = 'account' | 'collectif' | 'responsible' | 'report'

/**
 * E-mails the admins and the active moderators about a new request (US-0.8.2), unless they were
 * told about this kind recently.
 */
export async function notifyAdmins(
  db: Database,
  mailer: Mailer,
  settings: AppSettings,
  kind: AdminNotice,
  mail: (admins: string[]) => Mail,
): Promise<void> {
  const admins = [...new Set([...settings.adminEmails, ...(await listActiveStaffEmails(db))])]
  if (admins.length === 0) return
  const { allowed } = await hitRateLimit(
    db,
    keyed(settings, `admins:${kind}`),
    limits(settings).adminNotifications,
  )
  if (!allowed) return
  // One e-mail per person: admins and moderators never see each other's address.
  for (const to of admins) await sendSafely(mailer, mail([to]))
}
