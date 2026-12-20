import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import {
  countOwnItems,
  DeletionBlocked,
  deleteAccount,
  findDeletionObstacles,
  listGiftableItems,
} from '../../../data/account-deletion.ts'
import { type AuditEntry, logActions } from '../../../data/audit-log.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canEditOwnProfile } from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import { formValue } from '../../../validation.ts'
import { forbidden, requireUser } from '../../guards.tsx'
import { viewerOf } from '../../viewer.ts'
import { DeleteAccountPage } from './deletion-page.tsx'

async function render(
  context: AppContext,
  userId: string,
  extra: { error?: string; status?: number } = {},
) {
  const { db } = context
  return context.render(
    <DeleteAccountPage
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      obstacles={await findDeletionObstacles(db, userId)}
      giftable={await listGiftableItems(db, userId)}
      ownItems={await countOwnItems(db, userId)}
      error={extra.error}
    />,
    { status: extra.status ?? 200 },
  )
}

/** Delete one's own account (US-1.0.5, GDPR art. 17); always the signed-in person's own. */
export default createController(routes.account.deletion, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canEditOwnProfile(actor)) return forbidden(context)
      return render(context, actor.id)
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canEditOwnProfile(actor)) return forbidden(context)
      const { db, formData, session } = context
      if (formValue(formData, 'confirmer') !== 'oui') {
        return render(context, actor.id, {
          error: 'Cochez la case pour confirmer la suppression.',
          status: 400,
        })
      }
      const gifts = formData.getAll('donner').map(String)
      try {
        await db.transaction(async (tx) => {
          const done = await deleteAccount(tx, actor.id, gifts)
          const entries: AuditEntry[] = done.given.map((gift) => ({
            actorId: actor.id,
            action: 'item.given',
            entity: 'item',
            entityId: gift.itemId,
            payload: { collectifId: gift.collectifId },
          }))
          entries.push({
            actorId: actor.id,
            action: 'account.deleted',
            entity: 'user',
            entityId: actor.id,
            payload: { given: done.given.length, deleted: done.deleted },
          })
          await logActions(tx, entries)
        })
      } catch (error) {
        if (!(error instanceof DeletionBlocked)) throw error
        return render(context, actor.id, { status: 409 })
      }
      session.destroy()
      return redirect(routes.account.deleted.href(), 303)
    },
  },
})
