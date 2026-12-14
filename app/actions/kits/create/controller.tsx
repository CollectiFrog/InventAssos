import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { createKit, kitLabelTaken, kitLabelTakenMessage } from '../../../data/kits.ts'
import { findLocationById } from '../../../data/locations.ts'
import type { CurrentUser } from '../../../middleware/current-user.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canStoreItemsIn, isValidatedUser } from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import type { FieldErrors } from '../../../ui/form.tsx'
import { formValue } from '../../../validation.ts'
import { forbidden, requireUser } from '../../guards.tsx'
import { ownerOptions, parseItemOwner, storableLocations } from '../../items/choices.ts'
import { viewerOf } from '../../viewer.ts'
import { parseKitLabel } from '../controller.tsx'
import { NewKitPage } from '../kits-pages.tsx'

async function renderForm(
  context: AppContext,
  actor: CurrentUser,
  values: Record<string, string> = {},
  errors?: FieldErrors,
) {
  const owners = (await ownerOptions(context.db, actor)).filter((o) => o.value !== 'person')
  return context.render(
    <NewKitPage
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      owners={owners}
      locations={await storableLocations(context.db, actor)}
      values={values}
      errors={errors}
    />,
    { status: errors ? 400 : 200 },
  )
}

/** Create a kit (« lot », US-0.11.5) for oneself or a collectif one belongs to. */
export default createController(routes.kits.create, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!isValidatedUser(actor)) return forbidden(context)
      return renderForm(context, actor)
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!isValidatedUser(actor)) return forbidden(context)
      const { db, formData, session } = context
      // Deny by default: an owner the actor may not choose is refused, not ignored.
      const owner = parseItemOwner(formValue(formData, 'owner'), actor)
      if (owner === null) return forbidden(context)
      const location = await findLocationById(db, formValue(formData, 'locationId'))
      if (location === null || !canStoreItemsIn(actor, location)) return forbidden(context)

      const label = parseKitLabel(formValue(formData, 'label'))
      const errors: FieldErrors = {}
      if (label === null) errors.label = 'Un nom de 1 à 60 caractères.'
      else if (await kitLabelTaken(db, owner, label)) errors.label = kitLabelTakenMessage
      if (label === null || Object.keys(errors).length > 0) {
        const values = {
          owner: formValue(formData, 'owner'),
          label: formValue(formData, 'label'),
          locationId: formValue(formData, 'locationId'),
        }
        return renderForm(context, actor, values, errors)
      }

      const kitId = await db.transaction(async (tx) => {
        const id = await createKit(tx, { owner, label, locationId: location.id })
        await logAction(tx, {
          actorId: actor.id,
          action: 'kit.created',
          entity: 'kit',
          entityId: id,
          payload: { locationId: location.id },
        })
        return id
      })
      session.flash('notice', `Lot « ${label} » créé.`)
      return redirect(routes.kits.show.href({ kitId }), 303)
    },
  },
})
