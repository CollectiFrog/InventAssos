import type { Handle } from 'remix/component'
import type { Database } from 'remix/data-table'
import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { findItemDetails, type ItemDetails, moveItem } from '../../../data/items.ts'
import { findLocationById } from '../../../data/locations.ts'
import { listStockGroups } from '../../../data/units.ts'
import { canChangeItem, canSeeItem, canStoreItemsIn } from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import { CsrfField, SelectField, type SelectOption } from '../../../ui/form.tsx'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { formValue } from '../../../validation.ts'
import { forbidden, notFound, requireUser } from '../../guards.tsx'
import { viewerOf } from '../../viewer.ts'
import { storableLocations } from '../choices.ts'

/** Names of the places where the item has pieces outside kits: the ones this page moves. */
async function placesLeft(db: Database, itemId: string): Promise<Map<string, string>> {
  const groups = await listStockGroups(db, itemId)
  return new Map(
    groups.filter((group) => group.kitId === null).map((g) => [g.locationId, g.locationName]),
  )
}

/** Choose the new location of all an item's pieces (US-0.5.4). */
function MoveItemPage(
  handle: Handle<{
    viewer: Viewer
    csrfToken: string
    item: ItemDetails
    /** Where its pieces are now, by name. */
    places: string[]
    locations: SelectOption[]
  }>,
) {
  return () => {
    const { viewer, csrfToken, item, places, locations } = handle.props
    const cancel = (
      <a class="button secondary" href={routes.items.show.href({ itemId: item.id })}>
        Annuler
      </a>
    )
    return (
      <Layout title={`Déplacer ${item.name}`} viewer={viewer}>
        <h1>Déplacer « {item.name} »</h1>
        <p>
          Actuellement rangé à <strong>{places.join(', ')}</strong>. Tous les exemplaires iront au
          même endroit, sauf ceux d’un lot : ils se déplacent avec lui.
        </p>
        {locations.length === 0 ? (
          <>
            <p>Vous ne gérez aucun autre lieu où le ranger.</p>
            {cancel}
          </>
        ) : (
          <form
            method="post"
            action={routes.items.move.action.href({ itemId: item.id })}
            class="stack"
          >
            <CsrfField token={csrfToken} />
            <SelectField name="locationId" label="Nouveau lieu" options={locations} required />
            <div class="actions">
              <button type="submit">Déplacer</button>
              {cancel}
            </div>
          </form>
        )}
      </Layout>
    )
  }
}

/** Move an item to another location the actor manages (US-0.5.4). */
export default createController(routes.items.move, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const item = await findItemDetails(context.db, context.params.itemId)
      if (item === null || item.archived_at || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)

      // A place that already holds some of the pieces stays a choice, to bring the others there.
      const places = await placesLeft(context.db, item.id)
      const locations = (await storableLocations(context.db, actor)).filter(
        (option) => places.size > 1 || !places.has(option.value),
      )
      return context.render(
        <MoveItemPage
          viewer={viewerOf(context)}
          csrfToken={getCsrfToken(context)}
          item={item}
          places={[...places.values()]}
          locations={locations}
        />,
      )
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
      return redirect(routes.items.show.href({ itemId: item.id }), 303)
    },
  },
})
