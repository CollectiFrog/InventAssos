import type { Handle } from 'remix/component'

import type { InventoryFilters, ItemSort, ItemSummary } from '../../data/items.ts'
import { type Day, formatDays } from '../../days.ts'
import { legalNews } from '../../legal.ts'
import { routes } from '../../routes.ts'
import type { Stay, StayResults } from '../../ui/availability.tsx'
import type { SelectOption } from '../../ui/form.tsx'
import { Icon } from '../../ui/icons.tsx'
import {
  type ActiveFilter,
  ActiveFilters,
  FilterMenu,
  ItemTable,
  type ItemView,
  nearTitle,
  ViewSwitch,
} from '../../ui/item-table.tsx'
import { Layout, type Viewer } from '../../ui/layout.tsx'
import { Pagination } from '../../ui/pagination.tsx'
import { ItemList } from '../items/items-pages.tsx'

/** Props of Rechercher. */
export interface InventoryPageProps {
  viewer: Viewer
  items: ItemSummary[]
  total: number
  /** How many of the last items only resemble the search (US-1.5.3). */
  near: number
  /** With no result: how many items the filters alone hide (US-1.5.4). */
  hidden: number
  /** Lots and collectifs whose name holds the words (US-1.5.6). */
  also: { kits: { id: string; label: string }[]; collectifs: { slug: string; name: string }[] }
  page: number
  pageCount: number
  filters: InventoryFilters
  /** The dates as typed, read when they make sense (US-1.4.6). */
  dates: { first: string; last: string; earliest: Day; stay: Stay | null; error?: string }
  /** What is free over these dates; absent without dates. */
  free?: StayResults
  /** The current parameters, kept by a choice of dates. */
  params: URLSearchParams
  sort: ItemSort
  /** `?tri=` of the current sort, kept by a new search; empty for the default. */
  sortValue: string
  view: ItemView
  /** Grid view: signed small photos by item ID; absent when photos are off. */
  thumbnails?: ReadonlyMap<string, string>
  activeFilters: ActiveFilter[]
  /** The current URL with some parameters changed (and back to page 1, except for `page`). */
  hrefWith: (changes: Record<string, string>) => string
  categories: SelectOption[]
  collectifs: SelectOption[]
  conditions: SelectOption[]
  cities: SelectOption[]
}

/** Every filter off, the sort and the view kept. */
const noFilters = {
  q: '',
  categorie: '',
  collectif: '',
  ville: '',
  etat: '',
  combien: '',
  du: '',
  au: '',
}

/** What changed in the terms or the privacy policy, until its date (US-1.0.1). */
function LegalNews() {
  return () =>
    legalNews && new Date() < new Date(legalNews.until) ? (
      <p class="notice" role="status">
        {legalNews.text} <a href={routes.privacy.href()}>Confidentialité</a>
      </p>
    ) : null
}

/** Rechercher (US-0.6.2, US-0.10.21): the search field, filter menus, then the results. */
export function InventoryPage(handle: Handle<InventoryPageProps>) {
  return () => {
    const p = handle.props
    const { filters, items, total, also } = p
    const menu = (name: string, value: string | undefined, options: SelectOption[]) => ({
      allHref: p.hrefWith({ [name]: '' }),
      options: options.map((option) => ({
        label: option.label,
        href: p.hrefWith({ [name]: option.value }),
        current: option.value === value,
      })),
    })
    return (
      <Layout
        title="Rechercher"
        viewer={p.viewer}
        section="search"
        invalid={Boolean(p.dates.error)}
      >
        {/* The navigation already names the page: its title is for screen readers (US-0.10.20). */}
        <h1 class="visually-hidden">Rechercher</h1>
        <LegalNews />
        <search>
          <form
            method="get"
            action={routes.inventory.index.href()}
            class="search-bar"
            id="recherche"
          >
            <label for="field-q" class="visually-hidden">
              Rechercher dans le matériel
            </label>
            <input
              type="search"
              id="field-q"
              name="q"
              value={filters.query ?? ''}
              placeholder="Nom, marque, catégorie, ville…"
              maxLength={100}
            />
            <button type="submit">
              <Icon name="search" />
              <span>Rechercher</span>
            </button>
          </form>
        </search>
        <div class="index-results">
          <SearchPanel {...p} />
          <nav class="filter-bar" aria-label="Filtres">
            <FilterMenu
              label="Catégorie"
              allLabel="Toutes les catégories"
              {...menu('categorie', filters.categoryId, p.categories)}
            />
            {p.collectifs.length > 0 ? (
              <FilterMenu
                label="Collectif"
                allLabel="Tous les collectifs"
                {...menu('collectif', filters.collectifId, p.collectifs)}
              />
            ) : null}
            <FilterMenu
              label="Ville"
              allLabel="Toutes les villes"
              {...menu('ville', filters.city, p.cities)}
            />
            {p.conditions.length > 0 ? (
              <FilterMenu
                label="État"
                allLabel="Tous les états"
                {...menu('etat', filters.condition, p.conditions)}
              />
            ) : null}
            <NeedMenu {...p} />
          </nav>
          {p.dates.error ? (
            <p class="error" id="dates-error" role="alert">
              {p.dates.error}
            </p>
          ) : null}
          <div class="results-bar">
            <p class="status" role="status">
              {total === 0 ? 'Aucun objet' : `${total} ${total > 1 ? 'objets' : 'objet'}`}
            </p>
            <ActiveFilters filters={p.activeFilters} clearHref={p.hrefWith(noFilters)} />
            <ViewSwitch
              view={p.view}
              hrefFor={(view) => p.hrefWith({ vue: view === 'grille' ? 'grille' : '' })}
            />
          </div>
          {also.kits.length + also.collectifs.length > 0 ? (
            <ul class="search-also" aria-label="Lots et collectifs">
              {also.kits.map((kit) => (
                <li>
                  Lot <a href={routes.kits.show.href({ kitId: kit.id })}>{kit.label}</a>
                </li>
              ))}
              {also.collectifs.map(({ slug, name }) => (
                <li>
                  Collectif <a href={routes.collectifs.show.href({ slug })}>{name}</a>
                </li>
              ))}
            </ul>
          ) : null}
          {p.hidden > 0 ? (
            <p>
              <a href={p.hrefWith({ ...noFilters, q: filters.query ?? '' })}>
                {p.hidden} {p.hidden > 1 ? 'objets' : 'objet'} sans les filtres
              </a>
            </p>
          ) : null}
          {items.length === 0 ? (
            p.activeFilters.length > 0 ? (
              p.hidden > 0 ? null : (
                <div class="card empty-state">
                  <p>Aucun objet ne correspond à cette recherche.</p>
                  <a class="button secondary" href={routes.inventory.index.href()}>
                    Tout afficher
                  </a>
                </div>
              )
            ) : (
              <div class="card empty-state">
                <p>
                  Rien à afficher pour l’instant : vous voyez le matériel de vos collectifs, le
                  vôtre et celui rangé chez vous.
                </p>
                <p class="actions">
                  <a class="button" href={routes.items.create.index.href()}>
                    Ajouter du matériel
                  </a>
                  <a class="button secondary" href={routes.collectifs.index.href()}>
                    Voir les collectifs
                  </a>
                </p>
              </div>
            )
          ) : p.view === 'grille' ? (
            <>
              {items.length > p.near ? (
                <ItemList
                  items={items.slice(0, items.length - p.near)}
                  grid
                  thumbnails={p.thumbnails}
                  free={p.free}
                />
              ) : null}
              {p.near > 0 ? (
                <>
                  <h2 class="near-head">{nearTitle}</h2>
                  <ItemList
                    items={items.slice(-p.near)}
                    grid
                    thumbnails={p.thumbnails}
                    free={p.free}
                  />
                </>
              ) : null}
            </>
          ) : (
            <ItemTable
              items={items}
              caption="Résultats de la recherche"
              near={p.near}
              sort={p.sort}
              free={p.free}
              sortHref={(sort) =>
                p.hrefWith({ tri: `${sort.descending ? '-' : ''}${sort.column}` })
              }
            />
          )}
          <Pagination
            page={p.page}
            pageCount={p.pageCount}
            hrefFor={(n) => p.hrefWith({ page: String(n) })}
          />
        </div>
      </Layout>
    )
  }
}

/** The dates and the number needed; `form` ties the fields to the search field's form. */
function NeedFields(
  handle: Handle<{
    dates: InventoryPageProps['dates']
    quantity?: number
    form?: string
  }>,
) {
  return () => {
    const { dates, quantity, form } = handle.props
    const idOf = (name: string) => (form ? `field-${name}` : `need-${name}`)
    const day = (name: 'du' | 'au', label: string, value: string) => (
      <div class="field">
        <label for={idOf(name)}>{label}</label>
        <input
          id={idOf(name)}
          type="date"
          name={name}
          form={form}
          min={dates.earliest}
          value={value}
          aria-invalid={dates.error ? 'true' : undefined}
          aria-describedby={dates.error ? 'dates-error' : undefined}
        />
      </div>
    )
    return (
      <>
        {day('du', 'Libre du', dates.first)}
        {day('au', 'Au', dates.last)}
        <div class="field">
          <label for={idOf('combien')}>Au moins</label>
          <input
            id={idOf('combien')}
            type="number"
            name="combien"
            form={form}
            min={1}
            max={9999}
            value={quantity ? String(quantity) : ''}
          />
        </div>
      </>
    )
  }
}

/** « Dates et quantité » beside the filter menus: a form of its own, which keeps every other choice. */
function NeedMenu(handle: Handle<InventoryPageProps>) {
  return () => {
    const { dates, filters, params } = handle.props
    const kept = [...params].filter(([name]) => !['du', 'au', 'combien', 'page'].includes(name))
    const set = [
      dates.stay ? formatDays(dates.stay.first, dates.stay.last) : null,
      filters.quantity ? `Au moins ${filters.quantity}` : null,
    ].filter(Boolean)
    return (
      <details class="filter-menu" open={Boolean(dates.error)}>
        <summary class={set.length > 0 ? 'filter-button filter-set' : 'filter-button'}>
          {set.length > 0 ? set.join(' · ') : 'Dates et quantité'}
          <Icon name="chevronDown" size={14} />
        </summary>
        <form method="get" action={routes.inventory.index.href()} class="dates-form">
          {kept.map(([name, value]) => (
            <input type="hidden" name={name} value={value} />
          ))}
          <NeedFields dates={dates} quantity={filters.quantity} />
          <button type="submit" class="small">
            Appliquer
          </button>
        </form>
      </details>
    )
  }
}

/** The sorts offered in the list; the table's headers give the others. */
const sortOptions: SelectOption[] = [
  { value: 'nom', label: 'Nom, A à Z' },
  { value: '-nom', label: 'Nom, Z à A' },
  { value: 'categorie', label: 'Catégorie' },
  { value: 'proprietaire', label: 'Appartient à' },
  { value: 'ville', label: 'Ville' },
  { value: 'quantite', label: 'Quantité, croissante' },
  { value: '-quantite', label: 'Quantité, décroissante' },
]

/**
 * « Filtrer et trier »: every choice as a list, applied together; what a phone shows instead of the
 * filter menus. On every width these lists belong to the search field's form, so that a new search
 * keeps the filters, the sort and the view (ADR 0045).
 */
function SearchPanel(handle: Handle<InventoryPageProps>) {
  return () => {
    const { filters, view, sortValue, categories, collectifs, conditions, cities } = handle.props
    const { activeFilters, dates } = handle.props
    const list = (name: string, label: string, options: SelectOption[], value = '') => (
      <div class="field">
        <label for={`field-${name}`}>{label}</label>
        <select id={`field-${name}`} name={name} form="recherche" defaultValue={value}>
          {/* What the address asks for stays, even when the list does not offer it. */}
          {options.some((option) => option.value === value) ? null : (
            <option value={value}>{value.replace(/^-/, '')}</option>
          )}
          {options.map((option) => (
            <option value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
    )
    const all = (label: string) => ({ value: '', label })
    const set = activeFilters.length - (filters.query ? 1 : 0)
    return (
      <details class="search-panel" open={Boolean(dates.error)}>
        <summary class="text-action">
          <Icon name="filter" size={14} />
          Filtrer et trier{set > 0 ? ` (${set})` : ''}
        </summary>
        <div class="search-lists">
          <NeedFields dates={dates} quantity={filters.quantity} form="recherche" />
          {list('categorie', 'Catégorie', [all('Toutes'), ...categories], filters.categoryId)}
          {collectifs.length > 0 || filters.collectifId
            ? list('collectif', 'Collectif', [all('Tous'), ...collectifs], filters.collectifId)
            : null}
          {list('ville', 'Ville', [all('Toutes'), ...cities], filters.city)}
          {conditions.length > 0
            ? list('etat', 'État', [all('Tous'), ...conditions], filters.condition)
            : null}
          {list(
            'tri',
            'Trier par',
            filters.query
              ? [{ value: '', label: 'Pertinence' }, ...sortOptions]
              : [{ value: '', label: 'Nom, A à Z' }, ...sortOptions.slice(1)],
            sortValue,
          )}
          {list(
            'vue',
            'Affichage',
            [
              { value: '', label: 'Liste' },
              { value: 'grille', label: 'Grille' },
            ],
            view === 'grille' ? 'grille' : '',
          )}
          <button type="submit" form="recherche">
            Appliquer
          </button>
        </div>
      </details>
    )
  }
}
