// Deleting one's account (US-1.0.5) and downloading one's data (US-1.0.4).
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
import { findItemById } from '../../../data/items.ts'
import { setResponsible } from '../../../data/members.ts'
import type { Collectif, Item, Location, User } from '../../../data/tables.ts'
import { findUserById } from '../../../data/users.ts'
import { routes } from '../../../routes.ts'

describe('delete my account, download my data (US-1.0.4, US-1.0.5)', () => {
  let db: Database
  let app: TestApp
  let rita: User
  let max: User
  let frog: Collectif
  let local: Location
  let garage: Location
  let maxClient: TestClient
  let ampAtFrog: Item
  let lampAtHome: Item

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    max = await createActiveUser(db, 'Max', 'max@example.org')
    frog = await createActiveCollectif(db, 'Frog', rita.id)
    await setResponsible(db, { userId: max.id, collectifId: frog.id, status: 'active' })
    // Rita stays responsible, so Max is not the last one.
    local = await createTestLocation(db, { collectifId: frog.id }, 'Local')
    garage = await createTestLocation(db, { userId: max.id }, 'Garage de Max')
    ampAtFrog = await createTestItem(db, {
      locationId: local.id,
      owner: { userId: max.id },
      createdBy: max.id,
      name: 'Ampli de Max',
      quantity: 2,
    })
    lampAtHome = await createTestItem(db, {
      locationId: garage.id,
      owner: { userId: max.id },
      createdBy: max.id,
      name: 'Lampe de Max',
    })
    app = createTestApp(db)
    maxClient = app.client()
    await signIn(app, maxClient, 'max@example.org')
  })
  after(async () => {
    await db.close()
  })

  const page = routes.account.deletion.index.href()
  const action = routes.account.deletion.action.href()

  async function deleteWith(fields: Record<string, string | string[]>) {
    const body = new FormData()
    for (const [name, value] of Object.entries(fields)) {
      for (const one of Array.isArray(value) ? value : [value]) body.append(name, one)
    }
    return maxClient.postForm(action, body, { csrfFrom: page })
  }

  it('offers the download, the items a collectif keeps, and a confirmation', async () => {
    const html = (await maxClient.get(page)).text
    assert.match(html, /Télécharger mes données/)
    assert.match(html, /Donner « Ampli de Max » \(× 2\) à\s*Frog/)
    assert.doesNotMatch(html, /Donner « Lampe de Max »/)
    assert.match(html, /1 objet non donné sera\s*supprimé/)
    assert.match(html, /Je comprends que la suppression est définitive/)
  })

  it('wants the confirmation box', async () => {
    const response = await deleteWith({})
    assert.equal(response.status, 400)
    assert.equal((await findUserById(db, max.id))?.status, 'active')
  })

  it('gives the chosen item, deletes the rest, erases the person and ends the session', async () => {
    const response = await deleteWith({ confirmer: 'oui', donner: ampAtFrog.id })
    assert.equal(response.status, 303)
    assert.equal(response.location, routes.account.deleted.href())

    const amp = await findItemById(db, ampAtFrog.id)
    assert.equal(amp?.owner_collectif_id, frog.id)
    assert.equal(amp?.quantity, 2)
    assert.equal(await findItemById(db, lampAtHome.id), null)
    const places = await db.exec(sql`select 1 from locations where id = ${garage.id}`)
    assert.equal(places.rows?.length, 0)

    const gone = await findUserById(db, max.id)
    assert.equal(gone?.status, 'deleted')
    assert.equal(gone?.name, 'Compte supprimé')
    assert.notEqual(gone?.email, 'max@example.org')
    assert.equal(gone?.phone, null)
    const sessions = await db.exec(sql`select 1 from sessions where user_id = ${max.id}`)
    assert.equal(sessions.rows?.length, 0)
    assert.match((await maxClient.get(routes.home.href())).text, /Se connecter/)

    const log = await db.exec(sql`
      select action from audit_log where action in ('item.given', 'account.deleted') order by action
    `)
    assert.deepEqual(
      log.rows?.map((row) => row.action),
      ['account.deleted', 'item.given'],
    )
    // The e-mail is free again: the person may come back later.
    const again = await app.client().post(routes.signUp.form.action.href(), {
      name: 'Max',
      email: 'max@example.org',
      age: 'oui',
    })
    assert.equal(again.status, 303)
  })

  it('refuses while the person is the last responsible, and says how to get out', async () => {
    await db.exec(sql`delete from collectif_members where user_id = ${rita.id}`)
    const html = (await maxClient.get(page)).text
    assert.match(html, /Vous êtes le dernier responsable de/)
    assert.match(html, /supprimé sous un mois/)
    assert.doesNotMatch(html, /name="confirmer"/)
    const response = await deleteWith({ confirmer: 'oui' })
    assert.equal(response.status, 409)
    assert.equal((await findUserById(db, max.id))?.status, 'active')
  })

  it('refuses while another owner’s equipment is kept at the person’s place', async () => {
    await createTestItem(db, {
      locationId: garage.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
      name: 'Pied du collectif',
    })
    const html = (await maxClient.get(page)).text
    assert.match(html, /« Pied du collectif » de Frog, à « Garage de Max »/)
    assert.equal((await deleteWith({ confirmer: 'oui' })).status, 409)
  })

  it('downloads the person’s own data, never another owner’s address', async () => {
    const response = await maxClient.post(routes.account.data.href(), {}, { csrfFrom: page })
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Content-Type') ?? '', /application\/json/)
    assert.match(response.headers.get('Content-Disposition') ?? '', /attachment/)
    const data = JSON.parse(response.text)
    assert.equal(data.account.email, 'max@example.org')
    assert.deepEqual(
      data.places.map((place: { name: string; address: string }) => [place.name, place.address]),
      [['Garage de Max', '12 rue Secrète']],
    )
    assert.deepEqual(
      data.items.map((item: { name: string }) => item.name),
      ['Ampli de Max', 'Lampe de Max'],
    )
    assert.doesNotMatch(response.text, /Rita|rita@example\.org/)
  })
})
