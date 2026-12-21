// An item's photo as its edit form sends it (US-0.12.1, ADR 0041): read first, stored with the rest.
import type { Database } from 'remix/data-table'

import { logAction } from '../../data/audit-log.ts'
import { removeItemPhoto, setItemPhoto } from '../../data/photos.ts'
import {
  maxPhotoUploadBytes,
  PhotoRejected,
  type ProcessedPhoto,
  processPhoto,
} from '../../photos/images.ts'
import { newPhotoKey, type PhotoStore, savePhotoFiles } from '../../photos/store.ts'
import { formValue } from '../../validation.ts'

/** The size limit as the form says it. */
export const photoMegabytes = Math.round(maxPhotoUploadBytes / (1024 * 1024))

/** What the form asks for the photo: a new one, none, or no change (null). */
export type PhotoChange = { upload: ProcessedPhoto } | { remove: true } | null

/** The file of the form, when one was chosen: an empty file field sends an empty file. */
export function sentPhoto(formData: FormData): File | null {
  const file = formData.get('photo')
  return file instanceof File && file.size > 0 ? file : null
}

/** Reads the photo part of the form; a string says why the file is refused. */
export async function readPhotoChange(formData: FormData): Promise<PhotoChange | string> {
  const file = sentPhoto(formData)
  if (file === null) return formValue(formData, 'photoRemove') === '1' ? { remove: true } : null
  try {
    return { upload: await processPhoto(file) }
  } catch (error) {
    if (!(error instanceof PhotoRejected)) throw error
    return error.message
  }
}

/** Stores a new photo's files, before the transaction that names them; returns their key. */
export async function storePhotoFiles(
  store: PhotoStore,
  itemId: string,
  change: PhotoChange,
): Promise<string | null> {
  if (change === null || !('upload' in change)) return null
  const key = newPhotoKey(itemId)
  await savePhotoFiles(store.files, key, change.upload)
  return key
}

/**
 * Records the change, inside the form's transaction, and logs it. A replaced or removed photo's
 * files are queued by a trigger; the sweep deletes them. Returns whether anything changed.
 */
export async function applyPhotoChange(
  tx: Database,
  actorId: string,
  itemId: string,
  change: PhotoChange,
  storageKey: string | null,
): Promise<boolean> {
  const log = (action: string) =>
    logAction(tx, { actorId, action, entity: 'item', entityId: itemId })
  if (change === null) return false
  if ('remove' in change) {
    const removed = await removeItemPhoto(tx, itemId)
    if (removed) await log('photo.removed')
    return removed
  }
  if (storageKey === null) return false
  const replaced = await setItemPhoto(tx, {
    itemId,
    storageKey,
    width: change.upload.width,
    height: change.upload.height,
    bytes: change.upload.bytes,
    createdBy: actorId,
  })
  await log(replaced ? 'photo.replaced' : 'photo.added')
  return true
}
