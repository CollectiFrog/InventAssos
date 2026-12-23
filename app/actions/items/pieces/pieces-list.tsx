import type { Handle, RemixNode } from 'remix/component'

import { routes } from '../../../routes.ts'
import { Icon } from '../../../ui/icons.tsx'
import { conditionLabels } from '../../../ui/labels.ts'
import { itemStatusOf, StatusBadge } from '../../../ui/status-badge.tsx'
import { sheetFormId } from '../schema.ts'
import { ListForm } from './list-form.tsx'
import { type PieceChoices, PieceForm, type PieceFormState } from './piece-form.tsx'
import {
  actionLabel,
  actionsOf,
  type ListAction,
  type PieceAction,
  type PiecePlace,
  type PieceRow,
} from './rows.ts'

/** The form open under a row. */
export interface OpenPieceForm extends PieceFormState {
  row: string
  action: PieceAction
}

/** The form open above the list, about all of it. */
export interface OpenListForm extends PieceFormState {
  action: ListAction
}

/** Props of an item's pieces list. */
export interface PiecesListProps {
  itemId: string
  itemName: string
  quantity: number
  places: PiecePlace[]
  /** Whether the viewer may open the kits' pages. */
  seesKits: boolean
  /** Null when the viewer may only look. */
  choices: PieceChoices | null
  open?: OpenPieceForm
  openList?: OpenListForm
  /** The item's sheet is being edited: opening a form saves it first. */
  editing?: boolean
  /** Where most of them are: the first choice for new ones. */
  usualPlace?: string | null
}

/** What a row is: a label, or the bulk; with its kit when it is in one. */
function PieceName(handle: Handle<{ row: PieceRow; only: boolean; seesKits: boolean }>) {
  return () => {
    const { row, only, seesKits } = handle.props
    const kit = row.kit ? `Lot · ${row.kit.label}` : null
    return (
      <>
        {row.label !== null ? <span class="tag piece-tag">{row.label}</span> : null}
        {row.label !== null && row.serialNumber ? (
          <span class="status"> n° {row.serialNumber}</span>
        ) : null}
        {row.label === null && !row.kit ? (only ? 'Exemplaire unique' : 'En vrac') : null}
        {row.label !== null && row.kit ? ' ' : null}
        {row.kit && kit ? (
          seesKits ? (
            <a class="tag" href={routes.kits.show.href({ kitId: row.kit.id })}>
              {kit}
            </a>
          ) : (
            <span class="tag">{kit}</span>
          )
        ) : null}
      </>
    )
  }
}

/** Opens a pieces form; from a sheet being edited, by saving it first (US-1.6.8). */
function OpenForm(
  handle: Handle<{
    itemId: string
    ask: Record<string, string>
    editing: boolean
    class?: string
    label?: string
    children: RemixNode
  }>,
) {
  return () => {
    const { itemId, ask, editing, label, children } = handle.props
    const query = new URLSearchParams(ask).toString()
    if (editing) {
      return (
        <button
          type="submit"
          form={sheetFormId}
          name="suite"
          value={query}
          class={handle.props.class}
          aria-label={label}
        >
          {children}
        </button>
      )
    }
    const href = `${routes.items.show.href({ itemId })}?${query}#exemplaire`
    return (
      <a class={handle.props.class} href={href} aria-label={label}>
        {children}
      </a>
    )
  }
}

/**
 * An item's pieces by place (US-0.11.2), and what its managers do with them: each row's « … » menu
 * lists what applies to it, and the chosen form opens under the row. Links and a form, no script.
 */
export function PiecesList(handle: Handle<PiecesListProps>) {
  return () => {
    const { itemId, itemName, quantity, places, seesKits, choices, open, openList } = handle.props
    const editing = handle.props.editing === true
    const show = routes.items.show.href({ itemId })
    const managesKits = choices !== null && choices.kits !== null
    const loose = places
      .flatMap((place) => place.rows)
      .filter((row) => row.kit === null)
      .reduce((sum, row) => sum + row.count, 0)
    const columns = choices ? 4 : 3
    return (
      <section class="pieces" id="exemplaires" aria-labelledby="exemplaires-titre">
        <div class="section-head">
          <h2 id="exemplaires-titre">
            Exemplaires <span class="count">{quantity}</span>
          </h2>
          {choices && !openList ? (
            <div class="section-actions">
              {loose > 1 ? (
                <OpenForm
                  itemId={itemId}
                  ask={{ action: 'tout-deplacer' }}
                  editing={editing}
                  class="text-action"
                >
                  Tout déplacer
                </OpenForm>
              ) : null}
              <OpenForm
                itemId={itemId}
                ask={{ action: 'ajouter' }}
                editing={editing}
                class="text-action"
                label="Ajouter des exemplaires"
              >
                <Icon name="add" size={14} />
                Exemplaires
              </OpenForm>
            </div>
          ) : null}
        </div>
        {choices && openList ? (
          <ListForm
            itemId={itemId}
            choices={choices}
            loose={loose}
            usualPlace={handle.props.usualPlace ?? null}
            only={places.length === 1 ? (places[0]?.location.id ?? null) : null}
            {...openList}
          />
        ) : null}
        <table class="data-table pieces-table">
          <caption class="visually-hidden">Exemplaires de {itemName}, par lieu</caption>
          <thead>
            <tr>
              <th scope="col">Exemplaire</th>
              <th scope="col">État</th>
              <th scope="col" class="num">
                Nombre
              </th>
              {choices ? (
                <th scope="col">
                  <span class="visually-hidden">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          {places.map((place) => (
            <tbody key={place.location.id}>
              <tr class="place-row">
                <th scope="rowgroup" colSpan={columns}>
                  <a href={routes.locations.show.href({ locationId: place.location.id })}>
                    {place.location.name}
                  </a>{' '}
                  · {place.location.city} <span class="count">{place.count}</span>
                </th>
              </tr>
              {place.rows.map((row) => {
                const opened = choices && open?.row === row.key ? open : undefined
                const status = itemStatusOf({ archivedAt: null, condition: row.condition })
                const condition = row.condition ? conditionLabels[row.condition] : 'Non précisé'
                return (
                  <>
                    <tr key={row.key} class={opened ? 'row-open' : undefined}>
                      <td class="cell-what">
                        <PieceName row={row} only={quantity === 1} seesKits={seesKits} />
                      </td>
                      <td class="cell-state">
                        {status ? <StatusBadge status={status} label={condition} /> : condition}
                      </td>
                      <td class="cell-count num">{row.count}</td>
                      {choices ? (
                        <td class="cell-actions">
                          <details class="filter-menu row-menu" name="menu">
                            <summary
                              class="filter-button"
                              aria-label={`Actions : ${row.label ?? (row.kit ? `lot ${row.kit.label}` : 'en vrac')}, ${place.location.name}, ${condition.toLowerCase()}`}
                            >
                              <Icon name="more" />
                            </summary>
                            <ul class="filter-options">
                              {actionsOf(row, managesKits).map((action) => (
                                <li class={action === 'retirer' ? 'menu-last' : undefined}>
                                  <OpenForm
                                    itemId={itemId}
                                    ask={{ exemplaire: row.key, action }}
                                    editing={editing}
                                    class={action === 'retirer' ? 'danger-link' : undefined}
                                  >
                                    {actionLabel(action, row)}
                                  </OpenForm>
                                </li>
                              ))}
                            </ul>
                          </details>
                        </td>
                      ) : null}
                    </tr>
                    {opened && choices ? (
                      <tr class="row-form">
                        <td colSpan={columns}>
                          <PieceForm
                            row={row}
                            action={opened.action}
                            choices={choices}
                            errors={opened.errors}
                            values={opened.values}
                            postTo={routes.items.pieces.action.href({ itemId })}
                            cancelHref={`${show}#exemplaires`}
                          />
                        </td>
                      </tr>
                    ) : null}
                  </>
                )
              })}
            </tbody>
          ))}
        </table>
      </section>
    )
  }
}
