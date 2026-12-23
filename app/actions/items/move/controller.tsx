import type { Database } from 'remix/data-table'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { findItemDetails, moveItem } from '../../../data/items.ts'
import { findLocationById } from '../../../data/locations.ts'
import { listStockGroups } from '../../../data/units.ts'
import { canChangeItem, canSeeItem, canStoreItemsIn } from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import { formValue } from '../../../validation.ts'
import { forbidden, notFound, requireUser } from '../../guards.tsx'

/** Names of the places where the item has pieces outside kits: the ones this moves. */
async function placesLeft(db: Database, itemId: string): Promise<Map<string, string>> {
  const groups = await listStockGroups(db, itemId)
  return new Map(
    groups.filter((group) => group.kitId === null).map((g) => [g.locationId, g.locationName]),
  )
}

/** Move all an item's pieces to another location the actor manages (US-0.5.4), from its list. */
export default createController(routes.items.move, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const item = await findItemDetails(context.db, context.params.itemId)
      if (item === null || item.archived_at || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)

      const show = routes.items.show.href({ itemId: item.id })
      return redirect(`${show}?action=tout-deplacer#exemplaire`, 303)
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const { db, formData, session } = context
      const item = await findItemDetails(db, context.params.itemId)
      if (item === null || item.archived_at || !canSeeItem(actor, item)) return notFound(context)
      // Two rules: may edit the item, and may put items in the target location.
      if (!canChangeItem(actor, item)) return forbidden(context)
      const target = await findLocationById(db, formValue(formData, 'locationId'))
      if (target === null || !canStoreItemsIn(actor, target)) return forbidden(context)
      const places = await placesLeft(db, item.id)
      if (places.size === 0 || (places.size === 1 && places.has(target.id))) {
        return redirect(routes.items.show.href({ itemId: item.id }), 303)
      }

      await db.transaction(async (tx) => {
        await moveItem(tx, item.id, target.id)
        await logAction(tx, {
          actorId: actor.id,
          action: 'item.moved',
          entity: 'item',
          entityId: item.id,
          payload: { fromLocationId: item.location_id, toLocationId: target.id },
        })
      })
      session.flash('notice', `Déplacé vers « ${target.name} ».`)
      return redirect(`${routes.items.show.href({ itemId: item.id })}#exemplaires`, 303)
    },
  },
})
