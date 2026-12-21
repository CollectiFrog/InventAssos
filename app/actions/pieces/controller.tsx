import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { findItemDetails, type ItemDetails } from '../../data/items.ts'
import { findPieceByCode, type ScannedPiece } from '../../data/piece-codes.ts'
import type { CurrentUser } from '../../middleware/current-user.ts'
import type { AppContext } from '../../middleware/index.ts'
import {
  canChangeItem,
  canEditItem,
  canSeeItem,
  isActiveStaff,
  isValidatedUser,
} from '../../permissions.ts'
import { normalizePieceCode } from '../../qr/qr.ts'
import { routes } from '../../routes.ts'
import { formValue } from '../../validation.ts'
import { forbidden, notFound, requireUser } from '../guards.tsx'
import { storableLocations } from '../items/choices.ts'
import {
  managesKitsOf,
  pieceActionOf,
  runPieceAction,
  submittedValues,
} from '../items/pieces/operations.ts'
import type { PieceFormState } from '../items/pieces/piece-form.tsx'
import { type PieceAction, rowOfScanned, scanActionsOf } from '../items/pieces/rows.ts'
import { traceStaffView } from '../staff-trace.ts'
import { viewerOf } from '../viewer.ts'
import { PiecePage } from './piece-page.tsx'

/** The scanned piece and its item, for whoever sees the item; the answer to give otherwise. */
async function scanned(
  context: AppContext,
  code: string,
): Promise<{ actor: CurrentUser; piece: ScannedPiece; item: ItemDetails } | Response> {
  const actor = requireUser(context)
  if (actor instanceof Response) return actor
  if (!isValidatedUser(actor)) return forbidden(context)
  const normalized = normalizePieceCode(code)
  const piece = normalized === null ? null : await findPieceByCode(context.db, normalized)
  if (piece === null) return notFound(context)
  const item = await findItemDetails(context.db, piece.itemId)
  if (item === null || !canSeeItem(actor, item)) return notFound(context)
  if (item.archived_at && !canEditItem(actor, item) && !isActiveStaff(actor)) {
    return notFound(context)
  }
  return { actor, piece, item }
}

async function render(
  context: AppContext,
  { actor, piece, item }: { actor: CurrentUser; piece: ScannedPiece; item: ItemDetails },
  submitted?: PieceFormState & { action: PieceAction },
) {
  const { db, session, url } = context
  const manages = canChangeItem(actor, item) && piece.retiredAt === null
  const managesKits = manages && managesKitsOf(actor, item)
  const row = rowOfScanned(piece)
  const actions = manages ? scanActionsOf(row, managesKits) : []
  const asked = submitted?.action ?? url.searchParams.get('action')
  const action = actions.find((one) => one === asked)
  const notice = session.get('notice')
  return context.render(
    <PiecePage
      viewer={viewerOf(context)}
      piece={piece}
      item={{ id: item.id, name: item.name, ref: item.ref }}
      row={row}
      actions={actions}
      open={
        action
          ? {
              ...submitted,
              action,
              choices: {
                csrfToken: getCsrfToken(context),
                locations: await storableLocations(db, actor),
                kits: null,
              },
            }
          : undefined
      }
      notice={typeof notice === 'string' ? notice : undefined}
    />,
    { status: submitted ? 400 : 200 },
  )
}

/**
 * A scanned QR label (US-1.1.3): the piece, for whoever sees its item; a visitor signs in first and
 * comes back. Same 404 as the item page otherwise, so a code tells nothing about what it names.
 * Whoever may change the item says on the spot where the piece is now, or in which state.
 */
export default createController(routes.pieces, {
  actions: {
    async show(context) {
      const found = await scanned(context, context.params.code)
      if (found instanceof Response) return found
      const { actor, item } = found
      await traceStaffView(context, actor, 'item', item.id, (user) => canSeeItem(user, item))
      return render(context, found)
    },

    async act(context) {
      const found = await scanned(context, context.params.code)
      if (found instanceof Response) return found
      const { actor, piece, item } = found
      if (!canChangeItem(actor, item) || piece.retiredAt !== null) return forbidden(context)
      const row = rowOfScanned(piece)
      const intent = formValue(context.formData, 'intent')
      const action = pieceActionOf(intent, row, managesKitsOf(actor, item))
      if (action === null || !scanActionsOf(row, true).includes(action)) return forbidden(context)

      const outcome = await runPieceAction(context, actor, item, row, action)
      if (outcome instanceof Response) return outcome
      if ('errors' in outcome) {
        const values = submittedValues(context.formData)
        return render(context, found, { action, errors: outcome.errors, values })
      }
      context.session.flash('notice', outcome.notice)
      return redirect(routes.pieces.show.href({ code: piece.code }), 303)
    },
  },
})
