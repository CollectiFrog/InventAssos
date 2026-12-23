import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp, type TestClient } from '../../../test/app.ts'
import { signIn } from '../../../test/auth.ts'
import { createActiveCollectif } from '../../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../../test/database.ts'
import { createTestItem } from '../../../test/items.ts'
import { createActiveUser } from '../../../test/users.ts'
import { createKit } from '../../data/kits.ts'
import { createLocation } from '../../data/locations.ts'
import { setResponsible } from '../../data/members.ts'
import type { Collectif } from '../../data/tables.ts'
import { routes } from '../../routes.ts'

describe('search and filter the inventory (US-0.6.2)', () => {
  let db: Database
  let app: TestApp
  let lou: TestClient
  let grenouilles: Collectif

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const max = await createActiveUser(db, 'Max', 'max@example.org')
    const louUser = await createActiveUser(db, 'Lou', 'lou@example.org')
    grenouilles = await createActiveCollectif(db, 'Les Grenouilles', rita.id)
    // Lou and Max belong to the Grenouilles too, so Lou sees all three items (ADR 0021).
    for (const user of [louUser, max]) {
      await setResponsible(db, { userId: user.id, collectifId: grenouilles.id, status: 'active' })
    }
    const local = await createLocation(
      db,
      { collectifId: grenouilles.id },
      {
        name: 'Local',
        city: 'Rennes',
        address: null,
        notes: null,
      },
    )
    const garage = await createLocation(
      db,
      { userId: max.id },
      {
        name: 'Garage',
        city: 'Saint-Malo',
        address: null,
        notes: null,
      },
    )
    const add = (
      name: string,
      locationId: string,
      owner: { collectifId: string } | { userId: string },
    ) => createTestItem(db, { locationId, owner, createdBy: rita.id, name })
    await add('Console numérique', local.id, { collectifId: grenouilles.id })
    await add('Projecteur à LED', local.id, { collectifId: grenouilles.id })
    await add('Enceinte active', garage.id, { userId: max.id })
    await db.exec(
      sql`update items set brand = 'Yamaha', category_id = 'sound' where name = 'Console numérique'`,
    )
    await db.exec(
      sql`update items set description = 'Très lumineux, 100% LED' where name = 'Projecteur à LED'`,
    )
    await db.exec(sql`update items set category_id = 'sound' where name = 'Enceinte active'`)
    app = createTestApp(db)
    lou = app.client()
    await signIn(app, lou, 'lou@example.org')
  })
  after(async () => {
    await db.close()
  })

  async function names(query: Record<string, string>) {
    const url = `${routes.inventory.index.href()}?${new URLSearchParams(query)}`
    const html = (await lou.get(url)).text
    return [...html.matchAll(/<strong>([^<]+)<\/strong><\/a>/g)].map((m) => m[1]).sort()
  }

  it('searches name, brand, model and description, ignoring case and accents', async () => {
    assert.deepEqual(await names({ q: 'NUMERIQUE' }), ['Console numérique'])
    assert.deepEqual(await names({ q: 'yamaha' }), ['Console numérique'])
    assert.deepEqual(await names({ q: 'tres lumineux' }), ['Projecteur à LED'])
    assert.deepEqual(await names({ q: '100%' }), ['Projecteur à LED'])
    assert.deepEqual(await names({ q: 'nothing like this' }), [])
  })

  it('filters by category, owning collectif and city, and combines them', async () => {
    assert.deepEqual(await names({ categorie: 'sound' }), ['Console numérique', 'Enceinte active'])
    assert.deepEqual(await names({ collectif: grenouilles.id }), [
      'Console numérique',
      'Projecteur à LED',
    ])
    assert.deepEqual(await names({ ville: 'saint-malo' }), ['Enceinte active'])
    assert.deepEqual(await names({ categorie: 'sound', ville: 'Rennes' }), ['Console numérique'])
    assert.deepEqual(
      await names({ categorie: 'sound', q: 'enceinte', collectif: grenouilles.id }),
      [],
    )
  })

  it('keeps the search and filters in the form', async () => {
    const html = (await lou.get(`${routes.inventory.index.href()}?q=console&categorie=sound`)).text
    assert.match(html, /name="q"[^>]*value="console"/)
    // A new search keeps the category chosen.
    assert.match(html, /<select id="field-categorie" name="categorie" form="recherche">/)
    assert.match(html, /<option value="sound" selected>/)
    // Even one that the lists do not offer.
    const unknown = (await lou.get(`${routes.inventory.index.href()}?ville=Nantes`)).text
    assert.match(unknown, /<option value="Nantes" selected>Nantes \(0\)<\/option>/)
  })

  it('ignores a malformed collectif filter instead of failing', async () => {
    const response = await lou.get(`${routes.inventory.index.href()}?collectif=not-a-uuid`)
    assert.equal(response.status, 200)
  })

  it('finds an item by the label or serial number of one of its pieces', async () => {
    await db.exec(sql`
      update item_units set label = 'Console A', serial_number = 'YM-00042'
      where item_id = (select id from items where name = 'Console numérique')
    `)
    for (const q of ['console a', 'ym-0004']) {
      const page = (await lou.get(routes.inventory.index.href(undefined, { searchParams: { q } })))
        .text
      assert.match(page, /Console numérique/, q)
      assert.doesNotMatch(page, /Enceinte active/, q)
    }
  })

  it('never matches the pieces of an item shared as a card only', async () => {
    await db.exec(sql`update items set visibility = 'public' where name = 'Console numérique'`)
    await db.exec(sql`
      update item_units set serial_number = 'YM-00042'
      where item_id = (select id from items where name = 'Console numérique')
    `)
    await createActiveUser(db, 'Zoé', 'zoe@example.org')
    const zoe = app.client()
    await signIn(app, zoe, 'zoe@example.org')
    const byName = await zoe.get(
      routes.inventory.index.href(undefined, { searchParams: { q: 'console' } }),
    )
    assert.match(byName.text, /Console numérique/)
    const bySerial = await zoe.get(
      routes.inventory.index.href(undefined, { searchParams: { q: 'YM-00042' } }),
    )
    assert.doesNotMatch(bySerial.text, /Console numérique/)
  })

  it('opens the piece whose printed code is typed, only for whoever sees the item', async () => {
    const found = await db.exec(sql`
      select u.code from item_units u join items i on i.id = u.item_id
      where i.name = 'Console numérique' limit 1
    `)
    const code = String(found.rows?.[0]?.code)
    const q = `${code.slice(0, 4)} ${code.slice(4).toLowerCase()}`
    const seen = await lou.get(routes.inventory.index.href(undefined, { searchParams: { q } }))
    assert.equal(seen.status, 302)
    assert.equal(seen.location, routes.pieces.show.href({ code }))
    await createActiveUser(db, 'Zoé', 'zoe@example.org')
    const zoe = app.client()
    await signIn(app, zoe, 'zoe@example.org')
    assert.equal(
      (await zoe.get(routes.inventory.index.href(undefined, { searchParams: { q } }))).status,
      200,
    )
  })

  it('never ends on nothing: the nearest items, or what the filters hide (US-1.5.4)', async () => {
    const page = async (query: Record<string, string>) =>
      (await lou.get(`${routes.inventory.index.href()}?${new URLSearchParams(query)}`)).text
    const near = await page({ q: 'console bluetooth' })
    assert.match(near, /Aucun objet</)
    assert.match(near, /Proches de votre recherche.*Console numérique/s)
    const hidden = await page({ q: 'console', ville: 'Saint-Malo' })
    assert.match(hidden, /<a href="\/inventaire\?q=console">1 objet sans les filtres<\/a>/)
    assert.match(hidden, /<option value="Saint-Malo" selected>/)
    const nothing = await page({ q: 'parapluie' })
    assert.match(nothing, /Aucun objet ne correspond/)
    assert.doesNotMatch(nothing, /Proches de votre recherche/)
  })

  it('answers whatever the address holds', async () => {
    for (const query of [
      'tri=-pertinence',
      'tri=-pertinence&q=console',
      'q=%00',
      'q=con%00sole&ville=%00&categorie=%00&etat=%00&combien=%00',
      'q=%7C%25%5C(%5B%22%27',
    ]) {
      const response = await lou.get(`${routes.inventory.index.href()}?${query}`)
      assert.equal(response.status, 200, query)
    }
  })

  it('shows the last page for a number past the end', async () => {
    const url = `${routes.inventory.index.href()}?page=9`
    assert.match((await lou.get(url)).text, /<strong>Console numérique/)
  })

  it('shows the lots I manage and the collectifs of that name (US-1.5.6)', async () => {
    const place = await createLocation(
      db,
      { collectifId: grenouilles.id },
      { name: 'Cave', city: 'Rennes', address: null, notes: null },
    )
    await createKit(db, {
      owner: { collectifId: grenouilles.id },
      label: 'Valise des grenouilles',
      locationId: place.id,
    })
    const url = `${routes.inventory.index.href()}?q=grenouille`
    const mine = (await lou.get(url)).text
    assert.match(mine, /Lot <a href="[^"]+">Valise des grenouilles</)
    assert.match(mine, /Collectif <a href="[^"]+">Les Grenouilles</)
    await createActiveUser(db, 'Zoé', 'zoe@example.org')
    const zoe = app.client()
    await signIn(app, zoe, 'zoe@example.org')
    const theirs = (await zoe.get(url)).text
    assert.doesNotMatch(theirs, /Valise/)
    assert.match(theirs, /Collectif <a href="[^"]+">Les Grenouilles</)
  })

  it('sorts names without regard to accents', async () => {
    await db.exec(sql`update items set name = 'Écran' where name = 'Projecteur à LED'`)
    const page = (await lou.get(routes.inventory.index.href())).text
    assert.ok(page.indexOf('<strong>Écran') < page.indexOf('<strong>Enceinte active'))
  })
})
