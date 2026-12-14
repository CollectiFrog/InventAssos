import type { Handle } from 'remix/component'
import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { findItemDetails, type ItemDetails } from '../../../data/items.ts'
import { findItemPhoto, removeItemPhoto, setItemPhoto } from '../../../data/photos.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canChangeItem, canSeeItem } from '../../../permissions.ts'
import { maxPhotoUploadBytes, PhotoRejected, processPhoto } from '../../../photos/images.ts'
import {
  newPhotoKey,
  removePhotoFiles,
  savePhotoFiles,
  signedPhotoUrl,
} from '../../../photos/store.ts'
import { hitPhotoUpload } from '../../../rate-limits.ts'
import { routes } from '../../../routes.ts'
import { CsrfField } from '../../../ui/form.tsx'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { formValue } from '../../../validation.ts'
import { forbidden, notFound, requireUser, tooManyRequests } from '../../guards.tsx'
import { viewerOf } from '../../viewer.ts'

const megabytes = Math.round(maxPhotoUploadBytes / (1024 * 1024))

interface PhotoPageProps {
  viewer: Viewer
  csrfToken: string
  item: ItemDetails
  /** The current photo, signed for this page; null when the item has none. */
  photo: { url: string; width: number; height: number } | null
  /** False when this server stores no photos (no bucket configured). */
  enabled: boolean
  error?: string
}

/** An item's photo, and the form that adds, replaces or removes it (US-0.12.1). */
function PhotoPage(handle: Handle<PhotoPageProps>) {
  return () => {
    const { viewer, csrfToken, item, photo, enabled, error } = handle.props
    const action = routes.items.photo.action.href({ itemId: item.id })
    return (
      <Layout title={`Photo de ${item.name}`} viewer={viewer}>
        <h1>Photo de « {item.name} »</h1>
        <p class="status">
          <a href={routes.items.show.href({ itemId: item.id })}>Retour à l’objet</a>
        </p>
        {!enabled ? (
          <p class="notice">Les photos ne sont pas encore activées sur ce serveur.</p>
        ) : (
          <div class="stack">
            {photo ? (
              <figure class="item-photo">
                <img src={photo.url} width={photo.width} height={photo.height} alt={item.name} />
              </figure>
            ) : (
              <p>Cet objet n’a pas encore de photo.</p>
            )}
            <form method="post" action={action} encType="multipart/form-data" class="stack">
              <CsrfField token={csrfToken} />
              <input type="hidden" name="intent" value="upload" />
              <div class={error ? 'field field-invalid' : 'field'}>
                <label for="field-photo">{photo ? 'Nouvelle photo' : 'Photo'}</label>
                <p class="hint" id="field-photo-hint">
                  JPEG, PNG ou WebP, {megabytes} Mo au plus. Depuis un téléphone, vous pouvez la
                  prendre directement. La position GPS et les autres informations du fichier sont
                  retirées.
                </p>
                <input
                  id="field-photo"
                  name="photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                  aria-invalid={error ? 'true' : undefined}
                  aria-describedby={
                    error ? 'field-photo-hint field-photo-error' : 'field-photo-hint'
                  }
                />
                {error ? (
                  <p class="error" id="field-photo-error">
                    {error}
                  </p>
                ) : null}
              </div>
              <p>
                <button type="submit">{photo ? 'Remplacer la photo' : 'Ajouter la photo'}</button>
              </p>
            </form>
            {photo ? (
              <form method="post" action={action}>
                <CsrfField token={csrfToken} />
                <input type="hidden" name="intent" value="remove" />
                <button type="submit" class="secondary danger">
                  Retirer la photo
                </button>
              </form>
            ) : null}
          </div>
        )}
      </Layout>
    )
  }
}

async function render(
  context: AppContext,
  item: ItemDetails,
  extra: { error?: string; status?: number } = {},
) {
  const store = context.photos
  const current = store ? await findItemPhoto(context.db, item.id) : null
  return context.render(
    <PhotoPage
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      item={item}
      enabled={store !== null}
      photo={
        store && current
          ? {
              url: signedPhotoUrl(store.urlSecret, current.storageKey, 'large'),
              width: current.width,
              height: current.height,
            }
          : null
      }
      error={extra.error}
    />,
    { status: extra.status ?? 200 },
  )
}

/** Add, replace or remove an item's photo: whoever may change the item (US-0.12.1, ADR 0041). */
export default createController(routes.items.photo, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const item = await findItemDetails(context.db, context.params.itemId)
      if (item === null || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)
      const tooLarge = context.url.searchParams.get('erreur') === 'taille'
      return render(context, item, {
        error: tooLarge ? `La photo dépasse ${megabytes} Mo.` : undefined,
        status: tooLarge ? 413 : 200,
      })
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      const { db, formData, session, photos: store } = context
      const item = await findItemDetails(db, context.params.itemId)
      if (item === null || !canSeeItem(actor, item)) return notFound(context)
      if (!canChangeItem(actor, item)) return forbidden(context)
      if (store === null) return render(context, item, { status: 404 })
      const back = redirect(routes.items.show.href({ itemId: item.id }), 303)

      const intent = formValue(formData, 'intent')
      if (intent === 'remove') {
        // The trigger queues the file; the sweep deletes it from the bucket.
        const removed = await db.transaction(async (tx) => {
          const gone = await removeItemPhoto(tx, item.id)
          if (gone) {
            await logAction(tx, {
              actorId: actor.id,
              action: 'photo.removed',
              entity: 'item',
              entityId: item.id,
            })
          }
          return gone
        })
        if (removed) session.flash('notice', 'Photo retirée.')
        return back
      }
      if (intent !== 'upload') return forbidden(context)

      const limit = await hitPhotoUpload(db, context.settings, actor.id)
      if (!limit.allowed) return tooManyRequests(context, limit.retryAfterSeconds)
      const file = formData.get('photo')
      if (!(file instanceof File) || file.size === 0) {
        return render(context, item, { error: 'Choisissez une photo.', status: 400 })
      }
      let processed: Awaited<ReturnType<typeof processPhoto>>
      try {
        processed = await processPhoto(file)
      } catch (error) {
        if (!(error instanceof PhotoRejected)) throw error
        return render(context, item, { error: error.message, status: 400 })
      }

      const key = newPhotoKey(item.id)
      await savePhotoFiles(store.files, key, processed)
      try {
        const replaced = await db.transaction(async (tx) => {
          const wasReplaced = await setItemPhoto(tx, {
            itemId: item.id,
            storageKey: key,
            width: processed.width,
            height: processed.height,
            bytes: processed.bytes,
            createdBy: actor.id,
          })
          await logAction(tx, {
            actorId: actor.id,
            action: wasReplaced ? 'photo.replaced' : 'photo.added',
            entity: 'item',
            entityId: item.id,
          })
          return wasReplaced
        })
        session.flash('notice', replaced ? 'Photo remplacée.' : 'Photo ajoutée.')
      } catch (error) {
        // The row was not written: its files would be orphans.
        await removePhotoFiles(store.files, key)
        throw error
      }
      return back
    },
  },
})
