import type { Handle } from 'remix/component'

import type { ItemSummary } from '../../data/items.ts'
import { routes } from '../../routes.ts'
import { ActionMenu } from '../../ui/action-menu.tsx'
import type { StayResults } from '../../ui/availability.tsx'
import { FreeInStayCount, FreeStrip } from '../../ui/availability.tsx'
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
import { itemHref, ViewSwitch } from '../../ui/item-table.tsx'
import { Layout, type Viewer } from '../../ui/layout.tsx'
import { Tabs } from '../../ui/tabs.tsx'
import { type AgendaData, agendaHref } from '../availability/agenda.ts'
import { AgendaView } from '../availability/agenda-view.tsx'
import { ItemFields } from './item-fields.tsx'
import { type ItemFormValues, newLocationChoice } from './schema.ts'

/** The two tabs of Mon matériel: what I hold, and my own locations (US-0.7.3). */
export function MyStuffTabs(handle: Handle<{ current: 'items' | 'kits' | 'locations' }>) {
  return () => (
    <Tabs
      label="Mon matériel"
      tabs={[
        {
          label: 'Matériel',
          href: routes.items.index.href(),
          current: handle.props.current === 'items',
        },
        {
          label: 'Lots',
          href: routes.kits.index.href(),
          current: handle.props.current === 'kits',
        },
        {
          label: 'Lieux',
          href: routes.locations.index.href(),
          current: handle.props.current === 'locations',
        },
      ]}
    />
  )
}

/** Props of Mon matériel: items stored at my places, by owner. */
export interface MyItemsPageProps {
  viewer: Viewer
  csrfToken: string
  mine: ItemSummary[]
  collectifs: ItemSummary[]
  borrowed: ItemSummary[]
  /** Agenda view of the viewer's own equipment, wherever it is stored (US-1.4.2). */
  agenda?: AgendaData
}

/** "Mon matériel": what is stored in my own locations right now, by owner (US-0.7.3). */
export function MyItemsPage(handle: Handle<MyItemsPageProps>) {
  return () => {
    const { viewer, csrfToken, mine, collectifs, borrowed, agenda } = handle.props
    const sections = [
      { id: 'a-moi', title: 'À moi', items: mine },
      { id: 'a-mes-collectifs', title: 'À mes collectifs', items: collectifs },
      { id: 'prete', title: 'Prêté par d’autres', items: borrowed },
    ].filter((section) => section.items.length > 0)
    return (
      <Layout
        title={agenda ? 'Agenda · Mon matériel' : 'Mon matériel'}
        viewer={viewer}
        section="mine"
      >
        <h1 class="visually-hidden">Mon matériel</h1>
        <div class="head-line">
          <MyStuffTabs current="items" />
          <ActionMenu
            label="Autres actions sur mon matériel"
            entries={[
              { label: 'Importer un fichier', href: routes.imports.start.index.href() },
              {
                label: 'Exporter ce qui m’appartient (CSV)',
                action: routes.exports.mine.href(),
                csrfToken,
              },
            ]}
          />
        </div>
        <div class="results-bar">
          <ViewSwitch
            view={agenda ? 'agenda' : 'liste'}
            views={['liste', 'agenda']}
            hrefFor={(view) =>
              view === 'agenda' ? agendaHref({ slug: null }) : routes.items.index.href()
            }
          />
          <IconLink
            icon="add"
            label="Ajouter du matériel"
            text="Matériel"
            href={routes.items.create.index.href()}
          />
        </div>
        {agenda ? (
          <AgendaView data={agenda} />
        ) : sections.length === 0 ? (
          <div class="card empty-state">
            <p>Rien n’est rangé chez vous pour l’instant.</p>
            <a class="button" href={routes.items.create.index.href()}>
              Ajouter du matériel
            </a>
          </div>
        ) : (
          sections.map((section) => (
            <section aria-labelledby={section.id}>
              <h2 id={section.id}>
                {section.title} · {section.items.length}
              </h2>
              <ItemList items={section.items} />
            </section>
          ))
        )}
      </Layout>
    )
  }
}

/** Props of a list of item summaries. */
export interface ItemListProps {
  items: ItemSummary[]
  grid?: boolean
  /**
   * Grid only: item ID → signed URL of its small photo. Given, each card shows its photo, or a
   * placeholder when it has none; absent (photos off on this server), cards stay text only.
   */
  thumbnails?: ReadonlyMap<string, string>
  /** Grid only: what is free over chosen dates (US-1.4.6). */
  free?: StayResults
}

/** A list of item summaries; the whole card opens the item, like a collectif's (`card-link`). */
export function ItemList(handle: Handle<ItemListProps>) {
  return () => {
    const { items, grid, thumbnails, free } = handle.props
    const withPhotos = grid === true && thumbnails !== undefined
    return (
      <ul class={grid ? 'cards item-grid' : 'cards'}>
        {items.map((item) => {
          const thumbnail = thumbnails?.get(item.id)
          const text = (
            <>
              <a class="card-link" href={itemHref(item.id, free)}>
                <strong>{item.name}</strong>
              </a>
              {free ? (
                <span class="stay-count">
                  {' '}
                  <FreeInStayCount free={free.byItem.get(item.id)} quantity={item.quantity} />
                </span>
              ) : item.quantity > 1 ? (
                <span class="count"> × {item.quantity}</span>
              ) : null}
              <br />
              <span class="status">
                {item.categoryName} · {item.city} · {item.ownerName}
              </span>
              {free ? <FreeStrip results={free} free={free.byItem.get(item.id)} /> : null}
            </>
          )
          if (!withPhotos) {
            return (
              <li key={item.id} class="card">
                {text}
              </li>
            )
          }
          // The name is the card's link: the photo adds nothing to read aloud (alt="").
          return (
            <li key={item.id} class="card item-card">
              <div class={thumbnail ? 'item-thumb' : 'item-thumb item-thumb-empty'}>
                {thumbnail ? (
                  <img src={thumbnail} alt="" width={320} height={240} loading="lazy" />
                ) : (
                  <Icon name="equipment" size={28} />
                )}
              </div>
              <div class="item-card-body">{text}</div>
            </li>
          )
        })}
      </ul>
    )
  }
}

/** Props of the add-item page. */
export interface AddItemPageProps {
  viewer: Viewer
  csrfToken: string
  values: ItemFormValues & {
    owner: string
    locationId: string
    ownerEmail: string
    newLocationOwner: string
    newLocationName: string
    newLocationCity: string
  }
  errors?: FieldErrors
  categories: SelectOption[]
  /** Suggestions from the shared catalogue (US-1.2.1). */
  catalogue?: { brands: string[]; models: string[] }
  /** Existing locations, then « Un nouveau lieu ». */
  locations: SelectOption[]
  /** Who a new location may belong to: me, or a collectif I manage. */
  locationOwners: SelectOption[]
  owners: SelectOption[]
}

/** Form to add an item (US-0.5.1). */
export function AddItemPage(handle: Handle<AddItemPageProps>) {
  return () => {
    const {
      viewer,
      csrfToken,
      values,
      errors = {},
      categories,
      catalogue,
      locations,
      locationOwners,
      owners,
    } = handle.props
    const describesNewLocation =
      values.locationId === newLocationChoice ||
      Boolean(errors.newLocationName || errors.newLocationCity)
    return (
      <Layout
        invalid={hasErrors(errors)}
        title="Ajouter du matériel"
        viewer={viewer}
        section="mine"
      >
        <h1>Ajouter du matériel</h1>
        <ErrorSummary errors={errors} />
        <form method="post" action={routes.items.create.action.href()} class="stack form-wide">
          <CsrfField token={csrfToken} />
          <ItemFields
            values={values}
            errors={errors}
            categories={categories}
            catalogue={catalogue}
          />
          {/* US-0.7.7: where it goes and whose it is, last, right above the button. */}
          <fieldset class="recap">
            <legend>Vérifiez avant d’ajouter</legend>
            <SelectField
              name="locationId"
              label="Lieu"
              options={locations}
              value={values.locationId}
              error={errors.locationId}
              required
            />
            <details class="new-location" open={describesNewLocation}>
              <summary>Créer un nouveau lieu</summary>
              <p class="hint">
                Choisissez « Un nouveau lieu » ci-dessus, puis décrivez-le. L’adresse et les notes
                se complètent ensuite depuis la page du lieu.
              </p>
              <SelectField
                name="newLocationOwner"
                label="Lieu de"
                options={locationOwners}
                value={values.newLocationOwner}
                error={errors.newLocationOwner}
                required
              />
              <TextField
                name="newLocationName"
                label="Nom du lieu"
                value={values.newLocationName}
                error={errors.newLocationName}
                requiredIfUsed
                autoComplete="off"
                maxLength={120}
                hint="Garage, cave, local de répétition…"
              />
              <TextField
                name="newLocationCity"
                label="Ville"
                value={values.newLocationCity}
                error={errors.newLocationCity}
                requiredIfUsed
                maxLength={120}
                autoComplete="address-level2"
                hint="La seule information du lieu visible par les autres."
              />
            </details>
            <SelectField
              name="owner"
              label="Appartient à"
              options={owners}
              value={values.owner}
              error={errors.owner}
              required
            />
            <TextField
              name="ownerEmail"
              label="E-mail de la personne propriétaire"
              type="email"
              value={values.ownerEmail}
              error={errors.ownerEmail}
              maxLength={254}
              hint="Seulement si « Une autre personne » : son compte doit être validé. Le matériel doit être rangé dans un lieu de votre collectif ; la personne pourra ensuite le modifier."
            />
          </fieldset>
          <div class="actions form-footer">
            <button type="submit">Ajouter</button>
            <a class="button secondary" href={routes.items.index.href()}>
              Annuler
            </a>
          </div>
        </form>
      </Layout>
    )
  }
}
