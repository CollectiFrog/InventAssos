import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { listCategories } from '../../../data/categories.ts'
import {
  findItemById,
  findItemDetails,
  isRefConflict,
  refTaken,
  updateItemFields,
} from '../../../data/items.ts'
import { canChangeItem, canSeeItem, canSetItemRef } from '../../../permissions.ts'
import { removePhotoFiles } from '../../../photos/store.ts'
import { hitPhotoUpload } from '../../../rate-limits.ts'
import { routes } from '../../../routes.ts'
import type { FieldErrors } from '../../../ui/form.tsx'
import { formValue, parseForm } from '../../../validation.ts'
import { forbidden, notFound, requireUser, tooManyRequests } from '../../guards.tsx'
import { applyPhotoChange, readPhotoChange, sentPhoto, storePhotoFiles } from '../photo.ts'
import { renderItemPage } from '../render-item.tsx'
import { itemSheetSchema, refOwnerOnlyMessage, refTakenMessage, submittedSheet } from '../schema.ts'

/**
 * Edit an item: its owner or the manager of its location (US-0.5.3). The form is the item's page
 * itself (US-1.6.7); the former page leads to it.
 */
export default createController(routes.items.edit, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const item = await findItemDetails(context.db, context.params.itemId)
      if (item === null || item.archived_at || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)
      const query = new URLSearchParams({ modifier: 'fiche' })
      const error = context.url.searchParams.get('erreur')
      if (error) query.set('erreur', error)
      return redirect(`${routes.items.show.href({ itemId: item.id })}?${query}`, 303)
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const { db, formData, session, photos: store } = context
      const item = await findItemDetails(db, context.params.itemId)
      if (item === null || item.archived_at || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)

      const parsed = parseForm(itemSheetSchema, formData)
      const categoryIds = new Set((await listCategories(db)).map((c) => c.id))
      const errors: FieldErrors = parsed.ok ? {} : { ...parsed.errors }
      if (parsed.ok && !categoryIds.has(parsed.value.categoryId)) {
        errors.categoryId = 'Catégorie inconnue.'
      }
      // US-0.10.3: a reference names one object of its owner, archived ones included.
      const owner = item.owner_collectif_id
        ? { collectifId: item.owner_collectif_id }
        : { userId: item.owner_user_id ?? '' }
      if (parsed.ok && parsed.value.ref !== item.ref) {
        // Checked before uniqueness, so editing a deposit never tells which references are used.
        if (!canSetItemRef(actor, owner)) errors.ref = refOwnerOnlyMessage
        else if (
          parsed.value.ref !== null &&
          (await refTaken(db, owner, parsed.value.ref, item.id))
        ) {
          errors.ref = refTakenMessage
        }
      }
      // Before decoding the file, which costs the most.
      if (store && sentPhoto(formData)) {
        const limit = await hitPhotoUpload(db, context.settings, actor.id)
        if (!limit.allowed) return tooManyRequests(context, limit.retryAfterSeconds)
      }
      const photoChange = store ? await readPhotoChange(formData) : null
      if (typeof photoChange === 'string') errors.photo = photoChange
      const redisplay = () => {
        // A browser never sends a chosen file back to its field.
        if (store && sentPhoto(formData)) errors.photo ??= 'Choisissez de nouveau la photo.'
        return renderItemPage(context, actor, item, { values: submittedSheet(formData), errors })
      }
      if (!parsed.ok || typeof photoChange === 'string' || Object.keys(errors).length > 0) {
        return redisplay()
      }

      const photoKey = store ? await storePhotoFiles(store, item.id, photoChange) : null
      const saved = await db
        .transaction(async (tx) => {
          const current = await findItemById(tx, item.id)
          if (current === null) return
          await applyPhotoChange(tx, actor.id, item.id, photoChange, photoKey)
          const changed = await updateItemFields(tx, current, {
            ...parsed.value,
            // Its pieces list changes these; the serial number of a single piece shows here.
            quantity: current.quantity,
            condition: current.condition,
            serialNumber:
              current.quantity === 1 && formData.has('serialNumber')
                ? parsed.value.serialNumber
                : current.serial_number,
          })
          if (changed.length === 0) return
          // Field names only: the values may be free text typed by a person (ADR 0010).
          await logAction(tx, {
            actorId: actor.id,
            action: 'item.updated',
            entity: 'item',
            entityId: item.id,
            payload: { fields: changed.join(',') },
          })
        })
        .then(
          () => true,
          async (error: unknown) => {
            // The photo's row was not written: its files would be orphans.
            if (store && photoKey) await removePhotoFiles(store.files, photoKey)
            // Another request took the reference meanwhile: same message as the check above.
            if (!isRefConflict(error)) throw error
            errors.ref = refTakenMessage
            return false
          },
        )
      if (!saved) return redisplay()
      session.flash('notice', 'Modifications enregistrées.')
      const show = routes.items.show.href({ itemId: item.id })
      // A pieces form was asked for while editing: the sheet is saved, then it opens (US-1.6.8).
      const next = new URLSearchParams(formValue(formData, 'suite'))
      const action = next.get('action')
      if (action === null) return redirect(show, 303)
      const query = new URLSearchParams({ action })
      const row = next.get('exemplaire')
      if (row !== null) query.set('exemplaire', row)
      return redirect(`${show}?${query}#exemplaire`, 303)
    },
  },
})
