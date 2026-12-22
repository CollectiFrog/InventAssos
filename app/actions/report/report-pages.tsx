import type { Handle } from 'remix/component'

import { type ReportTarget, reportLimits, reportReasons } from '../../data/reports.ts'
import { privacyContact, publisher } from '../../legal.ts'
import { routes } from '../../routes.ts'
import {
  CsrfField,
  ErrorSummary,
  type FieldErrors,
  hasErrors,
  SelectField,
  TextArea,
  TextField,
} from '../../ui/form.tsx'
import { reportReasonLabels } from '../../ui/labels.ts'
import { Layout, type Viewer } from '../../ui/layout.tsx'

const reasonOptions = reportReasons.map((value) => ({ value, label: reportReasonLabels[value] }))

/** What happens next, said on both forms. */
function NextSteps() {
  return () => (
    <p>
      Les modérateurs examinent chaque signalement et répondent sous un mois. Ils peuvent masquer
      une photo le temps de l’examen. La personne signalée ne sait pas qui a signalé.
    </p>
  )
}

/** Props of the member's report form. */
export interface ItemReportPageProps {
  viewer: Viewer
  csrfToken: string
  item: { id: string; name: string }
  /** The targets offered: the photo only when the item shows one. */
  targets: readonly ReportTarget[]
  values: Record<string, string>
  errors: FieldErrors
}

/** Report an item or its photo (US-1.0.8). */
export function ItemReportPage(handle: Handle<ItemReportPageProps>) {
  return () => {
    const { viewer, csrfToken, item, targets, values, errors } = handle.props
    const itemUrl = routes.items.show.href({ itemId: item.id })
    return (
      <Layout
        invalid={hasErrors(errors)}
        title={`Signaler ${item.name}`}
        viewer={viewer}
        back={itemUrl}
      >
        <h1>Signaler « {item.name} »</h1>
        <NextSteps />
        <ErrorSummary errors={errors} />
        <form
          method="post"
          action={routes.items.report.action.href({ itemId: item.id })}
          class="stack"
        >
          <CsrfField token={csrfToken} />
          {targets.length > 1 ? (
            <SelectField
              name="target"
              label="Que signalez-vous ?"
              options={[
                { value: 'photo', label: 'La photo' },
                { value: 'item', label: 'L’objet (nom, description…)' },
              ]}
              value={values.target ?? 'photo'}
              error={errors.target}
              required
            />
          ) : (
            <input type="hidden" name="target" value="item" />
          )}
          <SelectField
            name="reason"
            label="Pourquoi ?"
            options={reasonOptions}
            value={values.reason}
            error={errors.reason}
            emptyLabel="Choisir…"
            required
          />
          <TextArea
            name="note"
            label="Précisions"
            value={values.note}
            error={errors.note}
            maxLength={reportLimits.note}
            hint="Ce qui pose problème, sans données sur d’autres personnes."
          />
          <button type="submit">Envoyer le signalement</button>
        </form>
        <p>
          <a href={itemUrl}>Annuler</a>
        </p>
      </Layout>
    )
  }
}

/** Props of the public report form. */
export interface PublicReportPageProps {
  viewer: Viewer
  csrfToken: string
  values: Record<string, string>
  errors: FieldErrors
  notice?: string
}

/** Report a content without an account (US-1.0.8): no identity required. */
export function PublicReportPage(handle: Handle<PublicReportPageProps>) {
  return () => {
    const { viewer, csrfToken, values, errors, notice } = handle.props
    return (
      <Layout invalid={hasErrors(errors)} title="Signaler un contenu" viewer={viewer}>
        <h1>Signaler un contenu</h1>
        {notice ? (
          <p class="notice notice-success" role="status">
            {notice}
          </p>
        ) : null}
        <p>
          Une photo où l’on vous reconnaît, des données personnelles, un contenu illégal ? Pas
          besoin de compte : décrivez-le ici. Avec un compte, utilisez plutôt « Signaler » sur la
          page de l’objet.
        </p>
        <NextSteps />
        <ErrorSummary errors={errors} />
        <form method="post" action={routes.report.action.href()} class="stack">
          <CsrfField token={csrfToken} />
          <TextField
            name="page"
            label="Quel contenu ?"
            value={values.page}
            error={errors.page}
            maxLength={reportLimits.page}
            hint="L’adresse de la page, ou le nom de l’objet et de son collectif."
            required
          />
          <SelectField
            name="reason"
            label="Pourquoi ?"
            options={reasonOptions}
            value={values.reason}
            error={errors.reason}
            emptyLabel="Choisir…"
            required
          />
          <TextArea
            name="note"
            label="Précisions"
            value={values.note}
            error={errors.note}
            maxLength={reportLimits.note}
          />
          <TextField
            name="contact"
            label="Votre adresse e-mail"
            type="email"
            autoComplete="email"
            value={values.contact}
            error={errors.contact}
            maxLength={reportLimits.contact}
            hint="Seulement pour vous répondre ; effacée avec le signalement, 12 mois après la décision."
          />
          <button type="submit">Envoyer le signalement</button>
        </form>
        <p>
          Vous pouvez aussi écrire à <a href={`mailto:${privacyContact}`}>{privacyContact}</a>.
        </p>
        <p class="status">
          {publisher.name} traite ce signalement pour l’examiner et vous répondre. N’écrivez que ce
          qui est utile. <a href={routes.privacy.href()}>Politique de confidentialité</a>.
        </p>
      </Layout>
    )
  }
}
