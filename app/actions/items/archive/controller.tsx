import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { archiveItem, listOwnerContactEmails } from '../../../data/items.ts'
import { decideItemReports } from '../../../data/reports.ts'
import { archiveReasons } from '../../../data/tables.ts'
import { sendSafely } from '../../../mail/mailer.ts'
import { itemModeratedMail } from '../../../mail/messages.ts'
import { routes } from '../../../routes.ts'
import type { FieldErrors } from '../../../ui/form.tsx'
import { formValue } from '../../../validation.ts'
import { forbidden } from '../../guards.tsx'
import { tellReporters } from '../../report/notify.ts'
import { loadWithdrawal, maxMessage, renderWithdrawal } from '../withdraw/withdraw.tsx'

/**
 * Archive a sold, lost or broken item: same permission as editing it. Admins and moderators may
 * also archive an abusive item, whose owner is e-mailed their message (US-0.8.2).
 */
export default createController(routes.items.archive, {
  actions: {
    index(context) {
      return redirect(routes.items.withdraw.href({ itemId: context.params.itemId }), 301)
    },

    async action(context) {
      const loaded = await loadWithdrawal(context, context.params.itemId)
      if (loaded instanceof Response) return loaded
      const { actor, item, reasons } = loaded
      if (reasons.length === 0) return forbidden(context)
      const { db, formData, mailer, session, settings } = context

      const chosen = formValue(formData, 'reason')
      // A real reason this person may not give is a refusal, not a form error.
      if (archiveReasons.some((value) => value === chosen) && !reasons.some((r) => r === chosen)) {
        return forbidden(context)
      }
      const reason = reasons.find((value) => value === chosen)
      const message = formValue(formData, 'message').trim()
      const errors: FieldErrors = {}
      if (reason === undefined) errors.reason = 'Choisissez une raison.'
      if (reason === 'moderated' && message === '') {
        errors.message = 'Expliquez au propriétaire pourquoi le matériel est retiré.'
      }
      if (message.length > maxMessage) errors.message = `${maxMessage} caractères au plus.`
      if (reason === undefined || Object.keys(errors).length > 0) {
        return renderWithdrawal(context, loaded, { values: { reason: chosen, message }, errors })
      }

      const decided = await db.transaction(async (tx) => {
        await archiveItem(tx, item.id, reason)
        // The message is free text: it is e-mailed, never stored nor logged (ADR 0010).
        await logAction(tx, {
          actorId: actor.id,
          action: 'item.archived',
          entity: 'item',
          entityId: item.id,
          payload: { reason },
        })
        // A moderated item answers every open report on it (US-1.0.8).
        if (reason !== 'moderated') return []
        const ids = await decideItemReports(tx, item.id, 'removed', actor.id)
        for (const id of ids) {
          await logAction(tx, {
            actorId: actor.id,
            action: 'report.decided',
            entity: 'report',
            entityId: id,
            payload: { decision: 'removed' },
          })
        }
        return ids
      })
      if (reason === 'moderated') {
        await tellReporters(context, decided, { removed: true })
        // One e-mail per responsible: co-responsibles never see each other's address.
        for (const to of await listOwnerContactEmails(db, item)) {
          await sendSafely(
            mailer,
            itemModeratedMail({
              to,
              itemName: item.name,
              itemUrl: settings.appUrl + routes.items.show.href({ itemId: item.id }),
              message,
            }),
          )
        }
      }
      session.flash('notice', `« ${item.name} » archivé.`)
      return redirect(routes.items.show.href({ itemId: item.id }), 303)
    },
  },
})
