import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp, type TestClient } from '../../../test/app.ts'
import { signIn } from '../../../test/auth.ts'
import { createActiveCollectif } from '../../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../../test/database.ts'
import { createTestItem } from '../../../test/items.ts'
import { createTestLocation } from '../../../test/locations.ts'
import { createActiveUser } from '../../../test/users.ts'
import { setItemTracking } from '../../data/availability.ts'
import { routes } from '../../routes.ts'

/** Item names under one heading of Mon matériel. */
function section(html: string, title: string): string[] {
  const part = html.split('<section ').find((s) => s.includes(`>${title} · `)) ?? ''
  return [...part.matchAll(/<strong>(.*?)<\/strong>/g)].map((m) => m[1] ?? '')
}

describe('Mon matériel: what is mine, then what I keep (US-0.7.3, US-1.6.3)', () => {
  let db: Database
  let app: TestApp
  let rita: TestClient
  let ritaId: string
  let frogId: string
  let garage: string
  let local: string

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const ritaUser = await createActiveUser(db, 'Rita', 'rita@example.org')
    const max = await createActiveUser(db, 'Max', 'max@example.org')
    await createActiveUser(db, 'Lou', 'lou@example.org')
    const frog = await createActiveCollectif(db, "Collecti'FROG", ritaUser.id)
    ritaId = ritaUser.id
    frogId = frog.id
    garage = (await createTestLocation(db, { userId: ritaId }, 'Garage de Rita')).id
    local = (await createTestLocation(db, { collectifId: frogId }, 'Local du FROG')).id
    const add = (
      name: string,
      locationId: string,
      owner: { userId: string } | { collectifId: string },
    ) => createTestItem(db, { locationId, owner, createdBy: ritaUser.id, name })
    await add('Perceuse de Rita', garage, { userId: ritaUser.id })
    await add('Barnum du FROG', garage, { collectifId: frog.id })
    await add('Ampli de Max', garage, { userId: max.id })
    await add('Scie de Rita au local', local, { userId: ritaUser.id })
    await add('Console du FROG au local', local, { collectifId: frog.id })
    app = createTestApp(db)
    rita = app.client()
    await signIn(app, rita, 'rita@example.org')
  })
  after(async () => {
    await db.close()
  })

  it('lists what is mine wherever it is, then what I keep, with whose it is', async () => {
    const html = (await rita.get(routes.items.index.href())).text
    assert.deepEqual(section(html, 'À moi'), ['Perceuse de Rita', 'Scie de Rita au local'])
    assert.deepEqual(section(html, 'Je garde pour d’autres'), ['Ampli de Max', 'Barnum du FROG'])
    assert.match(html, /Scie de Rita au local<.*?<span class="status">Local du FROG · Rennes</s)
    assert.match(html, /Ampli de Max<.*?<span class="status">Max</s)
    assert.doesNotMatch(html, /Console du FROG au local/)
  })

  it('counts only the pieces I keep, even when most are elsewhere', async () => {
    await createTestItem(db, {
      locationId: local,
      owner: { collectifId: frogId },
      createdBy: ritaId,
      name: 'Câbles du FROG',
      quantity: 5,
    })
    await db.exec(sql`
      update item_units set location_id = ${garage} where id in (
        select u.id from item_units u join items i on i.id = u.item_id
        where i.name = 'Câbles du FROG' limit 2
      )
    `)
    const html = (await rita.get(routes.items.index.href())).text
    assert.match(html, /Câbles du FROG<\/strong><\/a><span class="count"> × 2</)
  })

  it('lists in the agenda the same equipment as under « À moi »', async () => {
    const saw = (await db.exec(sql`select id from items where name = 'Scie de Rita au local'`))
      .rows?.[0]?.id
    await setItemTracking(db, String(saw), true)
    const agenda = (await rita.get(`${routes.items.index.href()}?vue=agenda`)).text
    assert.match(agenda, /Scie de Rita au local/)
  })

  it('offers to add equipment when there is nothing', async () => {
    const lou = app.client()
    await signIn(app, lou, 'lou@example.org')
    const html = (await lou.get(routes.items.index.href())).text
    assert.match(html, /Aucun matériel à vous, ni rangé chez vous/)
    assert.match(html, /<a href="\/materiel\/nouveau" class="button">Ajouter du matériel<\/a>/)
  })

  it('lists only my own locations in the Lieux tab', async () => {
    const html = (await rita.get(routes.locations.index.href())).text
    assert.match(html, /<strong>Garage de Rita<\/strong>/)
    assert.doesNotMatch(html, /<strong>Local du FROG<\/strong>/)
  })
})
