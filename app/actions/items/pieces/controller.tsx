import type { Handle } from 'remix/component'
import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { findItemDetails, type ItemDetails } from '../../../data/items.ts'
import { findLocationById } from '../../../data/locations.ts'
import { type ItemCondition, itemConditions } from '../../../data/tables.ts'
import {
  countFreePieces,
  isPieceLabelConflict,
  labelPiece,
  listStockGroups,
  moveSomePieces,
  type PieceGroup,
  type PieceRemovalReason,
  pieceLabelTaken,
  pieceRemovalReasons,
  removeSomePieces,
  reportSomePieces,
  type StockGroup,
} from '../../../data/units.ts'
import type { CurrentUser } from '../../../middleware/current-user.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canChangeItem, canSeeItem, canStoreItemsIn } from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import {
  CsrfField,
  ErrorSummary,
  type FieldErrors,
  SelectField,
  type SelectOption,
  TextField,
} from '../../../ui/form.tsx'
import { conditionLabels } from '../../../ui/labels.ts'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { formValue, hasControlCharacter } from '../../../validation.ts'
import { forbidden, notFound, requireUser } from '../../guards.tsx'
import { viewerOf } from '../../viewer.ts'
import { storableLocations } from '../choices.ts'

/** Why pieces leave, as the form says it (US-0.11.6). */
const removalLabels: Record<PieceRemovalReason, string> = {
  sold: 'Vendus',
  lost: 'Perdus',
  broken: 'Hors d’usage, jetés',
  other: 'Autre raison',
  error: 'Saisis par erreur (effacés)',
}

/** « 12 rue… » never: a group names its location and city only. */
function groupLabel(group: StockGroup): string {
  const condition = group.condition ? conditionLabels[group.condition] : 'état non précisé'
  return `${group.locationName} · ${group.city} · ${condition}`
}

/** The value of a group in a select: its location and condition (bulk outside kits only). */
function groupValue(group: { locationId: string; condition: ItemCondition | null }): string {
  return `${group.locationId}|${group.condition ?? ''}`
}

function parseGroup(itemId: string, value: string): PieceGroup | null {
  const [locationId = '', condition = ''] = value.split('|')
  if (condition !== '' && !(itemConditions as readonly string[]).includes(condition)) return null
  return {
    itemId,
    locationId,
    condition: condition === '' ? null : (condition as ItemCondition),
  }
}

/** A whole number of pieces, from 1 to what the group holds. */
function parseCount(value: string, max: number): number | string {
  if (!/^\d{1,4}$/.test(value.trim())) return 'Indiquez un nombre entier.'
  const count = Number(value.trim())
  if (count < 1) return 'Au moins 1.'
  if (count > max) return `Ce groupe n’en compte que ${max} en vrac.`
  return count
}

interface PiecesPageProps {
  viewer: Viewer
  csrfToken: string
  item: ItemDetails
  groups: StockGroup[]
  /** Null when the actor may only look. */
  locations: SelectOption[] | null
  errors?: FieldErrors
  values?: Record<string, string>
}

/** Where an item's pieces are, and what its managers may do with some of them (US-0.11.2). */
function PiecesPage(handle: Handle<PiecesPageProps>) {
  return () => {
    const { viewer, csrfToken, item, groups, locations, errors = {}, values = {} } = handle.props
    const bulk = groups.filter((group) => group.kitId === null && group.anonymous > 0)
    const options = bulk.map((group) => ({
      value: groupValue(group),
      label: `${groupLabel(group)} — ${group.anonymous} en vrac`,
    }))
    const conditionOptions = itemConditions.map((c) => ({ value: c, label: conditionLabels[c] }))
    const action = routes.items.pieces.action.href({ itemId: item.id })
    return (
      <Layout title={`Exemplaires de ${item.name}`} viewer={viewer}>
        <h1>Exemplaires de « {item.name} »</h1>
        <p class="status">
          {item.quantity} exemplaire{item.quantity > 1 ? 's' : ''} ·{' '}
          <a href={routes.items.show.href({ itemId: item.id })}>Retour à l’objet</a>
          {locations ? (
            <>
              {' '}
              · <a href={routes.labels.item.href({ itemId: item.id })}>Étiquettes QR</a>
            </>
          ) : null}
        </p>
        <ErrorSummary errors={errors} />
        <table class="data-table">
          <caption class="visually-hidden">Exemplaires par lieu, état et lot</caption>
          <thead>
            <tr>
              <th scope="col">Où</th>
              <th scope="col">État</th>
              <th scope="col">Lot</th>
              <th scope="col">En vrac</th>
              <th scope="col">Étiquetés</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr>
                <td>
                  <a href={routes.locations.show.href({ locationId: group.locationId })}>
                    {group.locationName}
                  </a>{' '}
                  · {group.city}
                </td>
                <td>{group.condition ? conditionLabels[group.condition] : 'Non précisé'}</td>
                <td>
                  {group.kitId ? (
                    <a href={routes.kits.show.href({ kitId: group.kitId })}>{group.kitLabel}</a>
                  ) : (
                    '—'
                  )}
                </td>
                <td>{group.anonymous}</td>
                <td>
                  {group.labelled.length === 0
                    ? '—'
                    : group.labelled
                        .map((p) => (p.serialNumber ? `${p.label} (${p.serialNumber})` : p.label))
                        .join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {locations === null || bulk.length === 0 ? null : (
          <div class="stack">
            <section class="panel">
              <h2>Déplacer des exemplaires</h2>
              <form method="post" action={action} class="stack">
                <CsrfField token={csrfToken} />
                <input type="hidden" name="intent" value="move" />
                <SelectField
                  name="moveGroup"
                  label="Depuis"
                  options={options}
                  value={values.moveGroup}
                  error={errors.moveGroup}
                  required
                />
                <TextField
                  name="moveCount"
                  label="Combien"
                  type="number"
                  value={values.moveCount ?? '1'}
                  error={errors.moveCount}
                  required
                />
                <SelectField
                  name="moveTo"
                  label="Vers"
                  options={locations}
                  value={values.moveTo}
                  error={errors.moveTo}
                  required
                />
                <button type="submit">Déplacer</button>
              </form>
            </section>
            <section class="panel">
              <h2>Noter un changement d’état</h2>
              <form method="post" action={action} class="stack">
                <CsrfField token={csrfToken} />
                <input type="hidden" name="intent" value="condition" />
                <SelectField
                  name="conditionGroup"
                  label="Exemplaires"
                  options={options}
                  value={values.conditionGroup}
                  error={errors.conditionGroup}
                  required
                />
                <TextField
                  name="conditionCount"
                  label="Combien"
                  type="number"
                  value={values.conditionCount ?? '1'}
                  error={errors.conditionCount}
                  required
                />
                <SelectField
                  name="conditionValue"
                  label="Nouvel état"
                  options={conditionOptions}
                  value={values.conditionValue}
                  error={errors.conditionValue}
                  required
                />
                <TextField
                  name="conditionNote"
                  label="Constat"
                  value={values.conditionNote}
                  error={errors.conditionNote}
                  maxLength={500}
                  hint="Ce qui a été vu : « gaine coupée », « ne s’allume plus »…"
                />
                <button type="submit">Enregistrer le constat</button>
              </form>
            </section>
            <section class="panel">
              <h2>Étiqueter un exemplaire</h2>
              <form method="post" action={action} class="stack">
                <CsrfField token={csrfToken} />
                <input type="hidden" name="intent" value="label" />
                <SelectField
                  name="labelGroup"
                  label="Exemplaire pris dans"
                  options={options}
                  value={values.labelGroup}
                  error={errors.labelGroup}
                  required
                />
                <TextField
                  name="labelValue"
                  label="Étiquette"
                  value={values.labelValue}
                  error={errors.labelValue}
                  required
                  maxLength={60}
                  hint="Ce qui est écrit dessus : STRIP-07."
                />
                <TextField
                  name="labelSerial"
                  label="Numéro de série"
                  value={values.labelSerial}
                  error={errors.labelSerial}
                  maxLength={120}
                />
                <button type="submit">Étiqueter</button>
              </form>
            </section>
            <section class="panel">
              <h2>Retirer des exemplaires</h2>
              <form method="post" action={action} class="stack">
                <CsrfField token={csrfToken} />
                <input type="hidden" name="intent" value="remove" />
                <SelectField
                  name="removeGroup"
                  label="Exemplaires"
                  options={options}
                  value={values.removeGroup}
                  error={errors.removeGroup}
                  required
                />
                <TextField
                  name="removeCount"
                  label="Combien"
                  type="number"
                  value={values.removeCount ?? '1'}
                  error={errors.removeCount}
                  required
                />
                <SelectField
                  name="removeReason"
                  label="Pourquoi"
                  options={pieceRemovalReasons.map((r) => ({ value: r, label: removalLabels[r] }))}
                  value={values.removeReason}
                  error={errors.removeReason}
                  required
                />
                <button type="submit" class="danger">
                  Retirer
                </button>
              </form>
            </section>
          </div>
        )}
      </Layout>
    )
  }
}

async function render(
  context: AppContext,
  actor: CurrentUser,
  item: ItemDetails,
  extra: { errors?: FieldErrors; values?: Record<string, string>; status?: number } = {},
) {
  const { db } = context
  const groups = await listStockGroups(db, item.id)
  const locations = canChangeItem(actor, item) ? await storableLocations(db, actor) : null
  return context.render(
    <PiecesPage
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      item={item}
      groups={groups}
      locations={locations}
      errors={extra.errors}
      values={extra.values}
    />,
    { status: extra.status ?? 200 },
  )
}

/** An item's pieces: where they are, and moves, conditions, labels and removals (US-0.11.2–6). */
export default createController(routes.items.pieces, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const item = await findItemDetails(context.db, context.params.itemId)
      if (item === null || !canSeeItem(actor, item)) return notFound(context)
      return render(context, actor, item)
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const { db, formData, session } = context
      const item = await findItemDetails(db, context.params.itemId)
      if (item === null || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)

      const intent = formValue(formData, 'intent')
      if (!['move', 'condition', 'label', 'remove'].includes(intent)) return forbidden(context)
      const groupField = `${intent}Group`
      const values = Object.fromEntries(
        [...formData.keys()].filter((k) => k !== '_csrf').map((k) => [k, formValue(formData, k)]),
      )
      const errors: FieldErrors = {}
      const group = parseGroup(item.id, formValue(formData, groupField))
      const free = group === null ? 0 : await countFreePieces(db, group)
      if (group === null || free === 0)
        errors[groupField] = 'Choisissez un groupe d’exemplaires en vrac.'
      const invalid = () => render(context, actor, item, { errors, values, status: 400 })

      if (intent === 'move') {
        const count = parseCount(formValue(formData, 'moveCount'), free)
        if (typeof count === 'string') errors.moveCount = count
        const target = await findLocationById(db, formValue(formData, 'moveTo'))
        if (target === null || !canStoreItemsIn(actor, target)) return forbidden(context)
        if (group !== null && target.id === group.locationId) errors.moveTo = 'Ils y sont déjà.'
        if (Object.keys(errors).length > 0 || group === null || typeof count === 'string') {
          return invalid()
        }
        const moved = await db.transaction(async (tx) => {
          const n = await moveSomePieces(tx, group, count, target.id)
          await logAction(tx, {
            actorId: actor.id,
            action: 'item.pieces_moved',
            entity: 'item',
            entityId: item.id,
            payload: { count: n, fromLocationId: group.locationId, toLocationId: target.id },
          })
          return n
        })
        session.flash(
          'notice',
          `${moved} exemplaire${moved > 1 ? 's' : ''} déplacé${moved > 1 ? 's' : ''} vers « ${target.name} ».`,
        )
      }

      if (intent === 'condition') {
        const count = parseCount(formValue(formData, 'conditionCount'), free)
        if (typeof count === 'string') errors.conditionCount = count
        const condition = formValue(formData, 'conditionValue')
        if (!(itemConditions as readonly string[]).includes(condition)) {
          errors.conditionValue = 'Choisissez un état.'
        }
        const note = formValue(formData, 'conditionNote').trim()
        if (note.length > 500) errors.conditionNote = '500 caractères au maximum.'
        if (Object.keys(errors).length > 0 || group === null || typeof count === 'string') {
          return invalid()
        }
        await db.transaction(async (tx) => {
          const n = await reportSomePieces(tx, group, count, {
            condition: condition as ItemCondition,
            note: note === '' ? null : note,
            reportedBy: actor.id,
          })
          await logAction(tx, {
            actorId: actor.id,
            action: 'condition.reported',
            entity: 'item',
            entityId: item.id,
            payload: { count: n, condition },
          })
        })
        session.flash('notice', 'Constat enregistré.')
      }

      if (intent === 'label') {
        const label = formValue(formData, 'labelValue').trim().normalize('NFC')
        const serial = formValue(formData, 'labelSerial').trim()
        if (label === '' || label.length > 60 || hasControlCharacter(label)) {
          errors.labelValue = 'Une étiquette de 1 à 60 caractères.'
        } else if (await pieceLabelTaken(db, item.owner_id, label)) {
          errors.labelValue = 'Un autre exemplaire de ce propriétaire porte déjà cette étiquette.'
        }
        if (serial.length > 120) errors.labelSerial = '120 caractères au maximum.'
        if (Object.keys(errors).length > 0 || group === null) return invalid()
        const labelled = await db
          .transaction(async (tx) => {
            const id = await labelPiece(tx, group, label, serial === '' ? null : serial)
            if (id !== null) {
              await logAction(tx, {
                actorId: actor.id,
                action: 'item.piece_labelled',
                entity: 'item',
                entityId: item.id,
                payload: { unitId: id },
              })
            }
            return id
          })
          .catch((error: unknown) => {
            if (isPieceLabelConflict(error)) return 'taken' as const
            throw error
          })
        if (labelled === 'taken') {
          errors.labelValue = 'Un autre exemplaire de ce propriétaire porte déjà cette étiquette.'
          return invalid()
        }
        session.flash('notice', `Exemplaire étiqueté « ${label} ».`)
      }

      if (intent === 'remove') {
        const count = parseCount(formValue(formData, 'removeCount'), free)
        if (typeof count === 'string') errors.removeCount = count
        const reason = formValue(formData, 'removeReason')
        if (!(pieceRemovalReasons as readonly string[]).includes(reason)) {
          errors.removeReason = 'Choisissez une raison.'
        }
        if (Object.keys(errors).length > 0 || group === null || typeof count === 'string') {
          return invalid()
        }
        const removed = await db.transaction(async (tx) => {
          const n = await removeSomePieces(tx, group, count, reason as PieceRemovalReason)
          await logAction(tx, {
            actorId: actor.id,
            action: 'item.pieces_removed',
            entity: 'item',
            entityId: item.id,
            payload: { count: n, reason },
          })
          return n
        })
        session.flash(
          'notice',
          `${removed} exemplaire${removed > 1 ? 's' : ''} retiré${removed > 1 ? 's' : ''}.`,
        )
      }

      return redirect(routes.items.pieces.index.href({ itemId: item.id }), 303)
    },
  },
})
