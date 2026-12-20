import { createController } from 'remix/router'

import { findItemDetails } from '../../data/items.ts'
import { findPieceByCode } from '../../data/piece-codes.ts'
import {
  canChangeItem,
  canEditItem,
  canSeeItem,
  isActiveStaff,
  isValidatedUser,
} from '../../permissions.ts'
import { normalizePieceCode } from '../../qr/qr.ts'
import { routes } from '../../routes.ts'
import { forbidden, notFound, requireUser } from '../guards.tsx'
import { traceStaffView } from '../staff-trace.ts'
import { viewerOf } from '../viewer.ts'
import { PiecePage } from './piece-page.tsx'

/**
 * A scanned QR label (US-1.1.3): the piece, for whoever sees its item; a visitor signs in first and
 * comes back. Same 404 as the item page otherwise, so a code tells nothing about what it names.
 */
export default createController(routes.pieces, {
  actions: {
    async show(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!isValidatedUser(actor)) return forbidden(context)
      const code = normalizePieceCode(context.params.code)
      const piece = code === null ? null : await findPieceByCode(context.db, code)
      if (piece === null) return notFound(context)
      const item = await findItemDetails(context.db, piece.itemId)
      if (item === null || !canSeeItem(actor, item)) return notFound(context)
      if (item.archived_at && !canEditItem(actor, item) && !isActiveStaff(actor)) {
        return notFound(context)
      }
      await traceStaffView(context, actor, 'item', item.id, (user) => canSeeItem(user, item))
      return context.render(
        <PiecePage
          viewer={viewerOf(context)}
          piece={piece}
          item={{ id: item.id, name: item.name, ref: item.ref }}
          piecesHref={
            canChangeItem(actor, item)
              ? routes.items.pieces.index.href({ itemId: item.id })
              : undefined
          }
        />,
      )
    },
  },
})
