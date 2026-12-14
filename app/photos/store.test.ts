// Photo URLs are signed for about an hour (ADR 0041): the page checked the right to see the item.
import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import { derivePhotoUrlSecret, newPhotoKey, signedPhotoUrl, verifyPhotoUrl } from './store.ts'

const secret = derivePhotoUrlSecret('session-secret-session-secret-session')
const key = newPhotoKey('8f0e7a1c-1d2b-4c3d-9e8f-0a1b2c3d4e5f')

function parts(url: string) {
  const parsed = new URL(url, 'http://app.test')
  return { exp: parsed.searchParams.get('exp'), sig: parsed.searchParams.get('sig') }
}

describe('signed photo URLs (ADR 0041)', () => {
  const now = new Date('2026-12-14T10:20:00Z')

  it('points at the photo route and verifies for one to two hours', () => {
    const url = signedPhotoUrl(secret, key, 'large', now)
    assert.match(url, new RegExp(`^/photos/${key}/large\\?exp=\\d+&sig=[\\w-]+$`))
    const { exp, sig } = parts(url)

    assert.equal(verifyPhotoUrl(secret, key, 'large', exp, sig, now), true)
    assert.equal(
      verifyPhotoUrl(secret, key, 'large', exp, sig, new Date('2026-12-14T11:59:00Z')),
      true,
    )
    assert.equal(
      verifyPhotoUrl(secret, key, 'large', exp, sig, new Date('2026-12-14T12:00:00Z')),
      false,
    )
  })

  it('stays the same URL within the hour, so browsers keep their copy', () => {
    assert.equal(
      signedPhotoUrl(secret, key, 'small', now),
      signedPhotoUrl(secret, key, 'small', new Date('2026-12-14T10:59:59Z')),
    )
  })

  it('refuses another photo, another size, a changed expiry or another secret', () => {
    const { exp, sig } = parts(signedPhotoUrl(secret, key, 'large', now))
    const other = newPhotoKey('8f0e7a1c-1d2b-4c3d-9e8f-0a1b2c3d4e5f')

    assert.equal(verifyPhotoUrl(secret, other, 'large', exp, sig, now), false)
    assert.equal(verifyPhotoUrl(secret, key, 'small', exp, sig, now), false)
    assert.equal(verifyPhotoUrl(secret, key, 'large', String(Number(exp) + 3600), sig, now), false)
    assert.equal(
      verifyPhotoUrl(derivePhotoUrlSecret('x'.repeat(40)), key, 'large', exp, sig, now),
      false,
    )
    assert.equal(verifyPhotoUrl(secret, key, 'large', null, sig, now), false)
    assert.equal(verifyPhotoUrl(secret, key, 'large', exp, 'bad', now), false)
  })

  it('derives a key that differs from the session secret', () => {
    assert.notEqual(secret, 'session-secret-session-secret-session')
  })
})
