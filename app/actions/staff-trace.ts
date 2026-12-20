// Staff consultations outside their own reach (US-1.0.7, GDPR audit G14): admins and moderators
// see every inventory, and admins every address, so each page they could not open as an ordinary
// user leaves an ID-only `staff.viewed` entry in the audit log.
import { logAction } from '../data/audit-log.ts'
import type { CurrentUser } from '../middleware/current-user.ts'
import type { AppContext } from '../middleware/index.ts'
import { isActiveStaff } from '../permissions.ts'

/** The same person without the admin and moderator powers: what they would see as a user. */
export function withoutStaffPowers(actor: CurrentUser): CurrentUser {
  return { ...actor, isAdmin: false, isModerator: false }
}

/**
 * Logs `staff.viewed` when `actor` is staff and `seesAsUser` says the page would be closed to them
 * without that role. `seesAsUser` runs only for staff, so it may query the database.
 */
export async function traceStaffView(
  context: AppContext,
  actor: CurrentUser,
  entity: 'item' | 'collectif' | 'location',
  entityId: string,
  seesAsUser: (user: CurrentUser) => boolean | Promise<boolean>,
): Promise<void> {
  if (!isActiveStaff(actor)) return
  if (await seesAsUser(withoutStaffPowers(actor))) return
  await logAction(context.db, { actorId: actor.id, action: 'staff.viewed', entity, entityId })
}
