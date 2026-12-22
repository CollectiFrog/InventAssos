import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../data/audit-log.ts'
import {
  type AgendaOwner,
  createOuting,
  deleteOuting,
  findAgendaOwner,
  maxOutingDays,
  type OutingConflict,
  setOwnerTracking,
} from '../../data/availability.ts'
import { dayCount, formatDays, parseDay } from '../../days.ts'
import type { CurrentUser } from '../../middleware/current-user.ts'
import type { AppContext } from '../../middleware/index.ts'
import { canManageAvailability, canSeeAgenda } from '../../permissions.ts'
import { routes } from '../../routes.ts'
import type { FieldErrors } from '../../ui/form.tsx'
import { formValue, hasControlCharacter } from '../../validation.ts'
import { forbidden, notFound, requireUser } from '../guards.tsx'
import { agendaHref, type OutingFormState } from './agenda.ts'

const maxLabel = 80

/** Loads the owner whose agenda the actor manages, or the answer to send instead. */
async function load(
  context: AppContext,
  ownerId: string,
): Promise<{ actor: CurrentUser; owner: AgendaOwner } | Response> {
  const actor = requireUser(context)
  if (actor instanceof Response) return actor
  const owner = await findAgendaOwner(context.db, ownerId)
  if (owner === null || !canSeeAgenda(actor, owner)) return notFound(context)
  if (!canManageAvailability(actor, owner)) return forbidden(context)
  return { actor, owner }
}

/** The outing form as typed: `lots` checked, `combien:<item>` counts, a blank or 0 left out. */
function readForm(formData: FormData): OutingFormState {
  const counts: Record<string, string> = {}
  for (const [name, value] of formData.entries()) {
    if (!name.startsWith('combien:') || typeof value !== 'string') continue
    if (value.trim() !== '' && value.trim() !== '0') counts[name.slice(8)] = value.trim()
  }
  return {
    label: formValue(formData, 'nom')
      .trim()
      .slice(0, maxLabel + 1),
    first: formValue(formData, 'du'),
    last: formValue(formData, 'au'),
    kitIds: formData.getAll('lots').map(String),
    counts,
    errors: {},
  }
}

function checkForm(form: OutingFormState): FieldErrors {
  const errors: FieldErrors = {}
  const first = parseDay(form.first)
  const last = parseDay(form.last)
  if (form.label === '') errors.nom = 'Donnez un nom à la sortie.'
  else if (form.label.length > maxLabel) errors.nom = `${maxLabel} caractères au maximum.`
  else if (hasControlCharacter(form.label)) errors.nom = 'Une seule ligne.'
  if (first === null) errors.du = 'Indiquez une date.'
  if (last === null) errors.au = 'Indiquez une date.'
  if (first !== null && last !== null) {
    if (last < first) errors.au = 'La fin est avant le début.'
    else if (dayCount(first, last) > maxOutingDays) errors.au = 'Un an au maximum.'
  }
  if (Object.values(form.counts).some((count) => !/^\d{1,4}$/.test(count))) {
    errors.quoi = 'Indiquez des nombres entiers.'
  } else if (form.kitIds.length === 0 && Object.keys(form.counts).length === 0) {
    errors.quoi = 'Choisissez au moins un lot ou un objet.'
  }
  return errors
}

function conflictMessage(conflict: OutingConflict): string {
  if (conflict.kind === 'kit') return `« ${conflict.label} » est déjà pris à ces dates.`
  if (conflict.kind === 'item') {
    return conflict.free === 0
      ? `« ${conflict.name} » : plus rien de libre hors lot à ces dates.`
      : `« ${conflict.name} » : ${conflict.free} libre${conflict.free > 1 ? 's' : ''} hors lot à ces dates.`
  }
  return 'Ce matériel a changé entre-temps : choisissez à nouveau.'
}

/** What managers do in an owner's agenda (US-1.4.2, US-1.4.3); each action leads back to it. */
export default createController(routes.availability, {
  actions: {
    async add(context) {
      const loaded = await load(context, context.params.ownerId)
      if (loaded instanceof Response) return loaded
      const { actor, owner } = loaded
      const { db, formData, session } = context
      const from = parseDay(formValue(formData, 'debut')) ?? undefined
      const form = readForm(formData)
      const refuse = (errors: FieldErrors) => {
        session.flash('outingForm', { ...form, errors })
        return redirect(`${agendaHref(owner, { from })}#noter`, 303)
      }
      const errors = checkForm(form)
      if (Object.keys(errors).length > 0) return refuse(errors)

      const result = await db.transaction(async (tx) => {
        const created = await createOuting(tx, {
          ownerId: owner.id,
          label: form.label,
          first: form.first,
          last: form.last,
          kitIds: form.kitIds,
          items: Object.entries(form.counts).map(([id, count]) => ({
            id,
            quantity: Number(count),
          })),
          by: actor.id,
        })
        if ('id' in created) {
          await logAction(tx, {
            actorId: actor.id,
            action: 'outing.created',
            entity: 'booking',
            entityId: created.id,
            payload: { ownerId: owner.id },
          })
        }
        return created
      })
      if ('conflict' in result) return refuse({ quoi: conflictMessage(result.conflict) })
      session.flash('notice', `« ${form.label} » noté, ${formatDays(form.first, form.last)}.`)
      return redirect(agendaHref(owner, { from: form.first }), 303)
    },

    async remove(context) {
      const loaded = await load(context, context.params.ownerId)
      if (loaded instanceof Response) return loaded
      const { actor, owner } = loaded
      const { db, formData, params, session } = context
      const removed = await db.transaction(async (tx) => {
        const done = await deleteOuting(tx, owner.id, params.outingId)
        if (done) {
          await logAction(tx, {
            actorId: actor.id,
            action: 'outing.deleted',
            entity: 'booking',
            entityId: params.outingId,
            payload: { ownerId: owner.id },
          })
        }
        return done
      })
      if (removed) session.flash('notice', 'Sortie supprimée : le matériel est de nouveau libre.')
      const from = parseDay(formValue(formData, 'debut')) ?? undefined
      return redirect(agendaHref(owner, { from }), 303)
    },

    async track(context) {
      const loaded = await load(context, context.params.ownerId)
      if (loaded instanceof Response) return loaded
      const { actor, owner } = loaded
      const { db, formData, session } = context
      const count = await db.transaction(async (tx) => {
        const n = await setOwnerTracking(tx, owner.id, formData.getAll('suivi').map(String))
        await logAction(tx, {
          actorId: actor.id,
          action: 'availability.changed',
          entity: 'actor',
          entityId: owner.id,
          payload: { count: n },
        })
        return n
      })
      session.flash(
        'notice',
        count === 0
          ? 'Aucun objet n’affiche sa disponibilité.'
          : count === 1
            ? '1 objet affiche sa disponibilité.'
            : `${count} objets affichent leur disponibilité.`,
      )
      return redirect(agendaHref(owner), 303)
    },
  },
})
