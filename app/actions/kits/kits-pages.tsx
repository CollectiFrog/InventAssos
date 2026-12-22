import type { Handle } from 'remix/component'

import type { Kit, KitCandidate, KitContent } from '../../data/kits.ts'
import { routes } from '../../routes.ts'
import { Confirm } from '../../ui/confirm.tsx'
import {
  CsrfField,
  ErrorSummary,
  type FieldErrors,
  hasErrors,
  SelectField,
  type SelectOption,
  TextField,
} from '../../ui/form.tsx'
import { Layout, type Viewer } from '../../ui/layout.tsx'

/** The kits of the owners the actor manages (US-0.11.5). */
export function KitsPage(handle: Handle<{ viewer: Viewer; kits: (Kit & { pieces: number })[] }>) {
  return () => {
    const { viewer, kits } = handle.props
    return (
      <Layout title="Lots" viewer={viewer} section="mine">
        <div class="page-head">
          <h1>Lots</h1>
          <p class="actions">
            <a href={routes.kits.create.index.href()} class="button">
              + Lot
            </a>
          </p>
        </div>
        <p class="lead">
          Un lot regroupe des exemplaires rangés et déplacés ensemble : une valise de strips, un kit
          sono.
        </p>
        {kits.length === 0 ? (
          <p>Aucun lot pour l’instant.</p>
        ) : (
          <div class="index-results">
            <table class="data-table">
              <caption class="visually-hidden">Lots</caption>
              <thead>
                <tr>
                  <th scope="col">Lot</th>
                  <th scope="col">Propriétaire</th>
                  <th scope="col">Rangé à</th>
                  <th scope="col">Exemplaires</th>
                </tr>
              </thead>
              <tbody>
                {kits.map((kit) => (
                  <tr>
                    <td data-label="Lot" class="cell-name">
                      <a href={routes.kits.show.href({ kitId: kit.id })}>{kit.label}</a>
                    </td>
                    <td data-label="Propriétaire">{kit.ownerName}</td>
                    <td data-label="Rangé à">
                      {kit.locationName} · {kit.city}
                    </td>
                    <td data-label="Exemplaires">{kit.pieces}</td>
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
            label="Propriétaire"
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
            label="Rangé à"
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

/** A kit: what it holds, and for its managers how to fill, empty, move or dissolve it. */
export function KitPage(
  handle: Handle<{
    viewer: Viewer
    csrfToken: string
    kit: Kit
    contents: KitContent[]
    /** Null when the actor may only look. */
    manage: { candidates: KitCandidate[]; locations: SelectOption[] } | null
    errors?: FieldErrors
    /** « Retour » on phones (`backHref`). */
    back: string
  }>,
) {
  return () => {
    const { viewer, csrfToken, kit, contents, manage, errors = {}, back } = handle.props
    const pieces = contents.reduce((sum, content) => sum + content.quantity, 0)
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
      >
        <h1>{kit.label}</h1>
        <p class="status">
          Lot de {kit.ownerName} · rangé à{' '}
          <a href={routes.locations.show.href({ locationId: kit.locationId })}>
            {kit.locationName}
          </a>{' '}
          · {kit.city} · {pieces} exemplaire{pieces > 1 ? 's' : ''}
          {kit.retiredAt ? ' · défait' : null}
        </p>
        {errors._form ? (
          <p class="notice notice-error" role="alert">
            {errors._form}
          </p>
        ) : (
          <ErrorSummary errors={errors} names={{ label: 'Nom du lot' }} />
        )}
        {contents.length === 0 ? (
          <p>Ce lot est vide.</p>
        ) : (
          <div class="index-results">
            <table class="data-table">
              <caption class="visually-hidden">Contenu du lot</caption>
              <thead>
                <tr>
                  <th scope="col">Objet</th>
                  <th scope="col">Exemplaires</th>
                  <th scope="col">Étiquetés</th>
                  <th scope="col">À réparer ou hors service</th>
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
                    <td data-label="Exemplaires">{content.quantity}</td>
                    <td data-label="Étiquetés">
                      {content.labels.length === 0 ? '—' : content.labels.join(', ')}
                    </td>
                    <td data-label="À réparer ou hors service">
                      {content.notInState === 0 ? '—' : content.notInState}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {manage === null || kit.retiredAt ? null : (
          <div class="stack">
            {manage.candidates.length === 0 ? null : (
              <section class="panel">
                <h2>Ajouter des exemplaires</h2>
                <form method="post" action={routes.kits.add.href({ kitId: kit.id })} class="stack">
                  <CsrfField token={csrfToken} />
                  <SelectField
                    name="itemId"
                    label="Objet"
                    options={manage.candidates.map((c) => ({
                      value: c.itemId,
                      label: `${c.itemName} — ${c.free} en vrac hors lot`,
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
                    hint="Ils rejoignent le lieu du lot."
                  />
                  <button type="submit">Ajouter au lot</button>
                </form>
              </section>
            )}
            {contents.length === 0 ? null : (
              <section class="panel">
                <h2>Sortir des exemplaires</h2>
                <form method="post" action={routes.kits.take.href({ kitId: kit.id })} class="stack">
                  <CsrfField token={csrfToken} />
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
                    hint="Ils restent au même endroit, hors du lot."
                  />
                  <button type="submit">Sortir du lot</button>
                </form>
              </section>
            )}
            <section class="panel">
              <h2>Déplacer ou renommer le lot</h2>
              <div class="stack">
                <form method="post" action={routes.kits.move.href({ kitId: kit.id })} class="stack">
                  <CsrfField token={csrfToken} />
                  <SelectField
                    name="locationId"
                    label="Nouveau lieu"
                    options={manage.locations.filter((l) => l.value !== kit.locationId)}
                    error={errors.locationId}
                    required
                  />
                  <button type="submit">Déplacer avec tout son contenu</button>
                </form>
                <form
                  method="post"
                  action={routes.kits.rename.href({ kitId: kit.id })}
                  class="stack"
                >
                  <CsrfField token={csrfToken} />
                  <TextField
                    name="label"
                    label="Nouveau nom"
                    value={kit.label}
                    error={errors.label}
                    required
                    maxLength={60}
                  />
                  <button type="submit">Renommer</button>
                </form>
              </div>
            </section>
            <Confirm
              label="Défaire le lot…"
              action={routes.kits.dissolve.href({ kitId: kit.id })}
              csrfToken={csrfToken}
              submit="Défaire le lot"
            >
              Ses exemplaires restent à « {kit.locationName} », hors lot. La liste de ce qu’il
              contenait sera perdue.
            </Confirm>
          </div>
        )}
      </Layout>
    )
  }
}
