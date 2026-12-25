import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { findItemDetails } from '../../../data/items.ts'
import { listStockGroups } from '../../../data/units.ts'
import { canChangeItem, canSeeItem } from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import { formValue } from '../../../validation.ts'
import { forbidden, notFound, requireUser } from '../../guards.tsx'
import { renderItemPage } from '../render-item.tsx'
import {
  managesKitsOf,
  pieceActionOf,
  runAddPieces,
  runPieceAction,
  submittedValues,
} from './operations.ts'
import { piecePlacesOf } from './rows.ts'

/** Additions (US-1.6.8), moves, conditions, labels, kits and removals of an item's pieces. */
export default createController(routes.items.pieces, {
  actions: {
    // The former pieces page, for links already out there: its list is on the item page now.
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const item = await findItemDetails(context.db, context.params.itemId)
      if (item === null || !canSeeItem(actor, item)) return notFound(context)
      return redirect(`${routes.items.show.href({ itemId: item.id })}#exemplaires`, 303)
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const { db, formData, session } = context
      const item = await findItemDetails(db, context.params.itemId)
      if (item === null || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)

      const list = `${routes.items.show.href({ itemId: item.id })}#exemplaires`
      if (formValue(formData, 'intent') === 'ajouter') {
        if (item.archived_at) return notFound(context)
        const added = await runAddPieces(context, actor, item)
        if (added instanceof Response) return added
        if ('errors' in added) {
          const values = submittedValues(formData)
          return renderItemPage(context, actor, item, {
            action: 'ajouter',
            errors: added.errors,
            values,
          })
        }
        session.flash('notice', added.notice)
        return redirect(list, 303)
      }
      const key = formValue(formData, 'exemplaire')
      const row = piecePlacesOf(item.id, await listStockGroups(db, item.id))
        .flatMap((place) => place.rows)
        .find((one) => one.key === key)
      if (row === undefined) {
        session.flash('refusal', 'Ces exemplaires ont changé entre-temps : vérifiez la liste.')
        return redirect(list, 303)
      }
      const action = pieceActionOf(formValue(formData, 'intent'), row, managesKitsOf(actor, item))
      if (action === null) return forbidden(context)

      const outcome = await runPieceAction(context, actor, item, row, action)
      if (outcome instanceof Response) return outcome
      if ('errors' in outcome) {
        return renderItemPage(context, actor, item, {
          row: key,
          action,
          errors: outcome.errors,
          values: submittedValues(formData),
        })
      }
      session.flash('notice', outcome.notice)
      return redirect(list, 303)
    },
  },
})
