// What a pieces form does (US-0.11.3 to US-0.11.6), for the item page and a piece's QR page.
import type { Database } from 'remix/data-table'

import { logAction } from '../../../data/audit-log.ts'
import type { ItemDetails } from '../../../data/items.ts'
import {
  createKit,
  kitLabelTaken,
  kitLabelTakenMessage,
  listKitsOf,
  moveKit,
} from '../../../data/kits.ts'
import { findLocationById } from '../../../data/locations.ts'
import { type ItemCondition, itemConditions, maxItemQuantity } from '../../../data/tables.ts'
import {
  addPieces,
  labelPiece,
  moveSomePieces,
  type PieceRemovalReason,
  pieceConflictOf,
  pieceLabelTaken,
  pieceRemovalReasons,
  putPiecesInKit,
  removeSomePieces,
  reportSomePieces,
} from '../../../data/units.ts'
import type { CurrentUser } from '../../../middleware/current-user.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canManageKit, canStoreItemsIn } from '../../../permissions.ts'
import type { FieldErrors } from '../../../ui/form.tsx'
import { formValue, hasControlCharacter } from '../../../validation.ts'
import { forbidden } from '../../guards.tsx'
import { parseKitLabel } from '../../kits/kit-label.ts'
import { actionsOf, type PieceAction, type PieceRow, pieceActions } from './rows.ts'

/** The kit choice that creates one. */
export const newKitChoice = 'nouveau'

const labelTakenMessage = 'Un autre exemplaire de ce propriétaire porte déjà cette étiquette.'

/** What came out: a sentence to show, the fields to correct, or an answer to give as it is. */
export type PieceOutcome = { notice: string } | { errors: FieldErrors } | Response

/** Another request took the pieces between the page and the form. */
class PiecesGone extends Error {}

/** « 1 exemplaire déplacé », « 3 exemplaires déplacés »; « mis » already ends in s. */
function done(count: number, participle: string): string {
  const s = count > 1 ? 's' : ''
  return `${count} exemplaire${s} ${participle}${participle.endsWith('s') ? '' : s}`
}

/** What was typed, to show a refused form again. */
export function submittedValues(formData: FormData): Record<string, string> {
  const names = [...formData.keys()].filter((name) => name !== '_csrf')
  return Object.fromEntries(names.map((name) => [name, formValue(formData, name)]))
}

/** Whether the actor manages the kits of the item's owner. */
export function managesKitsOf(actor: CurrentUser, item: ItemDetails): boolean {
  return canManageKit(actor, {
    ownerCollectifId: item.owner_collectif_id,
    ownerUserId: item.owner_user_id,
  })
}

/** A whole number of pieces, from 1 to what the row holds; a message otherwise. */
function parseCount(row: PieceRow, value: string): number | string {
  if (row.single) return 1
  if (!/^\d{1,4}$/.test(value.trim())) return 'Indiquez un nombre entier.'
  const count = Number(value.trim())
  if (count < 1) return 'Au moins 1.'
  return count > row.count ? `Il n’y en a que ${row.count}.` : count
}

/**
 * Adds pieces to an item, in a place and a state (US-1.6.8). The caller checked that the actor may
 * change the item; the place chosen is checked here.
 */
export async function runAddPieces(
  context: AppContext,
  actor: CurrentUser,
  item: ItemDetails,
): Promise<PieceOutcome> {
  const { db, formData } = context
  const read = (name: string) => formValue(formData, name).trim()
  const target = await findLocationById(db, read('to'))
  if (target === null || !canStoreItemsIn(actor, target)) return forbidden(context)
  const errors: FieldErrors = {}
  const count = /^\d{1,6}$/.test(read('count')) ? Number(read('count')) : null
  const room = maxItemQuantity - item.quantity
  if (count === null) errors.count = 'Indiquez un nombre entier.'
  else if (count < 1) errors.count = 'Au moins 1.'
  else if (count > room) errors.count = `Au plus ${room} de plus.`
  const condition = itemConditions.find((one) => one === read('condition')) ?? null
  if (condition === null && read('condition') !== '') errors.condition = 'Choisissez un état.'
  if (count === null || Object.keys(errors).length > 0) return { errors }
  await db.transaction(async (tx) => {
    await addPieces(tx, [
      {
        itemId: item.id,
        ownerId: item.owner_id,
        locationId: target.id,
        quantity: count,
        condition,
        serialNumber: null,
      },
    ])
    await logAction(tx, {
      actorId: actor.id,
      action: 'item.pieces_added',
      entity: 'item',
      entityId: item.id,
      payload: { count, toLocationId: target.id },
    })
  })
  return { notice: `${done(count, 'ajouté')} à « ${target.name} ».` }
}

/** The form's intent, when the row offers it to this person; null otherwise. */
export function pieceActionOf(
  value: string,
  row: PieceRow,
  managesKits: boolean,
): PieceAction | null {
  const action = pieceActions.find((one) => one === value)
  return action && actionsOf(row, managesKits).includes(action) ? action : null
}

/**
 * Runs the submitted form on a row. The caller checked that the actor may change the item and
 * that the row offers the action; places and kits chosen in the form are checked here.
 */
export async function runPieceAction(
  context: AppContext,
  actor: CurrentUser,
  item: ItemDetails,
  row: PieceRow,
  action: PieceAction,
): Promise<PieceOutcome> {
  const { db, formData } = context
  const read = (name: string) => formValue(formData, name).trim()
  const errors: FieldErrors = {}
  const counted = parseCount(row, read('count'))
  const count = typeof counted === 'number' ? counted : 0
  if (typeof counted === 'string' && !['deplacer-lot', 'etiqueter'].includes(action)) {
    errors.count = counted
  }
  const failed = () => Object.keys(errors).length > 0
  const log = (tx: Database, name: string, payload: Record<string, string | number>) =>
    logAction(tx, {
      actorId: actor.id,
      action: name,
      entity: 'item',
      entityId: item.id,
      payload,
    })
  const logKit = (
    tx: Database,
    name: string,
    kitId: string,
    payload: Record<string, string | number>,
  ) => logAction(tx, { actorId: actor.id, action: name, entity: 'kit', entityId: kitId, payload })
  /** Runs a change, and undoes it when the pieces are no longer there. */
  const change = async (work: (tx: Database) => Promise<number>, notice: (n: number) => string) => {
    try {
      const n = await db.transaction(async (tx) => {
        const changed = await work(tx)
        if (changed === 0) throw new PiecesGone()
        return changed
      })
      return { notice: notice(n) }
    } catch (error) {
      if (!(error instanceof PiecesGone)) throw error
      return { errors: { form: 'Ces exemplaires ont changé entre-temps : vérifiez la liste.' } }
    }
  }

  switch (action) {
    case 'deplacer':
    case 'sortir': {
      const target = await findLocationById(db, read('to'))
      if (target === null) return forbidden(context)
      const stays = target.id === row.location.id
      // Leaving a kit without moving needs no right on the place: the piece is already there.
      if (!canStoreItemsIn(actor, target) && !(action === 'sortir' && stays)) {
        return forbidden(context)
      }
      if (action === 'deplacer' && stays) {
        errors.to = row.single ? 'Il y est déjà.' : 'Ils y sont déjà.'
      }
      if (failed()) return { errors }
      return change(
        async (tx) => {
          const n = await moveSomePieces(tx, row.target, count, target.id)
          if (n > 0 && row.kit) {
            await logKit(tx, 'kit.emptied', row.kit.id, { itemId: item.id, count: n })
          }
          if (n > 0 && !stays) {
            await log(tx, 'item.pieces_moved', {
              count: n,
              fromLocationId: row.location.id,
              toLocationId: target.id,
            })
          }
          return n
        },
        (n) =>
          row.kit
            ? `${done(n, 'sorti')} du lot « ${row.kit.label} »${stays ? '' : `, vers « ${target.name} »`}.`
            : `${done(n, 'déplacé')} vers « ${target.name} ».`,
      )
    }

    case 'deplacer-lot': {
      const kit = row.kit
      const target = await findLocationById(db, read('to'))
      if (kit === null || target === null || !canStoreItemsIn(actor, target)) {
        return forbidden(context)
      }
      if (target.id === row.location.id) return { errors: { to: 'Le lot y est déjà.' } }
      await db.transaction(async (tx) => {
        await moveKit(tx, kit.id, target.id)
        await logKit(tx, 'kit.moved', kit.id, {
          fromLocationId: row.location.id,
          toLocationId: target.id,
        })
      })
      return { notice: `Lot « ${kit.label} » déplacé vers « ${target.name} », avec son contenu.` }
    }

    case 'etat': {
      const condition = itemConditions.find((one) => one === read('condition'))
      const note = read('note')
      if (condition === undefined) errors.condition = 'Choisissez un état.'
      if (note.length > 500) errors.note = '500 caractères au maximum.'
      if (failed()) return { errors }
      return change(
        async (tx) => {
          const n = await reportSomePieces(tx, row.target, count, {
            condition: condition as ItemCondition,
            note: note === '' ? null : note,
            reportedBy: actor.id,
          })
          if (n > 0) {
            await log(tx, 'condition.reported', { count: n, condition: condition as ItemCondition })
          }
          return n
        },
        () => 'Constat enregistré.',
      )
    }

    case 'etiqueter': {
      const label = read('label').normalize('NFC')
      const serial = read('serial')
      const unitId = 'unitId' in row.target ? row.target.unitId : null
      if (label === '' && row.label === null) {
        errors.label = 'Une étiquette de 1 à 60 caractères.'
      } else if (label.length > 60 || hasControlCharacter(label)) {
        errors.label = 'Une étiquette de 1 à 60 caractères.'
      } else if (label !== '' && (await pieceLabelTaken(db, item.owner_id, label, unitId))) {
        errors.label = labelTakenMessage
      }
      if (serial.length > 120) errors.serial = '120 caractères au maximum.'
      else if (label === '' && serial !== '' && !errors.label) {
        errors.serial = 'Sans étiquette, videz aussi le numéro de série.'
      }
      if (failed()) return { errors }
      try {
        return await change(
          async (tx) => {
            const id = await labelPiece(tx, row.target, label || null, serial || null)
            if (id === null) return 0
            await log(tx, label ? 'item.piece_labelled' : 'item.piece_unlabelled', { unitId: id })
            return 1
          },
          () => (label ? `Exemplaire étiqueté « ${label} ».` : 'Étiquette retirée.'),
        )
      } catch (error) {
        const conflict = pieceConflictOf(error)
        if (conflict === null) throw error
        return {
          errors:
            conflict === 'label'
              ? { label: labelTakenMessage }
              : { serial: 'Un autre exemplaire de cet objet a déjà ce numéro.' },
        }
      }
    }

    case 'lot': {
      const kits = await listKitsOf(db, [item.owner_id])
      const chosen = read('kit')
      const kit = kits.find((one) => one.id === chosen)
      const creates = chosen === newKitChoice
      const name = creates ? parseKitLabel(read('kitName')) : null
      const owner = item.owner_collectif_id
        ? { collectifId: item.owner_collectif_id }
        : { userId: item.owner_user_id ?? '' }
      if (!creates && kit === undefined) errors.kit = 'Choisissez un lot.'
      if (creates) {
        const place = await findLocationById(db, row.location.id)
        if (name === null) errors.kitName = 'Un nom de 1 à 60 caractères.'
        else if (place === null || !canStoreItemsIn(actor, place)) {
          errors.kitName = 'Vous ne pouvez pas créer de lot dans ce lieu.'
        } else if (await kitLabelTaken(db, owner, name)) errors.kitName = kitLabelTakenMessage
      }
      if (failed()) return { errors }
      const label = kit?.label ?? name ?? ''
      return change(
        async (tx) => {
          const kitId =
            kit?.id ?? (await createKit(tx, { owner, label, locationId: row.location.id }))
          if (!kit) await logKit(tx, 'kit.created', kitId, { locationId: row.location.id })
          const n = await putPiecesInKit(tx, row.target, count, kitId)
          if (n > 0) await logKit(tx, 'kit.filled', kitId, { itemId: item.id, count: n })
          return n
        },
        (n) =>
          `${done(n, 'mis')} dans le lot « ${label} »` +
          (kit && kit.locationId !== row.location.id ? `, à « ${kit.locationName} ».` : '.'),
      )
    }

    case 'retirer': {
      const reason = pieceRemovalReasons.find((one) => one === read('reason'))
      if (reason === undefined) errors.reason = 'Choisissez une raison.'
      if (failed()) return { errors }
      return change(
        async (tx) => {
          const n = await removeSomePieces(tx, row.target, count, reason as PieceRemovalReason)
          if (n > 0) {
            await log(tx, 'item.pieces_removed', { count: n, reason: reason as PieceRemovalReason })
          }
          return n
        },
        (n) => `${done(n, 'retiré')}.`,
      )
    }
  }
}
