import { createController } from 'remix/router'

import { findItemDetails } from '../../data/items.ts'
import { findLocationWithOwner } from '../../data/locations.ts'
import {
  type LabelScope,
  listPieceLabels,
  markLabelsPrinted,
  maxLabels,
} from '../../data/piece-codes.ts'
import type { AppContext } from '../../middleware/index.ts'
import {
  canPrintItemLabels,
  canPrintLocationLabels,
  canSeeItem,
  canSeeLocation,
  isValidatedUser,
} from '../../permissions.ts'
import { routes } from '../../routes.ts'
import { forbidden, notFound, requireUser } from '../guards.tsx'
import { viewerOf } from '../viewer.ts'
import { LabelsPage } from './labels-page.tsx'

/** The sheet for one scope; showing it counts as printing it (US-1.1.4). */
async function renderSheet(
  context: AppContext,
  scope: LabelScope,
  title: string,
  back: string,
  sheetHref: string,
) {
  const onlyNew = context.url.searchParams.get('nouveaux') === '1'
  const labels = await listPieceLabels(context.db, scope, onlyNew)
  await markLabelsPrinted(
    context.db,
    labels.slice(0, maxLabels).map((label) => label.id),
  )
  const appUrl = context.settings.appUrl
  return context.render(
    <LabelsPage
      viewer={viewerOf(context)}
      title={title}
      back={back}
      labels={labels}
      urlOf={(code) => appUrl + routes.pieces.show.href({ code })}
      onlyNew={onlyNew}
      allHref={sheetHref}
      newHref={`${sheetHref}?nouveaux=1`}
    />,
  )
}

/** QR label sheets (US-1.1.2): an item's pieces for whoever may change it, a place's for its managers. */
export default createController(routes.labels, {
  actions: {
    async item(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!isValidatedUser(actor)) return forbidden(context)
      const item = await findItemDetails(context.db, context.params.itemId)
      if (item === null || !canSeeItem(actor, item)) return notFound(context)
      if (!canPrintItemLabels(actor, item)) return forbidden(context)
      return renderSheet(
        context,
        { itemId: item.id },
        item.name,
        `${routes.items.show.href({ itemId: item.id })}#exemplaires`,
        routes.labels.item.href({ itemId: item.id }),
      )
    },

    async location(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!isValidatedUser(actor)) return forbidden(context)
      const location = await findLocationWithOwner(context.db, context.params.locationId)
      if (location === null || !canSeeLocation(actor, location, false)) return notFound(context)
      if (!canPrintLocationLabels(actor, location)) return forbidden(context)
      return renderSheet(
        context,
        { locationId: location.id },
        location.name,
        routes.locations.show.href({ locationId: location.id }),
        routes.labels.location.href({ locationId: location.id }),
      )
    },
  },
})
