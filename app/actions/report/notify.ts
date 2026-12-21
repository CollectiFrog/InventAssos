// E-mails around a report (US-1.0.8): the staff hear of a new one, the reporter of the decision.
import { reporterAddress } from '../../data/reports.ts'
import { sendSafely } from '../../mail/mailer.ts'
import { newReportMail, reportDecidedMail } from '../../mail/messages.ts'
import type { AppContext } from '../../middleware/index.ts'
import { notifyAdmins } from '../../rate-limits.ts'
import { routes } from '../../routes.ts'

/** Tells the admins and moderators, after the response, that a report waits. */
export function notifyStaffOfReport(context: AppContext): void {
  const { db, mailer, settings, background } = context
  const queueUrl = settings.appUrl + routes.admin.reports.index.href()
  background.run(() =>
    notifyAdmins(db, mailer, settings, 'report', (admins) => newReportMail(admins, queueUrl)),
  )
}

/** How a report ended, as the reporter is told: kept content comes with the moderator's reason. */
export type ReporterNotice = { removed: true } | { removed: false; reason: string }

/** Tells each reporter who can be reached how their report ended. */
export async function tellReporters(
  context: AppContext,
  reportIds: readonly string[],
  notice: ReporterNotice,
): Promise<void> {
  for (const id of reportIds) {
    const to = await reporterAddress(context.db, id)
    if (to) await sendSafely(context.mailer, reportDecidedMail(to, notice))
  }
}
