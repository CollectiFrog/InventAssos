import type { Handle } from 'remix/component'

import { type OpenReport, reportLimits } from '../../../data/reports.ts'
import { routes } from '../../../routes.ts'
import { CsrfField } from '../../../ui/form.tsx'
import { reportReasonLabels, reportTargetLabels } from '../../../ui/labels.ts'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { AdminTabs } from '../admin-tabs.tsx'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' })

/** Days left of the month a report must be answered in. */
function daysLeft(createdAt: Date, now: Date): number {
  return 30 - Math.floor((now.getTime() - createdAt.getTime()) / 86_400_000)
}

/** One open report, with what the queue can show of it. */
export interface QueuedReport extends OpenReport {
  /** A signed thumbnail of the photo, hidden or not: staff see it to decide. */
  photoUrl: string | null
}

/** Props of Administration › Signalements. */
export interface ReportsPageProps {
  viewer: Viewer
  csrfToken: string
  reports: QueuedReport[]
  now: Date
  notice?: string
}

/** One decision button, posting `intent` to the report. */
function Decide(
  handle: Handle<{
    report: string
    csrfToken: string
    intent: string
    label: string
    danger?: boolean
  }>,
) {
  return () => {
    const { report, csrfToken, intent, label, danger } = handle.props
    return (
      <form method="post" action={routes.admin.reports.decide.href({ reportId: report })}>
        <CsrfField token={csrfToken} />
        <input type="hidden" name="intent" value={intent} />
        <button type="submit" class={danger ? 'danger' : 'secondary'}>
          {label}
        </button>
      </form>
    )
  }
}

/** Keeps the content: the reporter gets this reason by e-mail, with the ways to contest. */
function Keep(handle: Handle<{ report: string; csrfToken: string; label: string }>) {
  return () => {
    const { report, csrfToken, label } = handle.props
    return (
      <form
        method="post"
        action={routes.admin.reports.decide.href({ reportId: report })}
        class="inline-form"
      >
        <CsrfField token={csrfToken} />
        <input type="hidden" name="intent" value="keep" />
        <label for={`reason-${report}`}>Motif envoyé à qui a signalé</label>
        <input id={`reason-${report}`} name="reason" maxLength={reportLimits.note} required />
        <button type="submit" class="secondary">
          {label}
        </button>
      </form>
    )
  }
}

/** The actions on one report: on its photo, on its item, or on a page described in words. */
function ReportActions(handle: Handle<{ report: QueuedReport; csrfToken: string }>) {
  return () => {
    const { report, csrfToken } = handle.props
    const id = report.id
    if (report.target === 'photo' && report.item && report.photo) {
      return (
        <div class="actions">
          {report.photo.hidden ? (
            <Decide report={id} csrfToken={csrfToken} intent="show" label="Ne plus masquer" />
          ) : (
            <Decide report={id} csrfToken={csrfToken} intent="hide" label="Masquer la photo" />
          )}
          <Keep report={id} csrfToken={csrfToken} label="Garder la photo" />
          <form
            method="post"
            action={routes.admin.reports.decide.href({ reportId: id })}
            class="inline-form"
          >
            <CsrfField token={csrfToken} />
            <input type="hidden" name="intent" value="remove-photo" />
            <label for={`message-${id}`}>Motif envoyé au propriétaire</label>
            <input id={`message-${id}`} name="message" maxLength={reportLimits.note} required />
            <button type="submit" class="danger">
              Retirer la photo
            </button>
          </form>
        </div>
      )
    }
    return (
      <div class="actions">
        {report.target === 'item' && report.item ? (
          <a
            class="button secondary"
            href={routes.items.archive.index.href({ itemId: report.item.id })}
          >
            Retirer l’objet (modération)
          </a>
        ) : null}
        <Decide report={id} csrfToken={csrfToken} intent="done" label="Traité" />
        <Keep report={id} csrfToken={csrfToken} label="Classer sans suite" />
      </div>
    )
  }
}

/** Administration › Signalements: open reports, oldest first (US-1.0.8). */
export function ReportsPage(handle: Handle<ReportsPageProps>) {
  return () => {
    const { viewer, csrfToken, reports, now, notice } = handle.props
    return (
      <Layout title="Signalements" viewer={viewer} section="admin">
        <h1 class="visually-hidden">Signalements</h1>
        <AdminTabs current="reports" viewer={viewer} />
        {notice ? (
          <p class="notice notice-success" role="status">
            {notice}
          </p>
        ) : null}
        <p>
          Chaque signalement reçoit une réponse sous un mois. Une photo masquée n’est plus vue que
          par l’équipe ; la personne qui a signalé est prévenue de la décision, sans savoir qui l’a
          prise.
        </p>
        {reports.length === 0 ? (
          <p>Aucun signalement en attente.</p>
        ) : (
          <ul class="cards">
            {reports.map((report) => {
              const left = daysLeft(report.createdAt, now)
              return (
                <li key={report.id} class="card">
                  <p>
                    <strong>{reportTargetLabels[report.target]}</strong>
                    {report.item ? (
                      <>
                        {' '}
                        de{' '}
                        <a href={routes.items.show.href({ itemId: report.item.id })}>
                          {report.item.name}
                        </a>
                      </>
                    ) : report.target !== 'other' ? (
                      ' d’un objet supprimé depuis'
                    ) : null}{' '}
                    · {reportReasonLabels[report.reason]}
                    <br />
                    <span class="status">
                      {report.fromMember ? 'Par un membre' : 'Formulaire public'}, le{' '}
                      {dateFormat.format(report.createdAt)} ·{' '}
                      {left > 0 ? `${left} j pour répondre` : 'délai d’un mois dépassé'}
                      {report.photo?.hidden && report.target === 'photo' ? ' · photo masquée' : ''}
                    </span>
                  </p>
                  {report.page ? <p>Contenu : {report.page}</p> : null}
                  {report.note ? <p class="note">{report.note}</p> : null}
                  {report.contact ? (
                    <p>
                      Répondre à : <a href={`mailto:${report.contact}`}>{report.contact}</a>
                    </p>
                  ) : null}
                  {report.photoUrl && report.target === 'photo' ? (
                    <img
                      src={report.photoUrl}
                      alt={report.item?.name ?? 'Objet signalé'}
                      class="report-photo"
                    />
                  ) : null}
                  <ReportActions report={report} csrfToken={csrfToken} />
                </li>
              )
            })}
          </ul>
        )}
      </Layout>
    )
  }
}
