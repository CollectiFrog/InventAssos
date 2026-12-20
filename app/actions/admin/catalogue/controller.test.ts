// The shared catalogue (US-1.2.1 to US-1.2.4): typing a brand and a model links the item to a model,
// proposed until moderators validate, correct or merge it; every member sees the model's sheet.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp, type TestClient } from '../../../../test/app.ts'
import { signIn } from '../../../../test/auth.ts'
import { createActiveCollectif } from '../../../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../../../test/database.ts'
import { createTestLocation } from '../../../../test/locations.ts'
import { createActiveUser } from '../../../../test/users.ts'
import { createItem, findItemById, type ItemFields, updateItemFields } from '../../../data/items.ts'
import { findModel } from '../../../data/models.ts'
import type { Location, User } from '../../../data/tables.ts'
import { setUserRole } from '../../../data/users.ts'
import { routes } from '../../../routes.ts'

describe('shared catalogue of models (US-1.2)', () => {
  let db: Database
  let app: TestApp
  let rita: User
  let local: Location
  let rital: TestClient
  let mona: TestClient

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const moderator = await createActiveUser(db, 'Mona', 'mona@example.org')
    await setUserRole(db, moderator.id, 'moderator')
    const frog = await createActiveCollectif(db, 'Frog', rita.id)
    local = await createTestLocation(db, { collectifId: frog.id }, 'Local')
    app = createTestApp(db)
    rital = app.client()
    mona = app.client()
    await signIn(app, rital, 'rita@example.org')
    await signIn(app, mona, 'mona@example.org')
  })
  after(async () => {
    await db.close()
  })

  const fields = (
    brand: string | null,
    model: string | null,
    value: number | null = null,
  ): ItemFields => ({
    name: 'Enceinte',
    categoryId: 'sound',
    quantity: 1,
    brand,
    model,
    serialNumber: null,
    ref: null,
    condition: null,
    replacementValue: value,
    description: null,
  })

  async function add(brand: string | null, model: string | null, value: number | null = null) {
    return createItem(db, {
      fields: fields(brand, model, value),
      locationId: local.id,
      owner: { userId: rita.id },
      createdBy: rita.id,
    })
  }

  async function models() {
    const result = await db.exec(sql`select id, brand, model, status from models order by model`)
    return result.rows ?? []
  }

  it('links an item to a proposed model, and a second item typed differently to the same one', async () => {
    const first = await add('Alto', 'TS212', 450)
    const second = await add(' alto ', 'ts212')
    const all = await models()
    assert.equal(all.length, 1)
    assert.equal(all[0]?.status, 'proposed')
    assert.equal(first.model_id, String(all[0]?.id))
    assert.equal(second.model_id, String(all[0]?.id))
    const model = await findModel(db, String(all[0]?.id))
    assert.equal(model?.replacementValue, 450)
  })

  it('relinks an item whose model text changes, and unlinks one whose model is cleared', async () => {
    const item = await add('Alto', 'TS212')
    await updateItemFields(db, item, fields('Alto', 'TS315'))
    const moved = await findItemById(db, item.id)
    assert.equal((await models()).length, 2)
    assert.notEqual(moved?.model_id, item.model_id)
    if (moved) await updateItemFields(db, moved, fields('Alto', null))
    assert.equal((await findItemById(db, item.id))?.model_id, null)
  })

  it('shows the model sheet on the item page and on its own page', async () => {
    const item = await add('Alto', 'TS212')
    const modelId = String(item.model_id)
    await db.exec(sql`
      update models set specs = '{"powerW": 1100, "weightKg": 15.2}', replacement_value = 450
      where id = ${modelId}
    `)
    const page = await rital.get(routes.items.show.href({ itemId: item.id }))
    assert.match(page.text, new RegExp(`href="/modeles/${modelId}"`))
    assert.match(page.text, /1100 W/)
    assert.match(page.text, /15,2 kg/)
    assert.match(page.text, /\(fiche du modèle\)/)
    const sheet = await rital.get(routes.models.show.href({ modelId }))
    assert.equal(sheet.status, 200)
    assert.match(sheet.text, /Alto TS212/)
    assert.match(sheet.text, /Fiche du catalogue partagé/)
  })

  it('suggests the catalogue in the item form', async () => {
    await add('Alto', 'TS212')
    const form = await rital.get(routes.items.create.index.href())
    assert.match(form.text, /<datalist id="catalogue-brands"><option value="Alto"/)
    assert.match(form.text, /list="catalogue-models"/)
  })

  it('lets a moderator correct and validate a model; its items take the new name', async () => {
    const item = await add('alto', 'ts 212')
    const modelId = String(item.model_id)
    const list = await mona.get(routes.admin.catalogue.index.href())
    assert.match(list.text, /alto ts 212/)
    assert.match(list.text, /dont 1 à valider/)
    await mona.get(routes.admin.catalogue.show.href({ modelId }))
    const saved = await mona.post(routes.admin.catalogue.save.href({ modelId }), {
      brand: 'Alto',
      model: 'TS212',
      productLine: 'Truesonic',
      categoryId: 'sound',
      replacementValue: '449,90',
      powerW: '1100',
      weightKg: '15,2',
      dimensions: '60 × 40 × 35 cm',
      note: '',
    })
    assert.equal(saved.status, 303)
    const model = await findModel(db, modelId)
    assert.equal(model?.status, 'validated')
    assert.equal(model?.replacementValue, 449.9)
    assert.equal(model?.specs.weightKg, 15.2)
    const renamed = await findItemById(db, item.id)
    assert.equal(renamed?.brand, 'Alto')
    assert.equal(renamed?.model, 'TS212')
  })

  it('refuses a wrong number and a name another model has', async () => {
    const one = await add('Alto', 'TS212')
    await add('Alto', 'TS315')
    const modelId = String(one.model_id)
    await mona.get(routes.admin.catalogue.show.href({ modelId }))
    const wrong = await mona.post(routes.admin.catalogue.save.href({ modelId }), {
      model: 'TS212',
      categoryId: 'sound',
      replacementValue: 'cher',
    })
    assert.equal(wrong.status, 400)
    assert.match(wrong.text, /Un nombre positif/)
    await mona.get(routes.admin.catalogue.show.href({ modelId }))
    const taken = await mona.post(routes.admin.catalogue.save.href({ modelId }), {
      brand: 'ALTO',
      model: 'ts315',
      categoryId: 'sound',
    })
    assert.equal(taken.status, 400)
    assert.match(taken.text, /fusionnez plutôt/)
  })

  it('merges a duplicate: its items move, and its name keeps leading to the right model', async () => {
    const good = await add('Alto', 'TS212')
    const dup = await add('Alto', 'TS-212')
    await mona.get(routes.admin.catalogue.show.href({ modelId: String(dup.model_id) }))
    const merged = await mona.post(
      routes.admin.catalogue.merge.href({ modelId: String(dup.model_id) }),
      { into: String(good.model_id) },
    )
    assert.equal(merged.status, 303)
    assert.equal((await findItemById(db, dup.id))?.model_id, good.model_id)
    assert.equal((await findModel(db, String(dup.model_id)))?.status, 'merged')
    const later = await add('alto', 'ts-212')
    assert.equal(later.model_id, good.model_id)
    const old = await rital.get(routes.models.show.href({ modelId: String(dup.model_id) }))
    assert.equal(old.status, 301)
    const logged = await db.exec(sql`select action from audit_log where entity = 'model'`)
    assert.deepEqual(
      (logged.rows ?? []).map((row) => row.action),
      ['model.merged'],
    )
  })

  it('keeps Administration › Catalogue to the staff', async () => {
    assert.equal((await rital.get(routes.admin.catalogue.index.href())).status, 403)
  })
})
