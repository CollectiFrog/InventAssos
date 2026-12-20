import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'
import sharp from 'sharp'

import { createTestApp, type TestApp, type TestClient } from '../../../../test/app.ts'
import { signIn } from '../../../../test/auth.ts'
import { createActiveCollectif } from '../../../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../../../test/database.ts'
import { createTestItem } from '../../../../test/items.ts'
import { createTestLocation } from '../../../../test/locations.ts'
import { phonePhoto } from '../../../../test/photos.ts'
import { createActiveUser } from '../../../../test/users.ts'
import { findItemPhoto, setPhotoHidden } from '../../../data/photos.ts'
import type { Item } from '../../../data/tables.ts'
import { routes } from '../../../routes.ts'

describe('item photo (US-0.12.1)', () => {
  let db: Database
  let app: TestApp
  let rita: TestClient
  let item: Item
  let frogSlug: string

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const ritaUser = await createActiveUser(db, 'Rita', 'rita@example.org')
    await createActiveUser(db, 'Zoé', 'zoe@example.org')
    const frog = await createActiveCollectif(db, 'Frog', ritaUser.id)
    frogSlug = frog.slug
    const local = await createTestLocation(db, { collectifId: frog.id }, 'Local')
    item = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: ritaUser.id,
      name: 'Console',
    })
    await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: ritaUser.id,
      name: 'Barnum',
    })
    app = createTestApp(db)
    rita = app.client()
    await signIn(app, rita, 'rita@example.org')
  })
  after(async () => {
    await db.close()
  })

  const page = () => routes.items.photo.index.href({ itemId: item.id })
  const action = () => routes.items.photo.action.href({ itemId: item.id })

  async function upload(client: TestClient, file: File) {
    const body = new FormData()
    body.set('intent', 'upload')
    body.set('photo', file)
    return client.postForm(action(), body, { csrfFrom: page() })
  }

  function imageUrl(html: string): string {
    const src = /<img src="([^"]+)"/.exec(html)?.[1]
    assert.ok(src, 'the page shows an image')
    return src.replaceAll('&amp;', '&')
  }

  it('adds a photo, shows it on the item page, and serves it without metadata', async () => {
    const itemPage = await rita.get(routes.items.show.href({ itemId: item.id }))
    assert.match(itemPage.text, /Ajouter une photo/)

    const response = await upload(rita, await phonePhoto())
    assert.equal(response.status, 303)
    assert.equal(response.location, routes.items.show.href({ itemId: item.id }))

    const html = (await rita.get(routes.items.show.href({ itemId: item.id }))).text
    assert.match(html, /Photo ajoutée\./)
    assert.match(html, /Changer la photo/)
    const served = await rita.get(imageUrl(html))
    assert.equal(served.status, 200)
    assert.equal(served.headers.get('Content-Type'), 'image/webp')
    assert.equal(served.headers.get('Cache-Control'), 'private, max-age=3600')
    const meta = await sharp(served.bytes).metadata()
    assert.equal(meta.width, 1600)
    assert.equal(meta.exif, undefined)

    const history = await db.exec(sql`select action from audit_log where action like 'photo.%'`)
    assert.deepEqual(
      history.rows?.map((row) => row.action),
      ['photo.added'],
    )
  })

  it('replaces the photo under a new key, and queues the old files', async () => {
    await upload(rita, await phonePhoto())
    const first = await findItemPhoto(db, item.id)
    await upload(rita, await phonePhoto({ format: 'png', width: 800, height: 800 }))
    const second = await findItemPhoto(db, item.id)

    assert.notEqual(first?.storageKey, second?.storageKey)
    assert.deepEqual([second?.width, second?.height], [800, 800])
    const queued = await db.exec(sql`select storage_key from storage_garbage`)
    assert.deepEqual(
      queued.rows?.map((row) => row.storage_key),
      [first?.storageKey],
    )
  })

  it('removes the photo', async () => {
    await upload(rita, await phonePhoto())
    const response = await rita.post(action(), { intent: 'remove' }, { csrfFrom: page() })
    assert.equal(response.status, 303)
    assert.equal(await findItemPhoto(db, item.id), null)
    const html = (await rita.get(routes.items.show.href({ itemId: item.id }))).text
    assert.match(html, /Photo retirée\./)
  })

  it('refuses a file that is not a photo, and explains why', async () => {
    const response = await upload(rita, new File(['hello'], 'photo.jpg', { type: 'image/jpeg' }))
    assert.equal(response.status, 400)
    assert.match(response.text, /Ce fichier n’est pas une image lisible\./)
    assert.equal(await findItemPhoto(db, item.id), null)
  })

  it('sends a photo over 10 MB back to the page with an explanation', async () => {
    const body = new FormData()
    body.set('intent', 'upload')
    body.set(
      'photo',
      new File([new Uint8Array(11 * 1024 * 1024)], 'big.jpg', { type: 'image/jpeg' }),
    )
    const response = await rita.postForm(action(), body, { csrfFrom: page() })
    assert.equal(response.status, 303)
    assert.equal(response.location, `${action()}?erreur=taille`)
    const explained = await rita.get(response.location ?? '')
    assert.equal(explained.status, 413)
    assert.match(explained.text, /La photo dépasse 10 Mo\./)
  })

  it('lets only those who may change the item manage its photo', async () => {
    const zoe = app.client()
    await signIn(app, zoe, 'zoe@example.org')
    assert.equal((await zoe.get(page())).status, 404)
    assert.equal((await upload(zoe, await phonePhoto())).status, 404)
    assert.equal(await findItemPhoto(db, item.id), null)
  })

  it('refuses to change the photo of an archived item, which no longer changes', async () => {
    await db.exec(sql`
      update items set archived_at = now(), archive_reason = 'other' where id = ${item.id}
    `)
    assert.equal((await rita.get(page())).status, 403)
    assert.equal((await upload(rita, await phonePhoto())).status, 403)
  })

  it('serves nothing without a valid signature', async () => {
    await upload(rita, await phonePhoto())
    const html = (await rita.get(routes.items.show.href({ itemId: item.id }))).text
    const url = new URL(imageUrl(html), 'http://x')

    const stranger = app.client()
    assert.equal((await stranger.get(`${url.pathname}${url.search}`)).status, 200)
    assert.equal((await stranger.get(url.pathname)).status, 404)
    url.searchParams.set('sig', 'forged')
    assert.equal((await stranger.get(`${url.pathname}${url.search}`)).status, 404)
    const otherSize = url.pathname.replace('/large', '/small')
    assert.equal(
      (await stranger.get(`${otherSize}?${new URL(imageUrl(html), 'http://x').searchParams}`))
        .status,
      404,
    )
  })

  it('says photos are off when the server has no bucket', async () => {
    const off = createTestApp(db, { photos: null })
    const client = off.client()
    await signIn(off, client, 'rita@example.org')
    assert.doesNotMatch(
      (await client.get(routes.items.show.href({ itemId: item.id }))).text,
      /photo/i,
    )
    assert.match((await client.get(page())).text, /Les photos ne sont pas encore activées/)
  })

  it('shows the small photo on grid cards, a placeholder without one, and none in the list', async () => {
    await upload(rita, await phonePhoto())
    const collectifPage = routes.collectifs.show.href({ slug: frogSlug })

    const grid = (await rita.get(`${collectifPage}?vue=grille`)).text
    assert.equal(grid.match(/<li class="card item-card">/g)?.length, 2)
    const thumbnails = [...grid.matchAll(/<img src="([^"]+)" alt=""/g)].map((m) => m[1])
    assert.equal(thumbnails.length, 1)
    assert.match(thumbnails[0] ?? '', /\/small\?exp=/)
    assert.equal(grid.match(/item-thumb item-thumb-empty/g)?.length, 1)
    const served = await app.client().get((thumbnails[0] ?? '').replaceAll('&amp;', '&'))
    assert.equal(served.status, 200)

    const inventory = (await rita.get(`${routes.inventory.index.href()}?vue=grille`)).text
    assert.match(inventory, /<img src="[^"]+\/small\?exp=/)

    const list = (await rita.get(collectifPage)).text
    assert.doesNotMatch(list, /item-thumb/)
  })

  it('leaves a hidden photo out of the grid, and the placeholders out when photos are off', async () => {
    await upload(rita, await phonePhoto())
    await setPhotoHidden(db, item.id, true)
    const gridUrl = `${routes.collectifs.show.href({ slug: frogSlug })}?vue=grille`
    const grid = (await rita.get(gridUrl)).text
    assert.doesNotMatch(grid, /<img src="[^"]+\/small/)
    assert.equal(grid.match(/item-thumb-empty/g)?.length, 2)

    const off = createTestApp(db, { photos: null })
    const client = off.client()
    await signIn(off, client, 'rita@example.org')
    const plain = (await client.get(gridUrl)).text
    assert.equal(plain.match(/<li class="card">/g)?.length, 2)
    assert.doesNotMatch(plain, /item-thumb/)
  })
})
