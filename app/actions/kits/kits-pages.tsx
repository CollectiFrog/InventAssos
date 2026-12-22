import type { Handle } from 'remix/component'

import type { Kit, KitCandidate, KitContent } from '../../data/kits.ts'
import { routes } from '../../routes.ts'
import { ActionMenu } from '../../ui/action-menu.tsx'
import {
  CsrfField,
  ErrorSummary,
  type FieldErrors,
  hasErrors,
  SelectField,
  type SelectOption,
  TextField,
} from '../../ui/form.tsx'
import { Icon, IconLink } from '../../ui/icons.tsx'
import { Layout, type Viewer } from '../../ui/layout.tsx'
import { MyStuffTabs } from '../items/items-pages.tsx'

/** The kits of the owners the actor manages (US-0.11.5). */
export function KitsPage(handle: Handle<{ viewer: Viewer; kits: (Kit & { pieces: number })[] }>) {
  return () => {
    const { viewer, kits } = handle.props
    return (
      <Layout title="Lots" viewer={viewer} section="mine">
        <h1 class="visually-hidden">Lots</h1>
        <MyStuffTabs current="kits" />
        <div class="results-bar">
          <IconLink
            icon="add"
            label="Nouveau lot"
            text="Lot"
            href={routes.kits.create.index.href()}
          />
        </div>
        {kits.length === 0 ? (
          <p>Aucun lot. Un lot regroupe des exemplaires rangés et déplacés ensemble.</p>
        ) : (
          <div class="index-results">
            <table class="data-table item-table">
              <caption class="visually-hidden">Lots</caption>
              <thead>
                <tr>
                  <th scope="col">Lot</th>
                  <th scope="col">Appartient à</th>
                  <th scope="col">Lieu</th>
                  <th scope="col" class="num">
                    Exemplaires
                  </th>
                </tr>
              </thead>
              <tbody>
                {kits.map((kit) => (
                  <tr>
                    <td data-label="Lot" class="cell-name">
                      <a href={routes.kits.show.href({ kitId: kit.id })}>{kit.label}</a>
                    </td>
                    <td data-label="Appartient à">{kit.ownerName}</td>
                    <td data-label="Lieu">
                      {kit.locationName} · {kit.city}
                    </td>
                    <td data-label="Exemplaires" class="num">
                      {kit.pieces}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Layout>
    )
  }
}

/** Create a kit: its owner, its name, where it is stored. */
export function NewKitPage(
  handle: Handle<{
    viewer: Viewer
    csrfToken: string
    owners: SelectOption[]
    locations: SelectOption[]
    values?: Record<string, string>
    errors?: FieldErrors
  }>,
) {
  return () => {
    const { viewer, csrfToken, owners, locations, values = {}, errors = {} } = handle.props
    return (
      <Layout invalid={hasErrors(errors)} title="Nouveau lot" viewer={viewer} section="mine">
        <h1>Nouveau lot</h1>
        <ErrorSummary errors={errors} names={{ label: 'Nom du lot' }} />
        <form method="post" action={routes.kits.create.action.href()} class="stack">
          <CsrfField token={csrfToken} />
          <SelectField
            name="owner"
            label="Appartient à"
            options={owners}
            value={values.owner}
            error={errors.owner}
            required
          />
          <TextField
            name="label"
            label="Nom du lot"
            value={values.label}
            error={errors.label}
            required
            maxLength={60}
            hint="Ce qui est écrit sur la valise : « LOT-A valise rouge »."
          />
          <SelectField
            name="locationId"
            label="Lieu"
            options={locations}
            value={values.locationId}
            error={errors.locationId}
            required
          />
          <div class="actions">
            <button type="submit">Créer le lot</button>
            <a class="button secondary" href={routes.kits.index.href()}>
              Annuler
            </a>
          </div>
        </form>
      </Layout>
    )
  }
}

/** What `?action=` opens on a kit's page, from its « ⋯ » or its contents. */
export const kitActions = ['ajouter', 'sortir', 'deplacer', 'renommer'] as const
export type KitAction = (typeof kitActions)[number]

/** Props of a kit's page. */
export interface KitPageProps {
  viewer: Viewer
  csrfToken: string
  kit: Kit
  contents: KitContent[]
  /** Null when the actor may only look. */
  manage: { candidates: KitCandidate[]; locations: SelectOption[] } | null
  /** The form shown, if any. */
  open?: KitAction
  errors?: FieldErrors
  /** « Retour » on phones (`backHref`). */
  back: string
}

/** A kit: whose it is, where it is, what it holds; its managers change it from « ⋯ » (ADR 0045). */
export function KitPage(handle: Handle<KitPageProps>) {
  return () => {
    const { viewer, csrfToken, kit, contents, open, errors = {}, back } = handle.props
    const manage = kit.retiredAt ? null : handle.props.manage
    const pieces = contents.reduce((sum, content) => sum + content.quantity, 0)
    const here = routes.kits.show.href({ kitId: kit.id })
    const opens = (action: KitAction) => `${here}?action=${action}#formulaire`
    return (
      <Layout
        invalid={hasErrors(errors)}
        title={kit.label}
        viewer={viewer}
        section="mine"
        back={back}
        trail={[
          { label: 'Mon matériel', href: routes.items.index.href() },
          { label: 'Lots', href: routes.kits.index.href() },
          { label: kit.label },
        ]}
        actions={
          manage ? (
            <ActionMenu
              label="Autres actions sur ce lot"
              entries={[
                { label: 'Déplacer…', href: opens('deplacer') },
                contents.length > 0 && {
                  label: 'Sortir des exemplaires…',
                  href: opens('sortir'),
                },
                { label: 'Renommer…', href: opens('renommer') },
                {
                  label: 'Défaire le lot…',
                  action: routes.kits.dissolve.href({ kitId: kit.id }),
                  csrfToken,
                  confirm: {
                    submit: 'Défaire le lot',
                    text: 'Ses exemplaires restent sur place, hors lot.',
                  },
                  danger: true,
                },
              ]}
            />
          ) : null
        }
      >
        <h1>{kit.label}</h1>
        <dl class="facts">
          <dt>Appartient à</dt>
          <dd>{kit.ownerName}</dd>
          <dt>Lieu</dt>
          <dd>
            <a href={routes.locations.show.href({ locationId: kit.locationId })}>
              {kit.locationName}
            </a>{' '}
            · {kit.city}
          </dd>
          {kit.retiredAt ? (
            <>
              <dt>État</dt>
              <dd>Défait</dd>
            </>
          ) : null}
        </dl>
        {errors._form ? (
          <p class="notice notice-error" role="alert">
            {errors._form}
          </p>
        ) : (
          <ErrorSummary errors={errors} names={{ label: 'Nom du lot' }} />
        )}
        {manage && open ? (
          <KitForm {...handle.props} manage={manage} open={open} errors={errors} />
        ) : null}
        <section class="index-results" aria-labelledby="contenu">
          <div class="section-head">
            <h2 id="contenu">
              Contenu <span class="count">{pieces}</span>
            </h2>
            {manage && manage.candidates.length > 0 ? (
              <a class="text-action" href={opens('ajouter')} aria-label="Ajouter des exemplaires">
                <Icon name="add" />
                Exemplaires
              </a>
            ) : null}
          </div>
          {contents.length === 0 ? (
            <p>Ce lot est vide.</p>
          ) : (
            <table class="data-table kit-table">
              <caption class="visually-hidden">Contenu du lot</caption>
              <thead>
                <tr>
                  <th scope="col">Objet</th>
                  <th scope="col">Étiquetés</th>
                  <th scope="col">À réparer ou hors service</th>
                  <th scope="col" class="num">
                    Nombre
                  </th>
                </tr>
              </thead>
              <tbody>
                {contents.map((content) => (
                  <tr>
                    <td data-label="Objet" class="cell-name">
                      <a href={routes.items.show.href({ itemId: content.itemId })}>
                        {content.itemName}
                      </a>
                    </td>
                    <td data-label="Étiquetés">{content.labels.join(', ')}</td>
                    <td data-label="À réparer ou hors service">{content.notInState || ''}</td>
                    <td data-label="Nombre" class="num">
                      {content.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </Layout>
    )
  }
}

/** The one form open on a kit's page. */
function KitForm(
  handle: Handle<{
    csrfToken: string
    kit: Kit
    contents: KitContent[]
    manage: NonNullable<KitPageProps['manage']>
    open: KitAction
    errors: FieldErrors
  }>,
) {
  return () => {
    const { csrfToken, kit, contents, manage, open, errors } = handle.props
    const kitId = kit.id
    const { action, submit, fields } = {
      ajouter: {
        action: routes.kits.add.href({ kitId }),
        submit: 'Ajouter au lot',
        fields: () => (
          <>
            <SelectField
              name="itemId"
              label="Objet"
              options={manage.candidates.map((c) => ({
                value: c.itemId,
                label: `${c.itemName} (${c.free} hors lot)`,
              }))}
              error={errors.itemId}
              required
            />
            <TextField
              name="count"
              label="Combien"
              type="number"
              value="1"
              error={errors.count}
              required
            />
          </>
        ),
      },
      sortir: {
        action: routes.kits.take.href({ kitId }),
        submit: 'Sortir du lot',
        fields: () => (
          <>
            <SelectField
              name="takeItemId"
              label="Objet"
              options={contents.map((c) => ({ value: c.itemId, label: c.itemName }))}
              error={errors.takeItemId}
              required
            />
            <TextField
              name="takeCount"
              label="Combien"
              type="number"
              value="1"
              error={errors.takeCount}
              required
            />
          </>
        ),
      },
      deplacer: {
        action: routes.kits.move.href({ kitId }),
        submit: 'Déplacer le lot',
        fields: () => (
          <SelectField
            name="locationId"
            label="Nouveau lieu"
            options={manage.locations.filter((l) => l.value !== kit.locationId)}
            error={errors.locationId}
            required
          />
        ),
      },
      renommer: {
        action: routes.kits.rename.href({ kitId }),
        submit: 'Renommer',
        fields: () => (
          <TextField
            name="label"
            label="Nouveau nom"
            value={kit.label}
            error={errors.label}
            required
            maxLength={60}
          />
        ),
      },
    }[open]
    return (
      <form method="post" action={action} class="stack kit-form" id="formulaire">
        <CsrfField token={csrfToken} />
        {fields()}
        <div class="actions">
          <button type="submit">{submit}</button>
          <a class="button secondary" href={routes.kits.show.href({ kitId })}>
            Annuler
          </a>
        </div>
      </form>
    )
  }
}
