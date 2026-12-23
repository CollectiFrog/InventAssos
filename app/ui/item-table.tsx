import type { Handle } from 'remix/component'

import { type ItemSort, type ItemSummary, itemSortColumns } from '../data/items.ts'
import { routes } from '../routes.ts'
import { FreeInStayCount, FreeStrip, type StayResults, StripDays } from './availability.tsx'
import { Icon } from './icons.tsx'

/**
 * How a list of items shows: a dense table (default on computers), cards (ADR 0022), or, for an
 * owner's own list, the agenda of what is free each day (US-1.4.2).
 */
export type ItemView = 'liste' | 'grille' | 'agenda'

/** Reads `?vue=`; the table for anything unknown, or for an agenda where there is none. */
export function parseItemView(value: string | null, hasAgenda = false): ItemView {
  if (value === 'agenda' && hasAgenda) return 'agenda'
  return value === 'grille' ? 'grille' : 'liste'
}

/** Reads `?tri=`: a column name, "-" in front for descending; else by name, or as asked. */
export function parseItemSort(
  value: string | null,
  otherwise: ItemSort['column'] = 'nom',
): ItemSort {
  const descending = value?.startsWith('-') ?? false
  const name = descending ? value?.slice(1) : value
  const column = itemSortColumns.find((candidate) => candidate === name) ?? otherwise
  // The best answers first: the other way round means nothing.
  return { column, descending: column === name && descending && column !== 'pertinence' }
}

/** The `?tri=` value of a sort; empty for the default one. */
export function sortParam(sort: ItemSort, otherwise: ItemSort['column'] = 'nom'): string {
  if (sort.column === otherwise && !sort.descending) return ''
  return `${sort.descending ? '-' : ''}${sort.column}`
}

const headers: { column: ItemSort['column']; label: string; numeric?: boolean }[] = [
  { column: 'nom', label: 'Nom' },
  { column: 'categorie', label: 'Catégorie' },
  { column: 'proprietaire', label: 'Appartient à' },
  { column: 'ville', label: 'Ville' },
  { column: 'quantite', label: 'Qté', numeric: true },
]

/** Above the results that only resemble what was searched. */
export const nearTitle = 'Proches de votre recherche'

/** Props of the items table. */
export interface ItemTableProps {
  items: ItemSummary[]
  caption: string
  /** How many of the last items only resemble the search: shown apart (US-1.5.3). */
  near?: number
  sort: ItemSort
  /** URL of the same list sorted otherwise. */
  sortHref: (sort: ItemSort) => string
  /** What is free over chosen dates (US-1.4.6): two columns in place of the category and quantity. */
  free?: StayResults
}

/** The item's page, with the dates searched when it shows its availability. */
export function itemHref(itemId: string, results?: StayResults): string {
  const path = routes.items.show.href({ itemId })
  if (!results?.byItem.has(itemId)) return path
  const query = new URLSearchParams({ du: results.stay.first, au: results.stay.last })
  if (results.quantity) query.set('combien', String(results.quantity))
  return `${path}?${query}`
}

/**
 * Items as a dense table whose headers sort it (links, no JavaScript). When its container is
 * narrow, each row becomes a card (styles.css), so phones keep the cards of ui.md.
 */
export function ItemTable(handle: Handle<ItemTableProps>) {
  return () => {
    const { items, caption, near = 0, sort, sortHref, free } = handle.props
    const shown = free
      ? headers.filter(({ column }) => column !== 'categorie' && column !== 'quantite')
      : headers
    const row = (item: ItemSummary) => (
      <tr key={item.id}>
        <td data-label="Nom" class="cell-name">
          <a href={itemHref(item.id, free)}>
            <strong>{item.name}</strong>
          </a>
        </td>
        {free ? null : <td data-label="Catégorie">{item.categoryName}</td>}
        <td data-label="Appartient à">{item.ownerName}</td>
        <td data-label="Ville">{item.city}</td>
        {free ? (
          <>
            <td data-label="Libres" class="stay-count">
              <FreeInStayCount free={free.byItem.get(item.id)} quantity={item.quantity} />
            </td>
            <td class="strip-cell">
              <FreeStrip results={free} free={free.byItem.get(item.id)} />
            </td>
          </>
        ) : (
          <td data-label="Quantité" class="num">
            {item.quantity}
          </td>
        )}
      </tr>
    )
    return (
      <table class="data-table item-table">
        <caption class="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {shown.map((header) => {
              const current = sort.column === header.column
              const next = { column: header.column, descending: current && !sort.descending }
              return (
                <th
                  scope="col"
                  class={header.numeric ? 'num' : undefined}
                  aria-sort={current ? (sort.descending ? 'descending' : 'ascending') : undefined}
                >
                  <a href={sortHref(next)}>
                    {header.label}
                    <span aria-hidden="true">{current ? (sort.descending ? ' ↓' : ' ↑') : ''}</span>
                  </a>
                </th>
              )
            })}
            {free ? (
              <>
                <th scope="col">Libres</th>
                <th scope="col" class="strip-cell">
                  <span class="visually-hidden">Libres par jour</span>
                  <StripDays results={free} />
                </th>
              </>
            ) : null}
          </tr>
        </thead>
        <tbody>{items.slice(0, items.length - near).map(row)}</tbody>
        {near > 0 ? (
          <tbody>
            <tr class="near-head">
              <th scope="rowgroup" colSpan={shown.length + (free ? 2 : 0)}>
                {nearTitle}
              </th>
            </tr>
            {items.slice(-near).map(row)}
          </tbody>
        ) : null}
      </table>
    )
  }
}

const viewLabels = {
  liste: { icon: 'list', label: 'Liste' },
  grille: { icon: 'grid', label: 'Grille' },
  agenda: { icon: 'calendar', label: 'Agenda' },
} as const

/** « Liste | Grille | Agenda », as links keeping the rest of the URL. */
export function ViewSwitch(
  handle: Handle<{
    view: ItemView
    /** The views offered; « Agenda » only on an owner's own list. */
    views?: readonly ItemView[]
    hrefFor: (view: ItemView) => string
  }>,
) {
  return () => {
    const { view, views = ['liste', 'grille'], hrefFor } = handle.props
    return (
      <nav aria-label="Affichage" class="view-switch">
        {views.map((one) => (
          <a href={hrefFor(one)} aria-current={view === one ? 'page' : undefined}>
            <Icon name={viewLabels[one].icon} />
            {viewLabels[one].label}
          </a>
        ))}
      </nav>
    )
  }
}

/** One active filter, as a link that removes it (ADR 0022). */
export interface ActiveFilter {
  label: string
  removeHref: string
}

/** The active filters, each removable, then « Tout effacer ». */
export function ActiveFilters(handle: Handle<{ filters: ActiveFilter[]; clearHref: string }>) {
  return () => {
    const { filters, clearHref } = handle.props
    if (filters.length === 0) return null
    return (
      <ul class="chips" aria-label="Filtres actifs">
        {filters.map((filter) => (
          <li>
            <a
              class="chip"
              href={filter.removeHref}
              aria-label={`Retirer le filtre ${filter.label}`}
            >
              {filter.label}
              <span class="chip-remove" aria-hidden="true">
                <Icon name="close" size={12} />
              </span>
            </a>
          </li>
        ))}
        <li>
          <a href={clearHref}>Tout effacer</a>
        </li>
      </ul>
    )
  }
}

/** Props of a filter menu: each choice is a link to the same page with that filter set. */
export interface FilterMenuProps {
  label: string
  /** The « all » choice, which removes the filter. */
  allLabel: string
  allHref: string
  options: { label: string; href: string; current: boolean }[]
}

/**
 * A filter as a drop-down of links (US-0.10.21): one click applies it, with no script (ADR 0015);
 * `<details>` opens it over the results without moving them.
 */
export function FilterMenu(handle: Handle<FilterMenuProps>) {
  return () => {
    const { label, allLabel, allHref, options } = handle.props
    const current = options.find((option) => option.current)
    return (
      <details class="filter-menu">
        <summary class={current ? 'filter-button filter-set' : 'filter-button'}>
          {/* The choice without its count: « Catégorie : Lumière ». */}
          {current ? `${label} : ${current.label.replace(/ \(\d+\)$/, '')}` : label}
          <Icon name="chevronDown" size={14} />
        </summary>
        <ul class="filter-options">
          <li>
            <a href={allHref} aria-current={current ? undefined : 'true'}>
              {allLabel}
            </a>
          </li>
          {options.map((option) => (
            <li>
              <a href={option.href} aria-current={option.current ? 'true' : undefined}>
                {option.label}
              </a>
            </li>
          ))}
        </ul>
      </details>
    )
  }
}
