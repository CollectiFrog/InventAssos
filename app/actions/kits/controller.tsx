import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../data/audit-log.ts'
import { kitGoesOut } from '../../data/availability.ts'
import {
  addPiecesToKit,
  dissolveKit,
  findKit,
  type Kit,
  kitLabelTaken,
  kitLabelTakenMessage,
  listKitCandidates,
  listKitContents,
  listKitsOf,
  moveKit,
  renameKit,
  takePiecesFromKit,
} from '../../data/kits.ts'
import { findLocationById } from '../../data/locations.ts'
import type { CurrentUser } from '../../middleware/current-user.ts'
import type { AppContext } from '../../middleware/index.ts'
import { canManageKit, canSeeKit, canStoreItemsIn, isValidatedUser } from '../../permissions.ts'
import { routes } from '../../routes.ts'
import type { FieldErrors } from '../../ui/form.tsx'
import { formValue } from '../../validation.ts'
import { backHref } from '../back-link.ts'
import { forbidden, notFound, requireUser } from '../guards.tsx'
import { storableLocations } from '../items/choices.ts'
import { viewerOf } from '../viewer.ts'
import { parseKitLabel } from './kit-label.ts'
import { type KitAction, KitPage, KitsPage, kitActions } from './kits-pages.tsx'

/** A whole number of pieces, at least 1. */
function parseCount(value: string): number | null {
  return /^\d{1,4}$/.test(value.trim()) && Number(value) >= 1 ? Number(value) : null
}

/** The owner of a kit, as the location and item rules take it. */
export function ownerOfKit(kit: Kit): { collectifId: string } | { userId: string } {
  return kit.ownerCollectifId !== null
    ? { collectifId: kit.ownerCollectifId }
    : { userId: kit.ownerUserId ?? '' }
}

async function renderKit(
  context: AppContext,
  actor: CurrentUser,
  kit: Kit,
  open?: KitAction,
  errors?: FieldErrors,
) {
  const { db } = context
  const manage = canManageKit(actor, kit)
    ? {
        candidates: await listKitCandidates(db, kit),
        locations: await storableLocations(db, actor),
      }
    : null
  return context.render(
    <KitPage
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      kit={kit}
      contents={await listKitContents(db, kit.id)}
      manage={manage}
      open={open}
      back={backHref(context, routes.kits.index.href())}
      errors={errors}
    />,
    { status: errors ? 400 : 200 },
  )
}

/** Loads a kit the actor manages, or the answer to give instead. */
async function managedKit(
  context: AppContext,
  actor: CurrentUser,
  kitId: string,
): Promise<Kit | Response> {
  const kit = await findKit(context.db, kitId)
  if (kit === null || !canSeeKit(actor, kit)) return notFound(context)
  if (!canManageKit(actor, kit) || kit.retiredAt !== null) return forbidden(context)
  return kit
}

/** Kits (« lots », US-0.11.5): list, page, fill, empty, move, rename, dissolve. */
export default createController(routes.kits, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!isValidatedUser(actor)) return forbidden(context)
      const kits = await listKitsOf(context.db, [actor.id, ...actor.memberCollectifIds])
      return context.render(<KitsPage viewer={viewerOf(context)} kits={kits} />)
    },

    async show(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const kit = await findKit(context.db, context.params.kitId)
      if (kit === null || !canSeeKit(actor, kit)) return notFound(context)
      const wanted = context.url.searchParams.get('action')
      return renderKit(
        context,
        actor,
        kit,
        kitActions.find((action) => action === wanted),
      )
    },

    async add(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const kit = await managedKit(context, actor, context.params.kitId)
      if (kit instanceof Response) return kit
      const { db, formData, session } = context
      const itemId = formValue(formData, 'itemId')
      const candidate = (await listKitCandidates(db, kit)).find((c) => c.itemId === itemId)
      const count = parseCount(formValue(formData, 'count'))
      const errors: FieldErrors = {}
      if (candidate === undefined) errors.itemId = 'Choisissez un objet de ce propriétaire.'
      if (count === null) errors.count = 'Indiquez un nombre entier, au moins 1.'
      else if (candidate !== undefined && count > candidate.free) {
        errors.count = `Il n’en reste que ${candidate.free} en vrac hors lot.`
      }
      if (Object.keys(errors).length > 0 || count === null)
        return renderKit(context, actor, kit, 'ajouter', errors)
      const added = await db.transaction(async (tx) => {
        const n = await addPiecesToKit(tx, kit, itemId, count)
        await logAction(tx, {
          actorId: actor.id,
          action: 'kit.filled',
          entity: 'kit',
          entityId: kit.id,
          payload: { itemId, count: n },
        })
        return n
      })
      session.flash(
        'notice',
        `${added} exemplaire${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} au lot.`,
      )
      return redirect(routes.kits.show.href({ kitId: kit.id }), 303)
    },

    async take(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const kit = await managedKit(context, actor, context.params.kitId)
      if (kit instanceof Response) return kit
      const { db, formData, session } = context
      const itemId = formValue(formData, 'takeItemId')
      const content = (await listKitContents(db, kit.id)).find((c) => c.itemId === itemId)
      const count = parseCount(formValue(formData, 'takeCount'))
      const errors: FieldErrors = {}
      if (content === undefined) errors.takeItemId = 'Choisissez un objet du lot.'
      if (count === null) errors.takeCount = 'Indiquez un nombre entier, au moins 1.'
      else if (content !== undefined && count > content.quantity) {
        errors.takeCount = `Le lot n’en contient que ${content.quantity}.`
      }
      if (Object.keys(errors).length > 0 || count === null)
        return renderKit(context, actor, kit, 'sortir', errors)
      await db.transaction(async (tx) => {
        const n = await takePiecesFromKit(tx, kit, itemId, count)
        await logAction(tx, {
          actorId: actor.id,
          action: 'kit.emptied',
          entity: 'kit',
          entityId: kit.id,
          payload: { itemId, count: n },
        })
      })
      session.flash('notice', 'Exemplaires sortis du lot.')
      return redirect(routes.kits.show.href({ kitId: kit.id }), 303)
    },

    async move(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const kit = await managedKit(context, actor, context.params.kitId)
      if (kit instanceof Response) return kit
      const { db, formData, session } = context
      const target = await findLocationById(db, formValue(formData, 'locationId'))
      if (target === null || !canStoreItemsIn(actor, target)) return forbidden(context)
      if (target.id !== kit.locationId) {
        await db.transaction(async (tx) => {
          await moveKit(tx, kit.id, target.id)
          await logAction(tx, {
            actorId: actor.id,
            action: 'kit.moved',
            entity: 'kit',
            entityId: kit.id,
            payload: { fromLocationId: kit.locationId, toLocationId: target.id },
          })
        })
        session.flash('notice', `Lot déplacé vers « ${target.name} », avec tout son contenu.`)
      }
      return redirect(routes.kits.show.href({ kitId: kit.id }), 303)
    },

    async rename(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const kit = await managedKit(context, actor, context.params.kitId)
      if (kit instanceof Response) return kit
      const { db, formData, session } = context
      const label = parseKitLabel(formValue(formData, 'label'))
      if (label === null) {
        return renderKit(context, actor, kit, 'renommer', { label: 'Un nom de 1 à 60 caractères.' })
      }
      if (label === kit.label) return redirect(routes.kits.show.href({ kitId: kit.id }), 303)
      const sameName = label.toLowerCase() === kit.label.toLowerCase()
      if (!sameName && (await kitLabelTaken(db, ownerOfKit(kit), label))) {
        return renderKit(context, actor, kit, 'renommer', { label: kitLabelTakenMessage })
      }
      await db.transaction(async (tx) => {
        await renameKit(tx, kit.id, label)
        await logAction(tx, {
          actorId: actor.id,
          action: 'kit.renamed',
          entity: 'kit',
          entityId: kit.id,
        })
      })
      session.flash('notice', `Lot renommé « ${label} ».`)
      return redirect(routes.kits.show.href({ kitId: kit.id }), 303)
    },

    async dissolve(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const kit = await managedKit(context, actor, context.params.kitId)
      if (kit instanceof Response) return kit
      const { db, session } = context
      if (await kitGoesOut(db, kit.id)) {
        return renderKit(context, actor, kit, undefined, {
          _form: 'Ce lot est noté pris dans l’agenda : supprimez d’abord ses sorties à venir.',
        })
      }
      await db.transaction(async (tx) => {
        await dissolveKit(tx, kit.id)
        await logAction(tx, {
          actorId: actor.id,
          action: 'kit.dissolved',
          entity: 'kit',
          entityId: kit.id,
        })
      })
      session.flash('notice', `Lot « ${kit.label} » défait : ses exemplaires restent où ils sont.`)
      return redirect(routes.kits.index.href(), 303)
    },
  },
})
