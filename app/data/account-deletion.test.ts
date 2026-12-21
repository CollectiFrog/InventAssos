// Edge cases of deleting an account (US-1.0.5), straight on the data module.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import { deleteAccount, findDeletionObstacles } from './account-deletion.ts'
import { setResponsible } from './members.ts'
import { setItemPhoto } from './photos.ts'

describe('account deletion, edge cases (US-1.0.5)', () => {
  let db: Database

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
  })
  after(async () => {
    await db.close()
  })

  async function world() {
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const max = await createActiveUser(db, 'Max', 'max@example.org')
    const frog = await createActiveCollectif(db, 'Frog', rita.id)
    await setResponsible(db, { userId: max.id, collectifId: frog.id, status: 'active' })
    const local = await createTestLocation(db, { collectifId: frog.id }, 'Local')
    const garage = await createTestLocation(db, { userId: max.id }, 'Garage de Max')
    return { rita, max, frog, local, garage }
  }

  it('keeps a model the person added in the catalogue, without its link to them', async () => {
    const { max } = await world()
    await db.exec(sql`
      insert into models (category_id, brand, model, created_by) values ('sound', 'Alto', 'TS212', ${max.id})
    `)
    await db.transaction((tx) => deleteAccount(tx, max.id, []))
    const left = await db.exec(sql`select created_by from models where model = 'TS212'`)
    assert.equal(left.rows?.length, 1)
    assert.equal(left.rows?.[0]?.created_by, null)
  })

  it('drops a label the collectif already uses when an item is given', async () => {
    const { rita, max, frog, local } = await world()
    const ours = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
    })
    const his = await createTestItem(db, {
      locationId: local.id,
      owner: { userId: max.id },
      createdBy: max.id,
    })
    await db.exec(
      sql`update item_units set label = 'LYRE-1' where item_id in (${ours.id}, ${his.id})`,
    )

    await db.transaction((tx) => deleteAccount(tx, max.id, [his.id]))
    const labels = await db.exec(sql`select label from item_units where item_id = ${his.id}`)
    assert.equal(labels.rows?.[0]?.label, null)
    const owner = await db.exec(sql`select owner_id from items where id = ${his.id}`)
    assert.equal(owner.rows?.[0]?.owner_id, frog.id)
  })

  it('keeps a place old pieces of others point to, emptied of name, address and notes', async () => {
    const { rita, max, frog, garage } = await world()
    const old = await createTestItem(db, {
      locationId: garage.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
    })
    await db.exec(sql`
      update item_units set retired_at = now(), retire_reason = 'lost' where item_id = ${old.id}
    `)
    assert.equal((await findDeletionObstacles(db, max.id)).othersAtMyPlaces.length, 0)

    await db.transaction((tx) => deleteAccount(tx, max.id, []))
    const place = await db.exec(
      sql`select name, address, notes from locations where id = ${garage.id}`,
    )
    assert.match(String(place.rows?.[0]?.name), /^Lieu supprimé /)
    assert.equal(place.rows?.[0]?.address, null)
    assert.equal(place.rows?.[0]?.notes, null)
  })

  it('queues the photos of deleted items for the bucket sweep', async () => {
    const { max, garage } = await world()
    const lamp = await createTestItem(db, {
      locationId: garage.id,
      owner: { userId: max.id },
      createdBy: max.id,
    })
    const key = `items/${lamp.id}/${crypto.randomUUID()}`
    await setItemPhoto(db, {
      itemId: lamp.id,
      storageKey: key,
      width: 1,
      height: 1,
      bytes: 1,
      createdBy: max.id,
    })

    await db.transaction((tx) => deleteAccount(tx, max.id, []))
    const queued = await db.exec(sql`select storage_key from storage_garbage`)
    assert.deepEqual(
      queued.rows?.map((row) => row.storage_key),
      [key],
    )
  })

  it('ignores a gift the person may not make', async () => {
    const { rita, max, frog, local } = await world()
    const theirs = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
    })
    const done = await db.transaction((tx) => deleteAccount(tx, max.id, [theirs.id]))
    assert.deepEqual(done.given, [])
  })
})
