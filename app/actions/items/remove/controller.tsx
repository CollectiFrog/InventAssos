import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { deleteItem, listOwnerContactEmails } from '../../../data/items.ts'
import { sendSafely } from '../../../mail/mailer.ts'
import { itemDeletedByPlatformMail } from '../../../mail/messages.ts'
import { routes } from '../../../routes.ts'
import { formValue } from '../../../validation.ts'
import { forbidden } from '../../guards.tsx'
import { loadWithdrawal, maxMessage, renderWithdrawal } from '../withdraw/withdraw.tsx'

/**
 * Delete an item entered by mistake (US-0.8.9): its personal owner, a responsible of its owning
 * collectif, an admin or a moderator. When the platform deletes, it gives a reason, e-mailed to
 * the owner and stored nowhere. The audit log keeps its entries, IDs only (ADR 0010).
 */
export default createController(routes.items.remove, {
  actions: {
    index(context) {
      return redirect(routes.items.withdraw.href({ itemId: context.params.itemId }), 301)
    },

    async action(context) {
      const loaded = await loadWithdrawal(context, context.params.itemId)
      if (loaded instanceof Response) return loaded
      const { actor, item, deletes, asPlatform } = loaded
      if (!deletes) return forbidden(context)
      const { db, mailer, session } = context

      const message = asPlatform ? formValue(context.formData, 'message').trim() : ''
      const error =
        asPlatform && message === ''
          ? 'Expliquez au propriétaire pourquoi le matériel est supprimé.'
          : message.length > maxMessage
            ? `${maxMessage} caractères au plus.`
            : undefined
      if (error) {
        return renderWithdrawal(context, loaded, {
          values: { message },
          errors: { message: error },
          deleting: true,
        })
      }

      // Read before the item goes: afterwards nothing says whom it belonged to.
      const recipients = asPlatform ? await listOwnerContactEmails(db, item) : []
      await db.transaction(async (tx) => {
        await deleteItem(tx, item.id)
        // The message is free text: it is e-mailed, never stored nor logged (ADR 0010).
        await logAction(tx, {
          actorId: actor.id,
          action: 'item.deleted',
          entity: 'item',
          entityId: item.id,
          payload: { byPlatform: asPlatform },
        })
      })
      // One e-mail per responsible: co-responsibles never see each other's address.
      for (const to of recipients) {
        await sendSafely(mailer, itemDeletedByPlatformMail({ to, itemName: item.name, message }))
      }
      session.flash('notice', `« ${item.name} » supprimé.`)
      // Staff land where they can still see something; an owner on their own lists.
      const next = item.ownerSlug
        ? routes.collectifs.show.href({ slug: item.ownerSlug })
        : asPlatform
          ? routes.inventory.index.href()
          : routes.items.index.href()
      return redirect(next, 303)
    },
  },
})
