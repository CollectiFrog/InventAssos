import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { findItemDetails, listOwnerContactEmails } from '../../../data/items.ts'
import { removeItemPhoto, setPhotoHidden } from '../../../data/photos.ts'
import {
  decideItemReports,
  decideReport,
  findOpenReport,
  listOpenReports,
  type OpenReport,
  reportLimits,
} from '../../../data/reports.ts'
import { sendSafely } from '../../../mail/mailer.ts'
import { photoRemovedMail } from '../../../mail/messages.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canModeratePhoto, canReviewReports } from '../../../permissions.ts'
import { signedPhotoUrl } from '../../../photos/store.ts'
import { routes } from '../../../routes.ts'
import { formValue } from '../../../validation.ts'
import { itemOwnerAccount } from '../../account-target.ts'
import { forbidden, notFound, requireUser } from '../../guards.tsx'
import { tellReporters } from '../../reports/notify.ts'
import { viewerOf } from '../../viewer.ts'
import { ReportsPage } from './reports-page.tsx'

const queueUrl = () => routes.admin.reports.index.href()

/** Back to the queue, with what was done. */
function done(context: AppContext, notice: string): Response {
  context.session.flash('notice', notice)
  return redirect(queueUrl(), 303)
}

/** Whether the actor may hide or remove the photo of the report's item. */
async function mayTouchPhoto(context: AppContext, report: OpenReport): Promise<boolean> {
  if (!report.item || !report.photo) return false
  const item = await findItemDetails(context.db, report.item.id)
  if (item === null) return false
  const owner = await itemOwnerAccount(context.db, item, context.settings.adminEmails)
  return canModeratePhoto(context.currentUser, owner)
}

/** Logs each decided report, IDs and the decision only. */
async function logDecisions(
  context: AppContext,
  actorId: string,
  ids: readonly string[],
  decision: 'removed' | 'kept',
) {
  for (const id of ids) {
    await logAction(context.db, {
      actorId,
      action: 'report.decided',
      entity: 'report',
      entityId: id,
      payload: { decision },
    })
  }
}

/** Administration › Signalements (US-1.0.8): admins and moderators decide each report. */
export default createController(routes.admin.reports, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canReviewReports(actor)) return forbidden(context)
      const store = context.photos
      const reports = (await listOpenReports(context.db)).map((report) => ({
        ...report,
        photoUrl:
          store && report.photo
            ? signedPhotoUrl(store.urlSecret, report.photo.storageKey, 'small')
            : null,
      }))
      const notice = context.session.get('notice')
      return context.render(
        <ReportsPage
          viewer={viewerOf(context)}
          csrfToken={getCsrfToken(context)}
          reports={reports}
          now={new Date()}
          notice={typeof notice === 'string' ? notice : undefined}
        />,
      )
    },

    async decide(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canReviewReports(actor)) return forbidden(context)
      const { db, formData, mailer, settings } = context
      const report = await findOpenReport(db, context.params.reportId)
      if (report === null) return notFound(context)
      const intent = formValue(formData, 'intent')
      const itemId = report.item?.id ?? null

      if (intent === 'hide' || intent === 'show') {
        if (
          report.target !== 'photo' ||
          itemId === null ||
          !(await mayTouchPhoto(context, report))
        ) {
          return forbidden(context)
        }
        const hidden = intent === 'hide'
        await db.transaction(async (tx) => {
          await setPhotoHidden(tx, itemId, hidden)
          await logAction(tx, {
            actorId: actor.id,
            action: hidden ? 'photo.hidden' : 'photo.shown',
            entity: 'item',
            entityId: itemId,
          })
        })
        return done(context, hidden ? 'La photo est masquée.' : 'La photo est de nouveau visible.')
      }

      if (intent === 'remove-photo') {
        if (
          report.target !== 'photo' ||
          itemId === null ||
          !(await mayTouchPhoto(context, report))
        ) {
          return forbidden(context)
        }
        const message = formValue(formData, 'message').trim()
        if (message === '' || message.length > reportLimits.note) {
          return done(
            context,
            'Donnez au propriétaire le motif du retrait (1 000 caractères au plus).',
          )
        }
        const item = await findItemDetails(db, itemId)
        if (item === null) return notFound(context)
        const decided = await db.transaction(async (tx) => {
          await removeItemPhoto(tx, itemId)
          // The message is free text: e-mailed, never stored nor logged (ADR 0010).
          await logAction(tx, {
            actorId: actor.id,
            action: 'photo.removed',
            entity: 'item',
            entityId: itemId,
            payload: { moderated: true },
          })
          const ids = await decideItemReports(tx, itemId, 'removed', actor.id, 'photo')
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
        const itemUrl = settings.appUrl + routes.items.show.href({ itemId })
        // One e-mail per responsible: co-responsibles never see each other's address.
        for (const to of await listOwnerContactEmails(db, item)) {
          await sendSafely(mailer, photoRemovedMail({ to, itemName: item.name, itemUrl, message }))
        }
        await tellReporters(context, decided, { removed: true })
        return done(context, 'La photo est retirée ; le propriétaire est prévenu.')
      }

      if (intent === 'keep' || intent === 'done') {
        const decision = intent === 'done' ? 'removed' : 'kept'
        // Keeping a content refuses the request: the reporter is told why (GDPR art. 12.4).
        const reason = formValue(formData, 'reason').trim()
        if (decision === 'kept' && (reason === '' || reason.length > reportLimits.note)) {
          return done(
            context,
            'Donnez à la personne qui a signalé le motif de la décision (1 000 caractères au plus).',
          )
        }
        // Keeping a photo answers every report on it, and shows it again if it was hidden.
        const photoKept = decision === 'kept' && report.target === 'photo' && itemId !== null
        if (photoKept && report.photo?.hidden && !(await mayTouchPhoto(context, report))) {
          return forbidden(context)
        }
        const ids = photoKept
          ? await db.transaction(async (tx) => {
              if (report.photo?.hidden) await setPhotoHidden(tx, itemId, false)
              return decideItemReports(tx, itemId, 'kept', actor.id, 'photo')
            })
          : (await decideReport(db, report.id, decision, actor.id))
            ? [report.id]
            : []
        await logDecisions(context, actor.id, ids, decision)
        // The reason is free text: e-mailed, never stored nor logged (ADR 0010).
        await tellReporters(
          context,
          ids,
          decision === 'removed' ? { removed: true } : { removed: false, reason },
        )
        return done(
          context,
          decision === 'kept' ? 'Signalement classé : le contenu reste.' : 'Signalement traité.',
        )
      }
      return forbidden(context)
    },
  },
})
