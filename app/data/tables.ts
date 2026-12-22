// Table definitions for remix/data-table. They mirror db/migrations; the SQL is the source of truth.
import { column as c, type TableRow, table } from 'remix/data-table'

/** Account statuses (data model). */
export const userStatuses = ['pending', 'active', 'rejected', 'disabled', 'deleted'] as const
export type UserStatus = (typeof userStatuses)[number]

/** Platform roles stored on the account; admins also come from PLATFORM_ADMIN_EMAILS (ADR 0028). */
export const userRoles = ['member', 'moderator', 'admin'] as const
export type UserRole = (typeof userRoles)[number]

/** What an e-mailed token is for: signing in, or choosing a password (ADR 0029). */
export const tokenPurposes = ['sign_in', 'password_reset'] as const
export type TokenPurpose = (typeof tokenPurposes)[number]

export const users = table({
  name: 'users',
  columns: {
    id: c.uuid(),
    email: c.text(),
    name: c.text(),
    phone: c.text().nullable(),
    /** When the person chose to show their phone (US-1.0.3); null: not shown. */
    phone_shared_at: c.timestamp({ withTimezone: true }).nullable(),
    status: c.enum(userStatuses),
    role: c.enum(userRoles),
    /** scrypt hash of the password (ADR 0029); null until the person chooses one. */
    password_hash: c.text().nullable(),
    rejection_reason: c.text().nullable(),
    created_at: c.timestamp({ withTimezone: true }),
    updated_at: c.timestamp({ withTimezone: true }),
    deleted_at: c.timestamp({ withTimezone: true }).nullable(),
  },
})

export type User = TableRow<typeof users>

export const sessions = table({
  name: 'sessions',
  columns: {
    id: c.text(),
    user_id: c.uuid().nullable(),
    data: c.json(),
    expires_at: c.timestamp({ withTimezone: true }),
    created_at: c.timestamp({ withTimezone: true }),
  },
})

export const rateLimits = table({
  name: 'rate_limits',
  primaryKey: 'key_hash',
  columns: {
    key_hash: c.text(),
    hits: c.integer(),
    reset_at: c.timestamp({ withTimezone: true }),
  },
})

export const signInTokens = table({
  name: 'sign_in_tokens',
  primaryKey: 'token_hash',
  columns: {
    token_hash: c.text(),
    user_id: c.uuid(),
    purpose: c.enum(tokenPurposes),
    expires_at: c.timestamp({ withTimezone: true }),
    used_at: c.timestamp({ withTimezone: true }).nullable(),
    created_at: c.timestamp({ withTimezone: true }),
  },
})

export const auditLog = table({
  name: 'audit_log',
  columns: {
    id: c.integer(),
    actor_id: c.uuid().nullable(),
    action: c.text(),
    entity: c.text(),
    entity_id: c.text(),
    payload: c.json(),
    at: c.timestamp({ withTimezone: true }),
  },
})

export const collectifStatuses = ['pending', 'active', 'rejected'] as const
export type CollectifStatus = (typeof collectifStatuses)[number]

export const collectifs = table({
  name: 'collectifs',
  columns: {
    id: c.uuid(),
    name: c.text(),
    slug: c.text(),
    description: c.text(),
    /** Empty only for a collectif created before V0.7 with no location (migration 0010). */
    city: c.text(),
    contact_phone: c.text().nullable(),
    /** When a responsible chose to show the contact phone (US-1.0.3); null: not shown. */
    contact_phone_shared_at: c.timestamp({ withTimezone: true }).nullable(),
    status: c.enum(collectifStatuses),
    requested_by: c.uuid().nullable(),
    validated_by: c.uuid().nullable(),
    validated_at: c.timestamp({ withTimezone: true }).nullable(),
    rejection_reason: c.text().nullable(),
    created_at: c.timestamp({ withTimezone: true }),
    updated_at: c.timestamp({ withTimezone: true }),
  },
})

export type Collectif = TableRow<typeof collectifs>

/** Statuses of a membership row: a request, then its outcome (ADR 0020). */
export const membershipStatuses = ['pending', 'active', 'rejected', 'removed'] as const
export type MembershipStatus = (typeof membershipStatuses)[number]

/** Roles within a collectif (ADR 0020): a responsible can do everything a member can. */
export const membershipRoles = ['member', 'responsible'] as const
export type MembershipRole = (typeof membershipRoles)[number]

export const collectifMembers = table({
  name: 'collectif_members',
  primaryKey: ['user_id', 'collectif_id'],
  columns: {
    user_id: c.uuid(),
    collectif_id: c.uuid(),
    role: c.enum(membershipRoles),
    status: c.enum(membershipStatuses),
    requested_at: c.timestamp({ withTimezone: true }),
    validated_by: c.uuid().nullable(),
    validated_at: c.timestamp({ withTimezone: true }).nullable(),
  },
})

export type Membership = TableRow<typeof collectifMembers>

export const locations = table({
  name: 'locations',
  columns: {
    id: c.uuid(),
    name: c.text(),
    city: c.text(),
    address: c.text().nullable(),
    notes: c.text().nullable(),
    /** The owning actor: a collectif or a person (ADR 0040). */
    owner_id: c.uuid(),
    created_at: c.timestamp({ withTimezone: true }),
    updated_at: c.timestamp({ withTimezone: true }),
  },
})

/**
 * A location as the app reads it: the row, plus its owner split by kind (exactly one is set), which
 * the permission rules read. The data module derives them from `owner_id`.
 */
export type Location = TableRow<typeof locations> & {
  collectif_id: string | null
  user_id: string | null
}

export const categories = table({
  name: 'categories',
  columns: {
    id: c.text(),
    name: c.text(),
    position: c.integer(),
  },
})

export type Category = TableRow<typeof categories>

/** Item conditions, stored in English, shown in French (`conditionLabels`). */
export const itemConditions = ['new', 'good', 'worn', 'repair', 'broken'] as const
export type ItemCondition = (typeof itemConditions)[number]

/** Why an item left the inventory (US-0.5.5). */
export const archiveReasons = ['sold', 'lost', 'broken', 'other', 'moderated'] as const
export type ArchiveReason = (typeof archiveReasons)[number]

/** The reasons a manager picks; `moderated` is set only by a moderation (US-0.8.2). */
export const ownerArchiveReasons = ['sold', 'lost', 'broken', 'other'] as const

export const items = table({
  name: 'items',
  columns: {
    id: c.uuid(),
    name: c.text(),
    description: c.text().nullable(),
    category_id: c.text(),
    brand: c.text().nullable(),
    model: c.text().nullable(),
    /** The catalogue model its brand + model name (US-1.2.1); null without a model text. */
    model_id: c.uuid().nullable(),
    /** Who sees it, overriding its owner's default (US-1.3.3); null: the owner's default. */
    visibility: c.enum(['private', 'collectifs', 'public'] as const).nullable(),
    /** Whether it shows when it is free (US-1.4.1); off until its owner turns it on. */
    shows_availability: c.boolean(),
    ref: c.text().nullable(),
    replacement_value: c.decimal(10, 2).nullable(),
    /** The owning actor: a collectif or a person (ADR 0040). */
    owner_id: c.uuid(),
    archived_at: c.timestamp({ withTimezone: true }).nullable(),
    archive_reason: c.enum(archiveReasons).nullable(),
    created_by: c.uuid().nullable(),
    created_at: c.timestamp({ withTimezone: true }),
    updated_at: c.timestamp({ withTimezone: true }),
  },
})

/**
 * An item as the app reads it: the row, its owner split by kind (exactly one is set), and its stock
 * read from its pieces (`item_units`): how many, where most of them are, their most common
 * condition, and the serial number of a single piece.
 */
export type Item = TableRow<typeof items> & {
  owner_collectif_id: string | null
  owner_user_id: string | null
  quantity: number
  location_id: string
  condition: ItemCondition | null
  serial_number: string | null
}

/** Most pieces one item may have: each is a row (US-0.11.1). */
export const maxItemQuantity = 9999
