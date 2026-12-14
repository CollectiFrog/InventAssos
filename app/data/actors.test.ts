// Actors (ADR 0040, migration 0021): one ID space for persons and collectifs, enforced in SQL.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import { findItemById } from './items.ts'
import { findLocationById } from './locations.ts'

describe('actors (US-0.11.1)', () => {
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

  async function kindOf(id: string): Promise<string | null> {
    const result = await db.exec(sql`select kind from actors where id = ${id}`)
    const kind = result.rows?.[0]?.kind
    return kind == null ? null : String(kind)
  }

  it('makes every account and every collectif an actor of its kind, with the same ID', async () => {
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const frog = await createActiveCollectif(db, 'Frog', rita.id)

    assert.equal(await kindOf(rita.id), 'person')
    assert.equal(await kindOf(frog.id), 'collectif')
  })

  it('splits the owner of an item and of a location by kind, from one owner_id', async () => {
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const frog = await createActiveCollectif(db, 'Frog', rita.id)
    const local = await createTestLocation(db, { collectifId: frog.id })
    const garage = await createTestLocation(db, { userId: rita.id }, 'Garage')
    const ofFrog = await createTestItem(db, {
      locationId: garage.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
    })
    const ofRita = await createTestItem(db, {
      locationId: local.id,
      owner: { userId: rita.id },
      createdBy: rita.id,
    })

    const item = await findItemById(db, ofFrog.id)
    assert.equal(item?.owner_id, frog.id)
    assert.equal(item?.owner_collectif_id, frog.id)
    assert.equal(item?.owner_user_id, null)
    assert.equal((await findItemById(db, ofRita.id))?.owner_user_id, rita.id)
    assert.equal((await findLocationById(db, local.id))?.collectif_id, frog.id)
    assert.equal((await findLocationById(db, garage.id))?.user_id, rita.id)
  })

  it('refuses two locations of one owner with the same name, case and accents ignored', async () => {
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    await createTestLocation(db, { userId: rita.id }, 'Cave à vin')

    await assert.rejects(createTestLocation(db, { userId: rita.id }, 'CAVE A VIN'))
    const sam = await createActiveUser(db, 'Sam', 'sam@example.org')
    await createTestLocation(db, { userId: sam.id }, 'Cave à vin')
  })

  it('refuses to delete an account that still owns items, as before', async () => {
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const garage = await createTestLocation(db, { userId: rita.id }, 'Garage')
    await createTestItem(db, {
      locationId: garage.id,
      owner: { userId: rita.id },
      createdBy: rita.id,
    })

    await assert.rejects(db.exec(sql`delete from users where id = ${rita.id}`))
    assert.equal(await kindOf(rita.id), 'person')
  })

  it('deletes the actor, and its locations, with an account that owns no item', async () => {
    const sam = await createActiveUser(db, 'Sam', 'sam@example.org')
    const garage = await createTestLocation(db, { userId: sam.id }, 'Garage')

    await db.exec(sql`delete from users where id = ${sam.id}`)

    assert.equal(await kindOf(sam.id), null)
    assert.equal(await findLocationById(db, garage.id), null)
  })
})
