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
import { findKit, listKitContents } from '../../data/kits.ts'
import type { Collectif, Item, Location } from '../../data/tables.ts'
import { routes } from '../../routes.ts'

describe('kits, « lots » (US-0.11.5)', () => {
  let db: Database
  let app: TestApp
  let rita: TestClient
  let frog: Collectif
  let local: Location
  let cave: Location
  let strips: Item

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const ritaUser = await createActiveUser(db, 'Rita', 'rita@example.org')
    await createActiveUser(db, 'Val', 'val@example.org')
    frog = await createActiveCollectif(db, 'Frog', ritaUser.id)
    local = await createTestLocation(db, { collectifId: frog.id }, 'Local')
    cave = await createTestLocation(db, { collectifId: frog.id }, 'Cave')
    strips = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: ritaUser.id,
      name: 'Strip LED',
      quantity: 10,
    })
    app = createTestApp(db)
    rita = app.client()
    await signIn(app, rita, 'rita@example.org')
  })
  after(async () => {
    await db.close()
  })

  async function createKit(label = 'LOT-A valise rouge'): Promise<string> {
    const response = await rita.post(routes.kits.create.action.href(), {
      owner: `collectif:${frog.id}`,
      label,
      locationId: local.id,
    })
    assert.equal(response.status, 303)
    return /\/lots\/([0-9a-f-]{36})$/.exec(response.location ?? '')?.[1] ?? ''
  }

  it('creates a kit, fills it with pieces, and lists it with its count', async () => {
    const kitId = await createKit()
    await rita.post(routes.kits.add.href({ kitId }), { itemId: strips.id, count: '8' })

    assert.deepEqual(
      (await listKitContents(db, kitId)).map((c) => [c.itemName, c.quantity]),
      [['Strip LED', 8]],
    )
    const list = (await rita.get(routes.kits.index.href())).text
    assert.match(
      list,
      /LOT-A valise rouge<\/a><\/td><td[^>]*>Frog<\/td><td[^>]*>Local · Rennes<\/td><td[^>]*>8<\/td>/,
    )
  })

  it('refuses a second active kit of the same name, case and accents ignored', async () => {
    await createKit('Valise à strips')
    const again = await rita.post(routes.kits.create.action.href(), {
      owner: `collectif:${frog.id}`,
      label: 'VALISE A STRIPS',
      locationId: local.id,
    })
    assert.equal(again.status, 400)
    assert.match(again.text, /Vous avez déjà un lot de ce nom/)
  })

  it('moves the kit with everything in it, and a piece of the kit cannot leave it alone', async () => {
    const kitId = await createKit()
    await rita.post(routes.kits.add.href({ kitId }), { itemId: strips.id, count: '8' })

    await rita.post(routes.kits.move.href({ kitId }), { locationId: cave.id })

    assert.equal((await findKit(db, kitId))?.locationId, cave.id)
    const places = await db.exec(sql`
      select location_id, count(*)::int as n from item_units where item_id = ${strips.id}
      group by location_id order by n desc
    `)
    assert.deepEqual(
      (places.rows ?? []).map((row) => [row.location_id, row.n]),
      [
        [cave.id, 8],
        [local.id, 2],
      ],
    )
    await assert.rejects(
      db.exec(sql`update item_units set location_id = ${local.id} where kit_id = ${kitId}`),
    )
  })

  it('says whose it is and where, and opens each form from « ⋯ » (ADR 0045)', async () => {
    const kitId = await createKit()
    await rita.post(routes.kits.add.href({ kitId }), { itemId: strips.id, count: '2' })
    const show = routes.kits.show.href({ kitId })
    const html = (await rita.get(show)).text
    assert.match(html, /<dt>Appartient à<\/dt><dd>Frog<\/dd><dt>Lieu<\/dt><dd><a [^>]*>Local<\/a>/)
    assert.doesNotMatch(html, /id="formulaire"/)
    assert.match(html, /<summary class="danger-link">Défaire le lot…<\/summary>/)
    for (const [action, field] of [
      ['deplacer', 'locationId'],
      ['sortir', 'takeItemId'],
      ['renommer', 'label'],
      ['ajouter', 'itemId'],
    ]) {
      assert.match(html, new RegExp(`href="${show}\\?action=${action}#formulaire"`))
      const open = (await rita.get(`${show}?action=${action}`)).text
      assert.match(open, new RegExp(`<form[^>]*id="formulaire"[^>]*>.*name="${field}"`, 's'))
    }
    assert.doesNotMatch((await rita.get(`${show}?action=nimporte`)).text, /id="formulaire"/)
    // A refused form stays open with its error.
    const refused = await rita.post(routes.kits.rename.href({ kitId }), { label: '' })
    assert.equal(refused.status, 400)
    assert.match(refused.text, /id="formulaire".*Un nom de 1 à 60 caractères/s)
  })

  it('takes pieces out, renames, then dissolves the kit, whose name becomes free', async () => {
    const kitId = await createKit()
    await rita.post(routes.kits.add.href({ kitId }), { itemId: strips.id, count: '5' })
    await rita.post(routes.kits.take.href({ kitId }), { takeItemId: strips.id, takeCount: '2' })
    assert.equal((await listKitContents(db, kitId))[0]?.quantity, 3)

    await rita.post(routes.kits.rename.href({ kitId }), { label: 'LOT-B' })
    assert.equal((await findKit(db, kitId))?.label, 'LOT-B')

    const dissolved = await rita.post(routes.kits.dissolve.href({ kitId }))
    assert.equal(dissolved.status, 303)
    assert.notEqual((await findKit(db, kitId))?.retiredAt, null)
    assert.deepEqual(await listKitContents(db, kitId), [])
    await createKit('LOT-B')
  })

  it('hides a kit from someone outside its collectif, and refuses them every change', async () => {
    const kitId = await createKit()
    const val = app.client()
    await signIn(app, val, 'val@example.org')

    assert.equal((await val.get(routes.kits.show.href({ kitId }))).status, 404)
    const add = await val.post(routes.kits.add.href({ kitId }), { itemId: strips.id, count: '1' })
    assert.equal(add.status, 404)
    const create = await val.post(routes.kits.create.action.href(), {
      owner: `collectif:${frog.id}`,
      label: 'Intrus',
      locationId: local.id,
    })
    assert.equal(create.status, 403)
    assert.deepEqual(await listKitContents(db, kitId), [])
  })
})
