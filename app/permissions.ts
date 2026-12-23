// One function per action in docs/dev/architecture/permissions.md. Everything not allowed here is
// denied. Controllers call these on the server; hiding a button is never the only barrier.
import type { ItemScope } from './data/items.ts'
import type { CurrentUser } from './middleware/current-user.ts'

/** Who is acting: the signed-in user, or null for a visitor. */
export type Actor = CurrentUser | null

/** A platform admin, listed or named in the app (ADR 0028), with an active account. */
export function isActiveAdmin(actor: Actor): actor is CurrentUser {
  return actor !== null && actor.status === 'active' && actor.isAdmin
}

/** An active moderator (US-0.8.1); an admin is never treated as one. */
export function isActiveModerator(actor: Actor): boolean {
  return isValidatedUser(actor) && actor.isModerator && !actor.isAdmin
}

/**
 * Platform staff: an active admin or moderator, who run the approval queue (ADR 0020). Not a type
 * guard: a false answer says nothing about whether someone is signed in.
 */
export function isActiveStaff(actor: Actor): boolean {
  return isActiveAdmin(actor) || isActiveModerator(actor)
}

/** A validated (active) user, admin or not. */
export function isValidatedUser(actor: Actor): actor is CurrentUser {
  return actor !== null && actor.status === 'active'
}

/** "Approve or reject an account": admin or moderator. */
export function canReviewAccounts(actor: Actor): boolean {
  return isActiveStaff(actor)
}

/** "Manage own profile" (UC05): any validated user, for their own account only. */
export function canEditOwnProfile(actor: Actor): boolean {
  return isValidatedUser(actor)
}

/** An account as the account rules see it: who it is and which platform role it holds. */
export interface AccountTarget {
  id: string
  /** In PLATFORM_ADMIN_EMAILS: nobody acts on them from the app. */
  isListedAdmin: boolean
  /** Named admin in the app (ADR 0028): only another admin acts on them. */
  isNamedAdmin: boolean
  isModerator: boolean
}

/** A moderator never acts on an admin or another moderator (US-0.8.2); an admin may, except on a listed one. */
function staffMayActOn(actor: Actor, target: AccountTarget): boolean {
  if (target.isListedAdmin) return false
  return isActiveAdmin(actor) || (!target.isModerator && !target.isNamedAdmin)
}

/**
 * "Disable an account": admin or moderator; never their own account, nor a listed admin (one admin
 * must not lock the others out; they leave PLATFORM_ADMIN_EMAILS instead), nor, for a moderator,
 * another moderator.
 */
export function canDisableAccount(actor: Actor, target: AccountTarget): boolean {
  return isActiveStaff(actor) && actor?.id !== target.id && staffMayActOn(actor, target)
}

/** "Re-enable a disabled account": admin, or moderator if not a moderator's (US-0.6.5, US-0.8.2). */
export function canEnableAccount(actor: Actor, target: AccountTarget): boolean {
  return isActiveStaff(actor) && staffMayActOn(actor, target)
}

/** "Name or remove a moderator or an admin": admin only (US-0.8.1, US-0.10.7). */
export function canManageTeam(actor: Actor): boolean {
  return isActiveAdmin(actor)
}

/**
 * Give or take back someone's platform role: an admin, never on their own account (one could lock
 * oneself out) nor on a listed admin, whose rights come from PLATFORM_ADMIN_EMAILS (ADR 0028).
 */
export function canChangeRoleOf(actor: Actor, target: AccountTarget): boolean {
  return canManageTeam(actor) && actor?.id !== target.id && !target.isListedAdmin
}

/** "Request a new collectif": any validated user (admins and responsibles included). */
export function canRequestCollectif(actor: Actor): boolean {
  return isValidatedUser(actor)
}

/** "Add, rename, reorder, delete an unused category": admin or moderator. */
export function canManageCategories(actor: Actor): boolean {
  return isActiveStaff(actor)
}

/** "Approve or reject a collectif": admin or moderator. */
export function canReviewCollectifs(actor: Actor): boolean {
  return isActiveStaff(actor)
}

/**
 * "Request to become responsible of C": a validated user who does not belong to C yet. A member asks
 * C's responsibles instead (US-0.8.6), so that a refusal never costs them their membership.
 */
export function canRequestResponsibility(actor: Actor, collectifId: string): boolean {
  return isValidatedUser(actor) && !actor.memberCollectifIds.has(collectifId)
}

/** "Ask to join C" (US-0.8.3): a validated user who does not belong to C yet. */
export function canRequestMembership(actor: Actor, collectifId: string): boolean {
  return isValidatedUser(actor) && !actor.memberCollectifIds.has(collectifId)
}

/**
 * "Make a member of C responsible, remove a responsible of C" (US-0.8.6): a responsible of C, an
 * admin or a moderator, so that a collectif is never left without a responsible.
 */
export function canNameResponsibles(actor: Actor, collectifId: string): boolean {
  return (
    isActiveStaff(actor) || (isValidatedUser(actor) && actor.managedCollectifIds.has(collectifId))
  )
}

/**
 * "Remove a responsible of C": an admin, a responsible of C, or a moderator unless the person is
 * an admin or another moderator (a moderator never acts on them).
 */
export function canRemoveResponsible(
  actor: Actor,
  collectifId: string,
  target: AccountTarget,
): boolean {
  if (!canNameResponsibles(actor, collectifId)) return false
  if (!isValidatedUser(actor)) return false
  if (actor.isAdmin || actor.managedCollectifIds.has(collectifId)) return true
  return staffMayActOn(actor, target)
}

/** The same through the platform's replacement form, where only staff act. */
export function canRemoveResponsibleByPlatform(actor: Actor, target: AccountTarget): boolean {
  return canManageResponsibles(actor) && staffMayActOn(actor, target)
}

/** "Make a member of C responsible": as above, and never oneself unless admin. */
export function canPromoteToResponsible(
  actor: Actor,
  collectifId: string,
  userId: string,
): boolean {
  return canNameResponsibles(actor, collectifId) && decidesForSomeoneElse(actor, userId)
}

/** "Leave C" (US-0.8.8): any person of C; the last responsible names another one first. */
export function canLeaveCollectif(actor: Actor, collectifId: string): boolean {
  return isValidatedUser(actor) && actor.memberCollectifIds.has(collectifId)
}

/**
 * "Accept, reject or remove a member of C" (US-0.8.4): an active responsible of C only. The
 * platform approves accounts and collectifs, never who belongs to a collectif (ADR 0020).
 */
export function canManageMembers(actor: Actor, collectifId: string): boolean {
  return isValidatedUser(actor) && actor.managedCollectifIds.has(collectifId)
}

/** "Approve, reject or remove a responsible of C": admin or moderator. */
export function canManageResponsibles(actor: Actor): boolean {
  return isActiveStaff(actor)
}

/**
 * Nobody but an admin, who holds every right anyway, gives themselves a collectif: a moderator
 * never approves their own request, names themselves as a replacement or promotes themselves
 * (security review of V0.8). Moderators keep no manager right (ADR 0025).
 */
function decidesForSomeoneElse(actor: Actor, userId: string | null): boolean {
  if (actor === null || actor.isAdmin) return actor !== null
  return actor.id !== userId
}

/** "Approve a responsible of C" / name a replacement: staff, never for themselves (admins may). */
export function canMakeResponsibleByPlatform(actor: Actor, userId: string): boolean {
  return canManageResponsibles(actor) && decidesForSomeoneElse(actor, userId)
}

/** "Approve a collectif": staff, never the one they asked for themselves (admins may). */
export function canApproveCollectif(actor: Actor, requestedBy: string | null): boolean {
  return canReviewCollectifs(actor) && decidesForSomeoneElse(actor, requestedBy)
}

/** "Edit C's profile": platform admin, or an active responsible of C. */
export function canEditCollectif(actor: Actor, collectifId: string): boolean {
  if (!isValidatedUser(actor)) return false
  return isActiveStaff(actor) || actor.managedCollectifIds.has(collectifId)
}

/** "Create, edit, delete C's locations": platform admin, or an active responsible of C. */
export function canManageCollectifLocations(actor: Actor, collectifId: string): boolean {
  if (!isValidatedUser(actor)) return false
  return actor.isAdmin || actor.managedCollectifIds.has(collectifId)
}

/** "Create, edit, delete own personal locations": the owner only, admins included for their own. */
export function canManagePersonalLocations(actor: Actor, ownerUserId: string): boolean {
  return isValidatedUser(actor) && actor.id === ownerUserId
}

/** Whoever may edit or delete this location, according to its owner. */
export function canManageLocation(
  actor: Actor,
  location: { collectif_id: string | null; user_id: string | null },
): boolean {
  if (location.collectif_id !== null) {
    return canManageCollectifLocations(actor, location.collectif_id)
  }
  if (location.user_id !== null) return canManagePersonalLocations(actor, location.user_id)
  return false
}

/** True when the location belongs to a collectif the actor is a member or responsible of. */
function isLocationOfMyCollectif(
  actor: CurrentUser,
  location: { collectif_id: string | null },
): boolean {
  return location.collectif_id !== null && actor.memberCollectifIds.has(location.collectif_id)
}

/**
 * "See a location's full address": its managers, the members of its collectif (US-0.8.5) and the
 * platform admin. Everybody else gets the city only (ADR 0010); notes follow the same rule since
 * they often hold access codes.
 */
export function canSeeFullAddress(
  actor: Actor,
  location: { collectif_id: string | null; user_id: string | null },
): boolean {
  if (isActiveAdmin(actor) || canManageLocation(actor, location)) return true
  return isValidatedUser(actor) && isLocationOfMyCollectif(actor, location)
}

/**
 * "Add an item to a location" / "Move an item to a location": admin, a manager of it, or a member
 * of its collectif (US-0.8.5).
 */
export function canStoreItemsIn(
  actor: Actor,
  location: { collectif_id: string | null; user_id: string | null },
): boolean {
  if (!isValidatedUser(actor)) return false
  return (
    actor.isAdmin || canManageLocation(actor, location) || isLocationOfMyCollectif(actor, location)
  )
}

/**
 * "Import a file into a location" (US-0.10.1, US-0.10.5): whoever manages it, so a responsible of
 * C for C's locations and anyone for their own; the admins for any collectif's. Members may come
 * later (ADR 0027): change this line only.
 */
export function canImportInto(
  actor: Actor,
  location: { collectif_id: string | null; user_id: string | null },
): boolean {
  return isValidatedUser(actor) && canManageLocation(actor, location)
}

/**
 * "Export an owner's equipment" (US-0.10.4): the person their own, a responsible of the collectif,
 * an admin. Members and moderators export only their own for now (ADR 0027); one line to change.
 */
export function canExportInventoryOf(
  actor: Actor,
  owner: { collectifId: string } | { userId: string },
): boolean {
  if (!isValidatedUser(actor)) return false
  if ('userId' in owner) return owner.userId === actor.id
  return actor.isAdmin || actor.managedCollectifIds.has(owner.collectifId)
}

/**
 * "Give or change an item's reference" (US-0.10.3): the reference lives in its owner's namespace,
 * so only the owner sets it (the person, a person of the owning collectif, an admin). Someone who
 * deposits or edits another person's item would otherwise learn which references that person uses.
 */
export function canSetItemRef(
  actor: Actor,
  owner: { collectifId: string } | { userId: string },
): boolean {
  if (!isValidatedUser(actor)) return false
  if (actor.isAdmin) return true
  if ('userId' in owner) return owner.userId === actor.id
  return actor.memberCollectifIds.has(owner.collectifId)
}

/** May the actor own an item as this owner: themselves, or a collectif they belong to (US-0.8.5). */
export function canAssignItemOwner(
  actor: Actor,
  owner: { collectifId: string } | { userId: string },
): boolean {
  if (!isValidatedUser(actor)) return false
  if ('userId' in owner) return owner.userId === actor.id
  return actor.isAdmin || actor.memberCollectifIds.has(owner.collectifId)
}

/** A kit's owner, as the kit rules read it (US-0.11.5). */
export interface KitAccess {
  ownerCollectifId: string | null
  ownerUserId: string | null
}

/**
 * "Create, fill, move, rename or dissolve a kit" (US-0.11.5): whoever may own items as its owner,
 * so the person for their own kits, the members and responsibles of C for C's, and the admins.
 */
export function canManageKit(actor: Actor, kit: KitAccess): boolean {
  if (kit.ownerUserId !== null) return canAssignItemOwner(actor, { userId: kit.ownerUserId })
  return (
    kit.ownerCollectifId !== null &&
    canAssignItemOwner(actor, { collectifId: kit.ownerCollectifId })
  )
}

/** "See a kit": whoever manages it, and the moderators, who see every inventory (ADR 0025). */
export function canSeeKit(actor: Actor, kit: KitAccess): boolean {
  return canManageKit(actor, kit) || isActiveStaff(actor)
}

/** The owners whose kits `canSeeKit` shows to the actor, for a listing. */
export function kitOwnersOf(actor: CurrentUser): string[] | 'all' {
  return isActiveStaff(actor) ? 'all' : [actor.id, ...actor.memberCollectifIds]
}

/**
 * "Choose whether an owner's items show their availability, note or remove their outings"
 * (US-1.4.1, US-1.4.2): whoever manages the owner's kits. A place's keeper does not, nor a moderator.
 */
export function canManageAvailability(actor: Actor, owner: KitAccess): boolean {
  return canManageKit(actor, owner)
}

/**
 * "See how many pieces of an item are free each day" (US-1.4.4): whoever sees it or its card, once
 * its owner shows it. Numbers only: what the outings are for is `canSeeAgenda`'s.
 */
export function canSeeFreeDays(
  actor: Actor,
  item: ItemVisibility & { shows_availability: boolean; archived_at: unknown },
): boolean {
  if (!item.shows_availability || item.archived_at != null) return false
  return canSeeItem(actor, item) || canSeeSharedItem(actor, item)
}

/** "See an owner's agenda, with what each outing is for": its managers and the staff. */
export function canSeeAgenda(actor: Actor, owner: KitAccess): boolean {
  return canSeeKit(actor, owner)
}

/**
 * US-0.5.2: a person may own an item stored in a collectif's location, set by whoever manages
 * that location (a responsible of C, or the admin). The person must be a validated account.
 */
export function canDepositForPerson(
  actor: Actor,
  location: { collectif_id: string | null; user_id: string | null },
): boolean {
  return location.collectif_id !== null && canManageCollectifLocations(actor, location.collectif_id)
}

/** The ownership and storage of an item, as the permission checks need them. */
export interface ItemAccess {
  owner_collectif_id: string | null
  owner_user_id: string | null
  /** Owner of the location the item is stored in. */
  locationCollectifId: string | null
  locationUserId: string | null
}

/**
 * "Edit, move, archive an item": admin; responsible of C if the item is in C's location or owned
 * by C; member of C if owned by C (US-0.8.5); validated user if they own it or it is in their own
 * location (ADR 0009).
 */
export function canEditItem(actor: Actor, item: ItemAccess): boolean {
  if (!isValidatedUser(actor)) return false
  if (actor.isAdmin) return true
  if (item.owner_user_id === actor.id) return true
  if (item.owner_collectif_id !== null && actor.memberCollectifIds.has(item.owner_collectif_id)) {
    return true
  }
  return canManageLocation(actor, {
    collectif_id: item.locationCollectifId,
    user_id: item.locationUserId,
  })
}

/**
 * "Edit, move or archive an archived item": nobody. An archived item has left the inventory
 * (US-0.5.5); its managers still see its page and history, but it no longer changes.
 */
export function canChangeItem(actor: Actor, item: ItemAccess & { archived_at: unknown }): boolean {
  return item.archived_at == null && canEditItem(actor, item)
}

/**
 * "Archive an abusive item" (US-0.8.2): admin or moderator, on any item still in the inventory.
 * The owner is e-mailed the reason.
 */
export function canModerateItem(
  actor: Actor,
  item: { archived_at: unknown },
  owner: AccountTarget | null,
): boolean {
  if (!isActiveStaff(actor) || item.archived_at != null) return false
  // A moderator never acts on an admin or another moderator, their items included.
  return owner === null || staffMayActOn(actor, owner)
}

/**
 * "Delete an item" (US-0.8.9): its personal owner, a responsible of its owning collectif, an admin
 * or a moderator; archived or not. Deletion is final, so a member of C asks instead (US-0.8.10).
 */
export function canDeleteItem(
  actor: Actor,
  item: { owner_collectif_id: string | null; owner_user_id: string | null },
  /** The person who owns it, as an account; null when a collectif does. */
  owner: AccountTarget | null,
): boolean {
  if (!isValidatedUser(actor)) return false
  if (deletesOwnItem(actor, item)) return true
  // The platform: never a moderator on the personal item of an admin or another moderator.
  return isActiveStaff(actor) && (owner === null || staffMayActOn(actor, owner))
}

/** True when the actor deletes as the item's owner or a responsible of its owning collectif. */
function deletesOwnItem(
  actor: CurrentUser,
  item: { owner_collectif_id: string | null; owner_user_id: string | null },
): boolean {
  if (item.owner_user_id === actor.id) return true
  return item.owner_collectif_id !== null && actor.managedCollectifIds.has(item.owner_collectif_id)
}

/**
 * True when the deletion is the platform's and not the owner's: the admin or moderator then gives
 * a reason, e-mailed to the owner (security review of V0.8).
 */
export function deletesAsPlatform(
  actor: Actor,
  item: { owner_collectif_id: string | null; owner_user_id: string | null },
): boolean {
  return isValidatedUser(actor) && isActiveStaff(actor) && !deletesOwnItem(actor, item)
}

/** "Ask to delete an item of C" (US-0.8.10): a member of C who may not delete it themselves. */
export function canRequestItemDeletion(
  actor: Actor,
  item: { owner_collectif_id: string | null; owner_user_id: string | null },
): boolean {
  if (!isValidatedUser(actor) || canDeleteItem(actor, item, null)) return false
  return item.owner_collectif_id !== null && actor.memberCollectifIds.has(item.owner_collectif_id)
}

/** "Accept or reject a request to delete an item of C" (US-0.8.10): a responsible of C. */
export function canDecideItemDeletion(actor: Actor, collectifId: string): boolean {
  return isValidatedUser(actor) && actor.managedCollectifIds.has(collectifId)
}

/** True when the actor belongs to one of these collectifs, as member or responsible. */
function sharesCollectif(actor: CurrentUser, collectifIds: readonly string[]): boolean {
  return collectifIds.some((id) => actor.memberCollectifIds.has(id))
}

/** An item as visibility needs it: its owner and storage, and the owning person's collectifs. */
export interface ItemVisibility extends ItemAccess {
  /** Collectifs the owning person belongs to; empty when a collectif owns the item. */
  ownerCollectifIds: readonly string[]
  /** Its own visibility, or its owner's default (US-1.3); « collectifs » when not loaded. */
  effectiveVisibility?: 'private' | 'collectifs' | 'public'
  /** Actors its owner's inventory is shared with, unless the item opts out (US-1.3.2). */
  sharedWith?: readonly string[]
}

/**
 * "See an item, its owner, the city of its location" (ADR 0021): admin or moderator; owned by C or by a person
 * of C, or stored in C's location; owner, or stored in own location. `itemScopeOf` mirrors it in SQL.
 */
export function canSeeItem(actor: Actor, item: ItemVisibility): boolean {
  if (!isValidatedUser(actor)) return false
  if (isActiveStaff(actor) || item.owner_user_id === actor.id) return true
  if (item.owner_collectif_id !== null && actor.memberCollectifIds.has(item.owner_collectif_id)) {
    return true
  }
  // A co-member's own item, unless its owner keeps it to themself (US-1.3.3).
  if (
    item.owner_user_id !== null &&
    item.effectiveVisibility !== 'private' &&
    sharesCollectif(actor, item.ownerCollectifIds)
  ) {
    return true
  }
  // Stored in a location I keep: my own, or one of a collectif I belong to.
  if (item.locationUserId !== null) return item.locationUserId === actor.id
  return item.locationCollectifId !== null && actor.memberCollectifIds.has(item.locationCollectifId)
}

/**
 * "See a shared item's card" (US-1.3.4, ADR 0043): someone who does not see the item through its
 * collectifs, but to whom its owner opened it: the whole platform, or a partner collectif of theirs.
 * The card leaves out the place, the pieces and the history; every other page stays `canSeeItem`'s.
 */
export function canSeeSharedItem(actor: Actor, item: ItemVisibility): boolean {
  if (!isValidatedUser(actor) || canSeeItem(actor, item)) return false
  if (item.effectiveVisibility === 'public') return true
  return (item.sharedWith ?? []).some(
    (grantee) => grantee === actor.id || actor.memberCollectifIds.has(grantee),
  )
}

/**
 * "Choose who sees C's equipment" (US-1.3.1, US-1.3.2): C's responsibles, or an admin. A moderator
 * does not open a collectif's inventory.
 */
export function canShareCollectifInventory(actor: Actor, collectifId: string): boolean {
  if (!isValidatedUser(actor)) return false
  return actor.managedCollectifIds.has(collectifId) || isActiveAdmin(actor)
}

/**
 * "Choose who sees one item" (US-1.3.3): for a collectif's item, whoever chooses for its inventory;
 * for a person's, that person.
 */
export function canSetItemVisibility(
  actor: Actor,
  item: { owner_collectif_id: string | null; owner_user_id: string | null; archived_at: unknown },
): boolean {
  if (!isValidatedUser(actor) || item.archived_at != null) return false
  if (item.owner_collectif_id !== null)
    return canShareCollectifInventory(actor, item.owner_collectif_id)
  return item.owner_user_id === actor.id
}

/** The listings' side of `canSeeItem`: every query that lists items filters with this scope. */
export function itemScopeOf(actor: CurrentUser): ItemScope {
  if (isActiveStaff(actor)) return { everything: true }
  return { everything: false, userId: actor.id, collectifIds: [...actor.memberCollectifIds] }
}

/** "See a person's page and phone": staff, the person, or someone sharing a collectif (ADR 0021). */
export function canSeePerson(
  actor: Actor,
  person: { id: string; collectifIds: readonly string[] },
): boolean {
  if (!isValidatedUser(actor)) return false
  return (
    isActiveStaff(actor) || actor.id === person.id || sharesCollectif(actor, person.collectifIds)
  )
}

/**
 * "See C's equipment, locations and responsibles": admin or moderator, or a person of C. Everybody else sees
 * the directory entry only: name, city and description (ADR 0021).
 */
export function canSeeCollectifInventory(actor: Actor, collectifId: string): boolean {
  if (!isValidatedUser(actor)) return false
  return isActiveStaff(actor) || actor.memberCollectifIds.has(collectifId)
}

/**
 * "See a location (name, city)": admin or moderator, its managers, the people of its collectif, or
 * whoever sees an item stored there, since the item page links to it (ADR 0021).
 */
export function canSeeLocation(
  actor: Actor,
  location: { collectif_id: string | null; user_id: string | null },
  seesAnItemThere: boolean,
): boolean {
  if (!isValidatedUser(actor)) return false
  if (isActiveStaff(actor) || canManageLocation(actor, location) || seesAnItemThere) return true
  return location.collectif_id !== null && actor.memberCollectifIds.has(location.collectif_id)
}

/**
 * "Report an item or its photo" (US-1.0.8): whoever sees the item. People without an account use
 * the public form, which names no item.
 */
export function canReportItem(actor: Actor, item: ItemVisibility): boolean {
  return canSeeItem(actor, item) || canSeeSharedItem(actor, item)
}

/** "See the shared catalogue of models" (US-1.2.2): every validated user; it names no one. */
export function canSeeCatalogue(actor: Actor): boolean {
  return isValidatedUser(actor)
}

/** "Validate, correct or merge a catalogue model" (US-1.2.3, US-1.2.4): admin or moderator. */
export function canCurateModels(actor: Actor): boolean {
  return isActiveStaff(actor)
}

/** "Edit the search's synonyms" (US-1.5.3): admin or moderator; they change what everyone finds. */
export function canEditSynonyms(actor: Actor): boolean {
  return isActiveStaff(actor)
}

/** "Review reports": admin or moderator (US-1.0.8). */
export function canReviewReports(actor: Actor): boolean {
  return isActiveStaff(actor)
}

/**
 * "Hide, show or remove a reported photo" (US-1.0.8): admin or moderator; a moderator never on the
 * personal item of an admin or another moderator, as for archiving an abusive item.
 */
export function canModeratePhoto(actor: Actor, owner: AccountTarget | null): boolean {
  return isActiveStaff(actor) && (owner === null || staffMayActOn(actor, owner))
}

/**
 * "Print an item's QR labels" (US-1.1.2): whoever may change the item, since a printed label keeps
 * its pieces from being deleted to lower a quantity (US-1.1.4).
 */
export function canPrintItemLabels(
  actor: Actor,
  item: ItemAccess & { archived_at: unknown },
): boolean {
  return canChangeItem(actor, item)
}

/** "Print the QR labels of a place's pieces" (US-1.1.2): whoever manages the place. */
export function canPrintLocationLabels(
  actor: Actor,
  location: { collectif_id: string | null; user_id: string | null },
): boolean {
  return canManageLocation(actor, location)
}
