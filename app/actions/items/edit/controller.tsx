import type { Handle } from 'remix/component'
import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { listCategories } from '../../../data/categories.ts'
import {
  findItemById,
  findItemDetails,
  type ItemDetails,
  isRefConflict,
  refTaken,
  updateItemFields,
} from '../../../data/items.ts'
import { listCatalogueSuggestions } from '../../../data/models.ts'
import { findItemPhoto } from '../../../data/photos.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canChangeItem, canSeeItem, canSetItemRef } from '../../../permissions.ts'
import { removePhotoFiles, signedPhotoUrl } from '../../../photos/store.ts'
import { hitPhotoUpload } from '../../../rate-limits.ts'
import { routes } from '../../../routes.ts'
import { CsrfField, ErrorSummary, type FieldErrors, hasErrors } from '../../../ui/form.tsx'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { formValue, parseForm } from '../../../validation.ts'
import { forbidden, notFound, requireUser, tooManyRequests } from '../../guards.tsx'
import { viewerOf } from '../../viewer.ts'
import { ItemFields } from '../item-fields.tsx'
import {
  applyPhotoChange,
  photoMegabytes,
  readPhotoChange,
  sentPhoto,
  storePhotoFiles,
} from '../photo.ts'
import { PhotoFrame, type ShownPhoto } from '../photo-frame.tsx'
import {
  type ItemFormValues,
  itemFieldNames,
  itemFieldsSchema,
  refOwnerOnlyMessage,
  refTakenMessage,
  serialNumberQuantityMessage,
  serialNumberShared,
} from '../schema.ts'

/** The photo in the edit form (US-0.12.1): the current one, its replacement, or none. */
function PhotoField(handle: Handle<{ name: string; photo: ShownPhoto | null; error?: string }>) {
  return () => {
    const { name, photo, error } = handle.props
    return (
      <fieldset class="photo-field" id="photo">
        <legend>Photo</legend>
        {photo ? <PhotoFrame photo={photo} name={name} /> : null}
        <div class={error ? 'field field-invalid' : 'field'}>
          <label for="field-photo">{photo ? 'Remplacer la photo' : 'Ajouter une photo'}</label>
          <p class="hint" id="field-photo-hint">
            JPEG, PNG ou WebP, {photoMegabytes} Mo au plus. Depuis un téléphone, vous pouvez la
            prendre directement. La position GPS et les autres informations du fichier sont
            retirées.
          </p>
          <input
            id="field-photo"
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? 'field-photo-hint field-photo-error' : 'field-photo-hint'}
          />
          {error ? (
            <p class="error" id="field-photo-error">
              {error}
            </p>
          ) : null}
          {photo ? (
            <label class="check">
              <input type="checkbox" name="photoRemove" value="1" /> Retirer la photo
            </label>
          ) : null}
        </div>
      </fieldset>
    )
  }
}

/** Edit form of an item (US-0.5.3). */
function EditItemPage(
  handle: Handle<{
    viewer: Viewer
    csrfToken: string
    item: ItemDetails
    values: ItemFormValues
    errors?: FieldErrors
    categories: { value: string; label: string }[]
    catalogue?: { brands: string[]; models: string[] }
    /** Its photo, null when it has none; undefined when this server stores no photos. */
    photo?: ShownPhoto | null
  }>,
) {
  return () => {
    const {
      viewer,
      csrfToken,
      item,
      values,
      errors = {},
      categories,
      catalogue,
      photo,
    } = handle.props
    return (
      <Layout invalid={hasErrors(errors)} title={`Modifier ${item.name}`} viewer={viewer}>
        <h1>Modifier « {item.name} »</h1>
        <ErrorSummary errors={errors} />
        <form
          method="post"
          action={routes.items.edit.action.href({ itemId: item.id })}
          encType="multipart/form-data"
          class="stack form-wide"
        >
          <CsrfField token={csrfToken} />
          <ItemFields
            values={values}
            errors={errors}
            categories={categories}
            catalogue={catalogue}
          />
          {photo === undefined ? null : (
            <PhotoField name={item.name} photo={photo} error={errors.photo} />
          )}
          <div class="actions form-footer">
            <button type="submit">Enregistrer</button>
            <a class="button secondary" href={routes.items.show.href({ itemId: item.id })}>
              Annuler
            </a>
          </div>
        </form>
      </Layout>
    )
  }
}

function valuesOf(item: ItemDetails): ItemFormValues {
  return {
    name: item.name,
    categoryId: item.category_id,
    quantity: String(item.quantity),
    brand: item.brand ?? '',
    model: item.model ?? '',
    serialNumber: item.serial_number ?? '',
    ref: item.ref ?? '',
    condition: item.condition ?? '',
    replacementValue:
      item.replacement_value === null ? '' : String(item.replacement_value).replace('.', ','),
    description: item.description ?? '',
  }
}

async function render(
  context: AppContext,
  item: ItemDetails,
  values: ItemFormValues,
  errors?: FieldErrors,
) {
  const store = context.photos
  const stored = store ? await findItemPhoto(context.db, item.id) : null
  const categories = (await listCategories(context.db)).map((c) => ({ value: c.id, label: c.name }))
  return context.render(
    <EditItemPage
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      item={item}
      values={values}
      errors={errors}
      categories={categories}
      catalogue={await listCatalogueSuggestions(context.db)}
      photo={
        // A photo hidden after a report shows to the staff only (US-1.0.8), but can be replaced.
        store
          ? stored && !stored.hidden
            ? {
                url: signedPhotoUrl(store.urlSecret, stored.storageKey, 'large'),
                width: stored.width,
                height: stored.height,
              }
            : null
          : undefined
      }
    />,
    { status: errors ? 400 : 200 },
  )
}

/** Edit an item: its owner or the manager of its location (US-0.5.3). */
export default createController(routes.items.edit, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const item = await findItemDetails(context.db, context.params.itemId)
      if (item === null || item.archived_at || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)
      const tooLarge = context.url.searchParams.get('erreur') === 'taille'
      return render(
        context,
        item,
        valuesOf(item),
        tooLarge
          ? { photo: `La photo dépasse ${photoMegabytes} Mo : rien n’a été enregistré.` }
          : undefined,
      )
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const { db, formData, session, photos: store } = context
      const item = await findItemDetails(db, context.params.itemId)
      if (item === null || item.archived_at || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)

      const parsed = parseForm(itemFieldsSchema, formData)
      const categoryIds = new Set((await listCategories(db)).map((c) => c.id))
      const errors: FieldErrors = parsed.ok ? {} : { ...parsed.errors }
      if (parsed.ok && !categoryIds.has(parsed.value.categoryId)) {
        errors.categoryId = 'Catégorie inconnue.'
      }
      if (parsed.ok && serialNumberShared(parsed.value)) {
        errors.serialNumber = serialNumberQuantityMessage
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
        const values = Object.fromEntries(itemFieldNames.map((n) => [n, formValue(formData, n)]))
        return render(context, item, values as ItemFormValues, errors)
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
          const changed = await updateItemFields(tx, current, parsed.value)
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
      return redirect(routes.items.show.href({ itemId: item.id }), 303)
    },
  },
})
