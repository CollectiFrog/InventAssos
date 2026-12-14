// The bucket follows the database (ADR 0041): queued files go, files no photo uses go after a day.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import type { FileStorage } from 'remix/file-storage'
import { createMemoryFileStorage } from 'remix/file-storage/memory'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import { removeItemPhoto, setItemPhoto } from '../data/photos.ts'
import type { Item } from '../data/tables.ts'
import { newPhotoKey, variantKey } from './store.ts'
import { sweepOrphanPhotos, sweepPhotoGarbage } from './sweep.ts'

describe('photo bucket sweeps (ADR 0041)', () => {
  let db: Database
  let files: FileStorage
  let item: Item
  let ritaId: string

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    files = createMemoryFileStorage()
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    ritaId = rita.id
    const frog = await createActiveCollectif(db, 'Frog', rita.id)
    const local = await createTestLocation(db, { collectifId: frog.id })
    item = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
    })
  })
  after(async () => {
    await db.close()
  })

  async function storeFiles(key: string): Promise<void> {
    for (const size of ['large', 'small'] as const) {
      await files.set(variantKey(key, size), new File(['x'], 'x.webp', { type: 'image/webp' }))
    }
  }
  async function attach(key: string): Promise<void> {
    await storeFiles(key)
    await setItemPhoto(db, {
      itemId: item.id,
      storageKey: key,
      width: 1,
      height: 1,
      bytes: 2,
      createdBy: ritaId,
    })
  }
  async function keys(): Promise<string[]> {
    return (await files.list({ prefix: 'items/' })).files.map((file) => file.key).sort()
  }

  it('deletes the files of a replaced photo, then of a removed one, and empties the queue', async () => {
    const first = newPhotoKey(item.id)
    const second = newPhotoKey(item.id)
    await attach(first)
    await attach(second)

    assert.equal(await sweepPhotoGarbage(db, files), 1)
    assert.deepEqual(
      await keys(),
      [variantKey(second, 'large'), variantKey(second, 'small')].sort(),
    )

    await removeItemPhoto(db, item.id)
    assert.equal(await sweepPhotoGarbage(db, files), 1)
    assert.deepEqual(await keys(), [])
    const left = await db.exec(sql`select count(*)::int as n from storage_garbage`)
    assert.equal(left.rows?.[0]?.n, 0)
  })

  it('deletes the files of a deleted item’s photo', async () => {
    await attach(newPhotoKey(item.id))
    await db.exec(sql`delete from items where id = ${item.id}`)

    assert.equal(await sweepPhotoGarbage(db, files), 1)
    assert.deepEqual(await keys(), [])
  })

  it('deletes files no photo uses once they are a day old, and keeps the rest', async () => {
    const used = newPhotoKey(item.id)
    const orphan = newPhotoKey(item.id)
    await attach(used)
    await storeFiles(orphan)

    assert.equal(await sweepOrphanPhotos(db, files, new Date()), 0)
    const tomorrow = new Date(Date.now() + 25 * 60 * 60 * 1000)
    assert.equal(await sweepOrphanPhotos(db, files, tomorrow), 2)
    assert.deepEqual(await keys(), [variantKey(used, 'large'), variantKey(used, 'small')].sort())
  })
})
