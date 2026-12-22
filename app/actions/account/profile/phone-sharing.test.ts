// Phones shown by choice (US-1.0.3): nothing is shown until its person, or a collectif's
// responsible, switches sharing on; the date it starts is kept as the proof of consent.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp, type TestClient } from '../../../../test/app.ts'
import { signIn } from '../../../../test/auth.ts'
import { createActiveCollectif } from '../../../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../../../test/database.ts'
import { createTestItem } from '../../../../test/items.ts'
import { createTestLocation } from '../../../../test/locations.ts'
import { createActiveUser } from '../../../../test/users.ts'
import { findCollectifById } from '../../../data/collectifs.ts'
import { setResponsible } from '../../../data/members.ts'
import type { Collectif, Item, User } from '../../../data/tables.ts'
import { findUserById } from '../../../data/users.ts'
import { routes } from '../../../routes.ts'

describe('phones shown by choice (US-1.0.3)', () => {
  let db: Database
  let app: TestApp
  let rita: User
  let max: User
  let frog: Collectif
  let ritaClient: TestClient
  let maxClient: TestClient
  let maxsItem: Item

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    max = await createActiveUser(db, 'Max', 'max@example.org')
    frog = await createActiveCollectif(db, 'Frog', rita.id)
    await setResponsible(db, { userId: max.id, collectifId: frog.id, status: 'active' })
    const garage = await createTestLocation(db, { userId: max.id }, 'Garage')
    maxsItem = await createTestItem(db, {
      locationId: garage.id,
      owner: { userId: max.id },
      createdBy: max.id,
      name: 'Enceinte',
    })
    app = createTestApp(db)
    ritaClient = app.client()
    maxClient = app.client()
    await signIn(app, ritaClient, 'rita@example.org')
    await signIn(app, maxClient, 'max@example.org')
  })
  after(async () => {
    await db.close()
  })

  const profile = routes.account.profile.action.href()
  const itemPage = () => routes.items.show.href({ itemId: maxsItem.id })
  const personPage = () => routes.people.show.href({ userId: max.id })

  it('keeps a saved phone hidden until its person shares it, and hides it again on demand', async () => {
    await maxClient.post(profile, { phone: '06 11 22 33 44' })
    assert.doesNotMatch((await ritaClient.get(itemPage())).text, /06 11 22 33 44/)
    assert.doesNotMatch((await ritaClient.get(personPage())).text, /06 11 22 33 44/)
    assert.match(
      (await maxClient.get(routes.account.profile.index.href())).text,
      /Montrer à mes collectifs/,
    )

    await maxClient.post(profile, { intent: 'partage', partager: 'oui' })
    const sharedAt = (await findUserById(db, max.id))?.phone_shared_at
    assert.ok(sharedAt, 'the date of consent is kept')
    assert.match((await ritaClient.get(itemPage())).text, /06 11 22 33 44/)
    assert.match((await ritaClient.get(personPage())).text, /06 11 22 33 44/)
    assert.match(
      (await maxClient.get(routes.account.profile.index.href())).text,
      /Par mes collectifs/,
    )

    await maxClient.post(profile, { intent: 'partage', partager: 'non' })
    assert.equal((await findUserById(db, max.id))?.phone_shared_at, null)
    assert.doesNotMatch((await ritaClient.get(itemPage())).text, /06 11 22 33 44/)
  })

  it('stops sharing when the phone is emptied, and shares nothing without a phone', async () => {
    await maxClient.post(profile, { intent: 'partage', partager: 'oui' })
    assert.equal((await findUserById(db, max.id))?.phone_shared_at, null)

    await maxClient.post(profile, { phone: '06 11 22 33 44' })
    await maxClient.post(profile, { intent: 'partage', partager: 'oui' })
    await maxClient.post(profile, { phone: '' })
    assert.equal((await findUserById(db, max.id))?.phone_shared_at, null)
  })

  it("shows a collectif's contact phone only when its responsible shares it", async () => {
    const edit = routes.collectifs.edit.action.href({ slug: frog.slug })
    const members = () => maxClient.get(routes.collectifs.people.href({ slug: frog.slug }))
    const fields = { name: 'Frog', city: 'Rennes', description: '', contactPhone: '02 99 00 00 00' }

    await ritaClient.post(edit, fields)
    assert.doesNotMatch((await members()).text, /02 99 00 00 00/)
    assert.match((await members()).text, /non partagé/)

    await ritaClient.post(edit, { ...fields, contactPhoneShared: 'oui' })
    const shared = (await findCollectifById(db, frog.id))?.contact_phone_shared_at
    assert.ok(shared)
    assert.match((await members()).text, /02 99 00 00 00/)

    // Saved again while shared: the date of consent stays the first one.
    await ritaClient.post(edit, { ...fields, contactPhoneShared: 'oui' })
    const again = await db.exec(
      sql`select contact_phone_shared_at as at from collectifs where id = ${frog.id}`,
    )
    assert.equal(String(again.rows?.[0]?.at), String(shared))

    await ritaClient.post(edit, fields)
    assert.doesNotMatch((await members()).text, /02 99 00 00 00/)
  })
})
