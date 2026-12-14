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
import type { Item, Location } from '../../../data/tables.ts'
import { listStockGroups } from '../../../data/units.ts'
import { routes } from '../../../routes.ts'

describe('pieces of an item (US-0.11.2 to US-0.11.6)', () => {
  let db: Database
  let app: TestApp
  let rita: TestClient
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
    const frog = await createActiveCollectif(db, 'Frog', ritaUser.id)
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

  const page = () => routes.items.pieces.index.href({ itemId: strips.id })
  const post = (fields: Record<string, string>) =>
    rita.post(routes.items.pieces.action.href({ itemId: strips.id }), fields)
  const group = () => `${local.id}|`

  it('shows where the pieces are, and links to it from the item page', async () => {
    const item = await rita.get(routes.items.show.href({ itemId: strips.id }))
    assert.match(item.text, /href="\/materiel\/[^"]+\/exemplaires">10 · où ils sont/)
    const html = (await rita.get(page())).text
    assert.match(html, /<h1>Exemplaires de « Strip LED »<\/h1>/)
    assert.match(html, /Local<\/a> · Rennes/)
  })

  it('moves some pieces to another location, and the item keeps the rest', async () => {
    const response = await post({
      intent: 'move',
      moveGroup: group(),
      moveCount: '3',
      moveTo: cave.id,
    })
    assert.equal(response.status, 303)

    const groups = await listStockGroups(db, strips.id)
    assert.deepEqual(
      groups.map((g) => [g.locationName, g.anonymous]),
      [
        ['Local', 7],
        ['Cave', 3],
      ],
    )
    assert.equal((await findItemById(db, strips.id))?.location_id, local.id)
  })

  it('records a condition change for some pieces, with its report', async () => {
    await post({
      intent: 'condition',
      conditionGroup: group(),
      conditionCount: '2',
      conditionValue: 'repair',
      conditionNote: 'ne s’allument plus',
    })

    const groups = await listStockGroups(db, strips.id)
    assert.ok(groups.some((g) => g.condition === 'repair' && g.anonymous === 2))
    const report = await db.exec(sql`select quantity, note from condition_reports`)
    assert.deepEqual(report.rows?.[0], { quantity: 2, note: 'ne s’allument plus' })
  })

  it('labels one piece, and refuses a label the owner already uses', async () => {
    await post({
      intent: 'label',
      labelGroup: group(),
      labelValue: 'STRIP-07',
      labelSerial: 'SN-7',
    })
    const again = await post({ intent: 'label', labelGroup: group(), labelValue: 'strip-07' })

    assert.equal(again.status, 400)
    assert.match(again.text, /porte déjà cette étiquette/)
    const labelled = (await listStockGroups(db, strips.id)).flatMap((g) => g.labelled)
    assert.deepEqual(labelled, [
      { id: labelled[0]?.id ?? '', label: 'STRIP-07', serialNumber: 'SN-7' },
    ])
  })

  it('retires sold pieces and deletes mistakes, and never takes more than the group holds', async () => {
    await post({ intent: 'remove', removeGroup: group(), removeCount: '2', removeReason: 'sold' })
    await post({ intent: 'remove', removeGroup: group(), removeCount: '1', removeReason: 'error' })
    const tooMany = await post({
      intent: 'remove',
      removeGroup: group(),
      removeCount: '50',
      removeReason: 'lost',
    })

    assert.equal(tooMany.status, 400)
    assert.match(tooMany.text, /n’en compte que 7/)
    const rows = await db.exec(sql`
      select count(*)::int as total, count(retired_at)::int as retired from item_units
      where item_id = ${strips.id}
    `)
    assert.deepEqual(rows.rows?.[0], { total: 9, retired: 2 })
    assert.equal((await findItemById(db, strips.id))?.quantity, 7)
  })

  it('lets someone who only sees the item look, but not change its pieces', async () => {
    const val = app.client()
    await signIn(app, val, 'val@example.org')
    // Val is in no collectif: the item is not even visible to her.
    assert.equal((await val.get(page())).status, 404)
    const refused = await val.post(routes.items.pieces.action.href({ itemId: strips.id }), {
      intent: 'move',
      moveGroup: group(),
      moveCount: '1',
      moveTo: cave.id,
    })
    assert.equal(refused.status, 404)
  })
})
