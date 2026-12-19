import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { findItemDetails } from '../../../data/items.ts'
import { findItemPhoto } from '../../../data/photos.ts'
import { createReport, type ReportTarget } from '../../../data/reports.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canReportItem, isValidatedUser } from '../../../permissions.ts'
import { hitReport } from '../../../rate-limits.ts'
import { routes } from '../../../routes.ts'
import { formValue, parseForm } from '../../../validation.ts'
import { forbidden, notFound, requireUser, tooManyRequests } from '../../guards.tsx'
import { notifyStaffOfReport } from '../../reports/notify.ts'
import { ItemReportPage } from '../../reports/report-pages.tsx'
import { memberReportSchema } from '../../reports/schema.ts'
import { viewerOf } from '../../viewer.ts'

/** The item the actor may report, with what they may report on it, or the answer to send instead. */
async function load(context: AppContext, itemId: string) {
  const actor = requireUser(context)
  if (actor instanceof Response) return actor
  if (!isValidatedUser(actor)) return forbidden(context)
  const item = await findItemDetails(context.db, itemId)
  // 404 rather than 403: an item's existence does not leak (ADR 0021).
  if (item === null || !canReportItem(actor, item)) return notFound(context)
  // A hidden photo is already under review, and the person does not see it any more.
  const photo = context.photos ? await findItemPhoto(context.db, item.id) : null
  const targets: ReportTarget[] = photo && !photo.hidden ? ['photo', 'item'] : ['item']
  return { actor, item, targets }
}

/** Report an item or its photo (US-1.0.8): whoever sees it; the moderators are told. */
export default createController(routes.items.report, {
  actions: {
    async index(context) {
      const loaded = await load(context, context.params.itemId)
      if (loaded instanceof Response) return loaded
      const wanted = context.url.searchParams.get('cible') === 'photo' ? 'photo' : 'item'
      return context.render(
        <ItemReportPage
          viewer={viewerOf(context)}
          csrfToken={getCsrfToken(context)}
          item={loaded.item}
          targets={loaded.targets}
          values={{ target: loaded.targets.includes(wanted) ? wanted : 'item' }}
          errors={{}}
        />,
      )
    },

    async action(context) {
      const loaded = await load(context, context.params.itemId)
      if (loaded instanceof Response) return loaded
      const { actor, item, targets } = loaded
      const { db, formData, settings, session } = context
      const chosen = formValue(formData, 'target')
      const target = targets.find((one) => one === chosen)
      const parsed = parseForm(memberReportSchema, formData)
      if (target === undefined || !parsed.ok) {
        return context.render(
          <ItemReportPage
            viewer={viewerOf(context)}
            csrfToken={getCsrfToken(context)}
            item={item}
            targets={targets}
            values={{
              target: chosen,
              reason: formValue(formData, 'reason'),
              note: formValue(formData, 'note'),
            }}
            errors={{
              ...(parsed.ok ? {} : parsed.errors),
              ...(target ? {} : { target: 'Choisissez ce que vous signalez.' }),
            }}
          />,
          { status: 400 },
        )
      }
      const limit = await hitReport(db, settings, `user:${actor.id}`)
      if (!limit.allowed) return tooManyRequests(context, limit.retryAfterSeconds)

      const { reason, note } = parsed.value
      await db.transaction(async (tx) => {
        const id = await createReport(tx, {
          itemId: item.id,
          target,
          reason,
          note,
          reportedBy: actor.id,
        })
        await logAction(tx, {
          actorId: actor.id,
          action: 'report.created',
          entity: 'report',
          entityId: id,
          payload: { target, reason, itemId: item.id },
        })
      })
      notifyStaffOfReport(context)
      session.flash('notice', 'Merci : votre signalement est envoyé aux modérateurs.')
      return redirect(routes.items.show.href({ itemId: item.id }), 303)
    },
  },
})
