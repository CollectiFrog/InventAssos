// The rows of an item's pieces list (US-0.11.2) and what each lets its managers do: the page, the
// form handler and a piece's QR page all read the same rules here.
import type { ScannedPiece } from '../../../data/piece-codes.ts'
import type { ItemCondition } from '../../../data/tables.ts'
import type { PieceTarget, StockGroup } from '../../../data/units.ts'

/** What can be done with a row, as `?action=` and the form's `intent` name it. */
export const pieceActions = [
  'deplacer',
  'deplacer-lot',
  'sortir',
  'etat',
  'etiqueter',
  'lot',
  'retirer',
] as const
export type PieceAction = (typeof pieceActions)[number]

/** What concerns the whole list (US-1.6.8): add pieces, or move all those outside a kit. */
export const listActions = ['ajouter', 'tout-deplacer'] as const
export type ListAction = (typeof listActions)[number]

/** One row: the bulk of a place, condition and kit, or one piece followed on its own. */
export interface PieceRow {
  /** Names the row in URLs and forms. */
  key: string
  target: PieceTarget
  /** Pieces in the row: the most an operation may take. */
  count: number
  /** Whether the row is one given piece, so no form asks « combien ». */
  single: boolean
  location: { id: string; name: string; city: string }
  condition: ItemCondition | null
  kit: { id: string; label: string } | null
  label: string | null
  serialNumber: string | null
}

/** The pieces stored in one place, the bulk first, then labelled ones, then kits. */
export interface PiecePlace {
  location: { id: string; name: string; city: string }
  count: number
  rows: PieceRow[]
}

/** An item's pieces as the list shows them: by place, the fullest first. */
export function piecePlacesOf(itemId: string, groups: readonly StockGroup[]): PiecePlace[] {
  const places = new Map<string, PiecePlace>()
  for (const group of groups) {
    const location = { id: group.locationId, name: group.locationName, city: group.city }
    const place = places.get(location.id) ?? { location, count: 0, rows: [] }
    places.set(location.id, place)
    const kit = group.kitId === null ? null : { id: group.kitId, label: group.kitLabel ?? '' }
    const common = { location, condition: group.condition, kit }
    if (group.anonymous > 0) {
      place.rows.push({
        ...common,
        key: `${location.id}.${group.condition ?? ''}.${kit?.id ?? ''}`,
        target: {
          itemId,
          locationId: location.id,
          condition: group.condition,
          kitId: group.kitId,
        },
        count: group.anonymous,
        single: false,
        label: null,
        serialNumber: null,
      })
    }
    for (const piece of group.labelled) {
      place.rows.push({
        ...common,
        key: piece.id,
        target: { itemId, unitId: piece.id },
        count: 1,
        single: true,
        label: piece.label,
        serialNumber: piece.serialNumber,
      })
    }
    place.count += group.anonymous + group.labelled.length
  }
  const rank = (row: PieceRow) => (row.kit ? 2 : row.label === null ? 0 : 1)
  for (const place of places.values()) place.rows.sort((a, b) => rank(a) - rank(b))
  return [...places.values()].sort((a, b) => b.count - a.count)
}

/** The row of a scanned piece, which the list may count in the bulk (US-1.1.3). */
export function rowOfScanned(piece: ScannedPiece): PieceRow {
  return {
    key: piece.id,
    target: { itemId: piece.itemId, unitId: piece.id },
    count: 1,
    single: true,
    location: piece.location,
    condition: piece.condition,
    kit: piece.kit,
    label: piece.label,
    serialNumber: piece.serialNumber,
  }
}

/**
 * The actions a row offers to someone who may change the item. A piece in a kit moves with it, or
 * leaves it first; both, like filling a kit, are for those who manage the owner's kits.
 */
export function actionsOf(row: PieceRow, managesKits: boolean): PieceAction[] {
  const move: PieceAction[] = row.kit
    ? managesKits
      ? ['deplacer-lot', 'sortir']
      : []
    : ['deplacer']
  const fill: PieceAction[] = !row.kit && managesKits ? ['lot'] : []
  return [...move, 'etat', 'etiqueter', ...fill, 'retirer']
}

/** What a scanned piece's page offers, on site: where it is now, and its state. */
export function scanActionsOf(row: PieceRow, managesKits: boolean): PieceAction[] {
  const onSite: PieceAction[] = ['deplacer', 'deplacer-lot', 'sortir', 'etat']
  return actionsOf(row, managesKits).filter((action) => onSite.includes(action))
}

/** The name of an action in a row's menu; « … » says a form follows. */
export function actionLabel(action: PieceAction, row: PieceRow): string {
  switch (action) {
    case 'deplacer':
      return 'Déplacer…'
    case 'deplacer-lot':
      return 'Déplacer tout le lot…'
    case 'sortir':
      return 'Sortir du lot…'
    case 'etat':
      return 'Changer l’état…'
    case 'etiqueter':
      return row.label === null ? 'Étiqueter un exemplaire…' : 'Modifier l’étiquette…'
    case 'lot':
      return 'Mettre dans un lot…'
    case 'retirer':
      return row.single ? 'Retirer cet exemplaire…' : 'Retirer…'
  }
}
