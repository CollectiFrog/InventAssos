import { createFileResponse } from 'remix/response/file'
import { createController } from 'remix/router'

import { isUuid } from '../../data/ids.ts'
import { isPhotoSize, variantKey, verifyPhotoUrl } from '../../photos/store.ts'
import { routes } from '../../routes.ts'

function missing(): Response {
  return new Response('Photo introuvable.', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}

/**
 * Streams a photo variant from the bucket (ADR 0041). The page that rendered the URL checked who may
 * see the item; the signature proves it did, for about an hour. No session, no database query.
 */
export default createController(routes.photos, {
  actions: {
    async show(context) {
      const store = context.photos
      const { itemId, photoId, size } = context.params
      if (store === null || !isUuid(itemId) || !isUuid(photoId) || !isPhotoSize(size))
        return missing()
      const key = `items/${itemId}/${photoId}`
      const query = context.url.searchParams
      if (!verifyPhotoUrl(store.urlSecret, key, size, query.get('exp'), query.get('sig'))) {
        return missing()
      }
      const file = await store.files.get(variantKey(key, size))
      if (file === null) return missing()
      // The key never changes once written: a browser may keep its copy as long as the URL lives.
      return createFileResponse(file, context.request, { cacheControl: 'private, max-age=3600' })
    },
  },
})
