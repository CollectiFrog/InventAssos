// Staff consultations are traced (US-1.0.7): an admin or moderator opening a page they could not
// open as an ordinary user leaves an ID-only `staff.viewed` entry; their own collectifs leave none.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp, type TestClient } from '../../test/app.ts'
import { signIn } from '../../test/auth.ts'
import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import type { Collectif, Item, Location, User } from '../data/tables.ts'
import { routes } from '../routes.ts'

describe('staff consultations are traced (US-1.0.7)', () => {
  let db: Database
  let app: TestApp
  let ada: User
  let rita: User
  let frog: Collectif
  let toad: Collectif
  let garage: Location
  let speaker: Item

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    ada = await createActiveUser(db, 'Ada', 'ada@example.org')
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    await createActiveUser(db, 'Mo', 'mo@example.org')
    await db.exec(sql`update users set role = 'moderator' where email = 'mo@example.org'`)
    frog = await createActiveCollectif(db, 'Frog', rita.id)
    toad = await createActiveCollectif(db, 'Toad', ada.id)
    garage = await createTestLocation(db, { collectifId: frog.id }, 'Garage')
    speaker = await createTestItem(db, {
      locationId: garage.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
      name: 'Enceinte',
    })
    app = createTestApp(db, { adminEmails: ['ada@example.org'] })
  })
  after(async () => {
    await db.close()
  })

  async function client(email: string): Promise<TestClient> {
    const signedIn = app.client()
    await signIn(app, signedIn, email)
    return signedIn
  }

  async function traces() {
    const result = await db.exec(sql`
      select actor_id, entity, entity_id, payload::text as payload from audit_log
      where action = 'staff.viewed' order by entity
    `)
    return (result.rows ?? []).map((row) => ({
      actor: String(row.actor_id),
      entity: String(row.entity),
      id: String(row.entity_id),
      payload: String(row.payload),
    }))
  }

  it("traces an admin's visit to another collectif's item, collectif and place, by ID only", async () => {
    const admin = await client('ada@example.org')
    assert.equal((await admin.get(routes.items.show.href({ itemId: speaker.id }))).status, 200)
    assert.equal((await admin.get(routes.collectifs.show.href({ slug: frog.slug }))).status, 200)
    assert.equal(
      (await admin.get(routes.locations.show.href({ locationId: garage.id }))).status,
      200,
    )
    assert.deepEqual(await traces(), [
      { actor: ada.id, entity: 'collectif', id: frog.id, payload: '{}' },
      { actor: ada.id, entity: 'item', id: speaker.id, payload: '{}' },
      { actor: ada.id, entity: 'location', id: garage.id, payload: '{}' },
    ])
  })

  it("traces a moderator's visit too", async () => {
    const moderator = await client('mo@example.org')
    await moderator.get(routes.items.show.href({ itemId: speaker.id }))
    assert.deepEqual(
      (await traces()).map((trace) => trace.entity),
      ['item'],
    )
  })

  it('leaves no trace in the staff member’s own collectif, nor for an ordinary member', async () => {
    const admin = await client('ada@example.org')
    await admin.get(routes.collectifs.show.href({ slug: toad.slug }))
    const member = await client('rita@example.org')
    await member.get(routes.items.show.href({ itemId: speaker.id }))
    await member.get(routes.collectifs.show.href({ slug: frog.slug }))
    await member.get(routes.locations.show.href({ locationId: garage.id }))
    assert.deepEqual(await traces(), [])
  })
})
