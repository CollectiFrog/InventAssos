import type { Handle } from 'remix/component'

import type { Collectif } from '../../../data/tables.ts'
import { routes } from '../../../routes.ts'
import {
  CsrfField,
  ErrorSummary,
  type FieldErrors,
  hasErrors,
  TextArea,
  TextField,
} from '../../../ui/form.tsx'
import { Layout, type Viewer } from '../../../ui/layout.tsx'

/** Props of the collectif edit form. */
export interface EditCollectifPageProps {
  viewer: Viewer
  csrfToken: string
  collectif: Collectif
  values: {
    name: string
    city: string
    description: string
    contactPhone: string
    contactPhoneShared: boolean
  }
  errors?: FieldErrors
}

/** Name, city, description and contact phone of a collectif (US-0.3.5, US-0.10.14). */
export function EditCollectifPage(handle: Handle<EditCollectifPageProps>) {
  return () => {
    const { viewer, csrfToken, collectif, values, errors = {} } = handle.props
    const slug = collectif.slug
    return (
      <Layout
        invalid={hasErrors(errors)}
        title={`Modifier ${collectif.name}`}
        viewer={viewer}
        section="collectifs"
      >
        <h1>Modifier « {collectif.name} »</h1>
        <ErrorSummary errors={errors} />
        <form method="post" action={routes.collectifs.edit.action.href({ slug })} class="stack">
          <CsrfField token={csrfToken} />
          <TextField
            name="name"
            label="Nom du collectif"
            value={values.name}
            error={errors.name}
            required
            autoComplete="off"
            maxLength={120}
            hint="Son adresse dans l’application suit le nom : les anciens liens ne mènent plus à lui."
          />
          <TextField
            name="city"
            label="Ville"
            value={values.city}
            error={errors.city}
            required
            maxLength={120}
            autoComplete="address-level2"
            hint="Montrée dans l’annuaire des collectifs."
          />
          <TextArea
            name="description"
            label="Description"
            value={values.description}
            error={errors.description}
            maxLength={2000}
          />
          <TextField
            name="contactPhone"
            label="Téléphone de contact"
            type="tel"
            value={values.contactPhone}
            error={errors.contactPhone}
            maxLength={25}
            hint="Souvent le portable d’un responsable : il n’est montré que si vous cochez ci-dessous."
          />
          <label class="check">
            <input
              type="checkbox"
              class="switch"
              role="switch"
              name="contactPhoneShared"
              value="oui"
              aria-checked={values.contactPhoneShared ? 'true' : 'false'}
              checked={values.contactPhoneShared}
            />
            Montrer ce téléphone aux membres du collectif et aux personnes qui voient son matériel
          </label>
          <div class="actions">
            <button type="submit">Enregistrer</button>
            <a class="button secondary" href={routes.collectifs.show.href({ slug })}>
              Annuler
            </a>
          </div>
        </form>
      </Layout>
    )
  }
}
