// Item photos are re-encoded, resized and stripped of every metadata field (US-0.12.1, ADR 0041).
import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'
import sharp from 'sharp'

import { phonePhoto } from '../../test/photos.ts'
import { PhotoRejected, processPhoto } from './images.ts'

describe('photo processing (US-0.12.1)', () => {
  it('makes two WebP variants that fit 1600 and 320 pixels', async () => {
    const photo = await processPhoto(await phonePhoto({ width: 4000, height: 3000 }))

    const large = await sharp(photo.large).metadata()
    const small = await sharp(photo.small).metadata()
    assert.equal(large.format, 'webp')
    assert.deepEqual([large.width, large.height], [1600, 1200])
    assert.deepEqual([small.width, small.height], [320, 240])
    assert.deepEqual([photo.width, photo.height], [1600, 1200])
    assert.equal(photo.bytes, photo.large.byteLength + photo.small.byteLength)
  })

  it('drops GPS and every other metadata field', async () => {
    const sent = await phonePhoto()
    assert.ok((await sharp(Buffer.from(await sent.arrayBuffer())).metadata()).exif)

    const photo = await processPhoto(sent)
    for (const variant of [photo.large, photo.small]) {
      const meta = await sharp(variant).metadata()
      assert.equal(meta.exif, undefined)
      assert.equal(meta.xmp, undefined)
      assert.equal(meta.icc, undefined)
      assert.equal(meta.orientation, undefined)
    }
  })

  it('turns the photo as the phone meant it before dropping the orientation tag', async () => {
    const photo = await processPhoto(await phonePhoto({ width: 1200, height: 800, orientation: 6 }))
    assert.deepEqual([photo.width, photo.height], [800, 1200])
  })

  it('never enlarges a small photo', async () => {
    const photo = await processPhoto(await phonePhoto({ width: 200, height: 100, format: 'png' }))
    assert.deepEqual([photo.width, photo.height], [200, 100])
  })

  it('refuses what is not a JPEG, PNG or WebP image, whatever its name says', async () => {
    await assert.rejects(
      processPhoto(new File(['%PDF-1.7 not a photo'], 'photo.jpg', { type: 'image/jpeg' })),
      PhotoRejected,
    )
    await assert.rejects(processPhoto(await phonePhoto({ format: 'gif' })), PhotoRejected)
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'
    await assert.rejects(
      processPhoto(new File([svg], 'x.png', { type: 'image/png' })),
      PhotoRejected,
    )
  })
})
