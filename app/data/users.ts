// Data access for accounts: the only module that reads or writes the `users` table.
import { and, type Database, inList } from 'remix/data-table'

import { isUuid } from './ids.ts'
import { type User, type UserRole, type UserStatus, users } from './tables.ts'

/** E-mails are compared case-insensitively: store and look them up in this form. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** Finds an account by e-mail, whatever its status. */
export async function findUserByEmail(db: Database, email: string): Promise<User | null> {
  return db.findOne(users, { where: { email: normalizeEmail(email) } })
}

/** Finds an account by ID. */
export async function findUserById(db: Database, id: string): Promise<User | null> {
  return isUuid(id) ? db.find(users, id) : null
}

/** Creates an account; `pending` unless a status is given (platform admins start `active`). */
export async function createUser(
  db: Database,
  input: { email: string; name: string; status?: UserStatus },
): Promise<User> {
  return db.create(
    users,
    {
      email: normalizeEmail(input.email),
      name: input.name.trim(),
      status: input.status ?? 'pending',
    },
    { returnRow: true },
  )
}

/** Changes an account's status; clears the rejection reason unless one is given. */
export async function setUserStatus(
  db: Database,
  id: string,
  status: UserStatus,
  rejectionReason: string | null = null,
): Promise<User> {
  return db.update(users, id, {
    status,
    rejection_reason: rejectionReason,
    updated_at: new Date(),
  })
}

/**
 * Aligns an account with PLATFORM_ADMIN_EMAILS (US-0.2.5): a listed e-mail becomes an active account
 * without approval. Admin rights are read from the list on every request, not stored. Disabled
 * accounts stay disabled.
 */
export async function syncPlatformAdmin(
  db: Database,
  user: User,
  adminEmails: ReadonlySet<string>,
): Promise<User> {
  const listed = adminEmails.has(user.email)
  const activate = listed && (user.status === 'pending' || user.status === 'rejected')
  if (!activate) return user

  return db.update(users, user.id, {
    status: 'active' as const,
    rejection_reason: null,
    updated_at: new Date(),
  })
}

/** Accounts waiting for approval, oldest first. */
export async function listPendingUsers(db: Database): Promise<User[]> {
  return db.findMany(users, { where: { status: 'pending' }, orderBy: ['created_at', 'asc'] })
}

/** Updates the fields a person edits on their profile (US-0.2.6). */
export async function updateProfile(
  db: Database,
  id: string,
  profile: { name: string; phone: string | null },
): Promise<User> {
  const user = await db.update(users, id, {
    name: profile.name,
    phone: profile.phone,
    updated_at: new Date(),
  })
  // An emptied phone has nothing left to share: a new one starts unshared.
  if (profile.phone === null && user.phone_shared_at !== null) {
    return db.update(users, id, { phone_shared_at: null })
  }
  return user
}

/** Disabled accounts, by name, for the admin who may re-enable them (US-0.6.5). */
export async function listDisabledUsers(db: Database): Promise<User[]> {
  return db.findMany(users, { where: { status: 'disabled' }, orderBy: ['name', 'asc'] })
}

/** Active accounts, by name. */
export async function listActiveUsers(db: Database): Promise<User[]> {
  return db.findMany(users, { where: { status: 'active' }, orderBy: ['name', 'asc'] })
}

/** Stores a new password hash (ADR 0029). */
export async function setPasswordHash(db: Database, id: string, hash: string): Promise<User> {
  return db.update(users, id, { password_hash: hash, updated_at: new Date() })
}

/** Names or removes a moderator or an admin (US-0.8.1, US-0.10.7). */
export async function setUserRole(db: Database, id: string, role: UserRole): Promise<User> {
  return db.update(users, id, { role, updated_at: new Date() })
}

/** Accounts holding a platform role, by name, whatever their status (a disabled one stays listed). */
export async function listUsersWithRole(
  db: Database,
  role: Exclude<UserRole, 'member'>,
): Promise<User[]> {
  return db.findMany(users, { where: { role }, orderBy: ['name', 'asc'] })
}

/** Accounts listed in PLATFORM_ADMIN_EMAILS that exist yet, by name. */
export async function listListedAdmins(
  db: Database,
  adminEmails: ReadonlySet<string>,
): Promise<User[]> {
  if (adminEmails.size === 0) return []
  return db.findMany(users, {
    where: inList(users.email, [...adminEmails]),
    orderBy: ['name', 'asc'],
  })
}

/** E-mails of the active staff named in the app, who receive the new-request notices too. */
export async function listActiveStaffEmails(db: Database): Promise<string[]> {
  const rows = await db.findMany(users, {
    where: and({ status: 'active' }, inList(users.role, ['moderator', 'admin'])),
  })
  return rows.map((user) => user.email)
}

/**
 * Shows or hides the person's phone (US-1.0.3). Sharing needs a phone; the date it starts is kept as
 * the proof of consent. Returns false when there is no phone to share.
 */
export async function setPhoneSharing(db: Database, id: string, shared: boolean): Promise<boolean> {
  const user = await db.find(users, id)
  if (user === null) return false
  if (shared && user.phone === null) return false
  if (shared === (user.phone_shared_at !== null)) return true
  await db.update(users, id, {
    phone_shared_at: shared ? new Date() : null,
    updated_at: new Date(),
  })
  return true
}
