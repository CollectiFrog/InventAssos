// Pieces (US-0.11.1): an item's stock is one row per physical piece; the item reads it back.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import {
  archiveItem,
  createItem,
  findItemById,
  type ItemFields,
  locationHoldsItems,
  moveItem,
  updateItemFields,
} from './items.ts'
import type { Location, User } from './tables.ts'

describe('pieces (US-0.11.1)', () => {
  let db: Database
  let rita: User
  let local: Location
  let cave: Location

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const frog = await createActiveCollectif(db, 'Frog', rita.id)
    local = await createTestLocation(db, { collectifId: frog.id }, 'Local')
    cave = await createTestLocation(db, { collectifId: frog.id }, 'Cave')
  })
  after(async () => {
    await db.close()
  })

  const fields = (overrides: Partial<ItemFields> = {}): ItemFields => ({
    name: 'Lyre',
    categoryId: 'lighting',
    quantity: 3,
    brand: null,
    model: null,
    serialNumber: null,
    ref: null,
    condition: 'good',
    replacementValue: null,
    description: null,
    ...overrides,
  })

  async function pieces(itemId: string) {
    const result = await db.exec(sql`
      select location_id, condition, serial_number, retired_at, retire_reason from item_units
      where item_id = ${itemId} order by created_at, id
    `)
    return result.rows ?? []
  }

  async function create(overrides: Partial<ItemFields> = {}) {
    const frog = local.collectif_id ?? ''
    return createItem(db, {
      fields: fields(overrides),
      locationId: local.id,
      owner: { collectifId: frog },
      createdBy: rita.id,
    })
  }

  it('creates one piece per unit, where and as the form says, and reads the stock back', async () => {
    const item = await create()

    const rows = await pieces(item.id)
    assert.equal(rows.length, 3)
    assert.ok(rows.every((row) => row.location_id === local.id && row.condition === 'good'))
    assert.equal(item.quantity, 3)
    assert.equal(item.location_id, local.id)
    assert.equal(item.condition, 'good')
    assert.equal(item.serial_number, null)
  })

  it('puts a serial number on the single piece of an item', async () => {
    const item = await create({ quantity: 1, serialNumber: 'SN-42' })

    assert.equal((await pieces(item.id))[0]?.serial_number, 'SN-42')
    assert.equal(item.serial_number, 'SN-42')
  })

  it('adds and removes unlabelled pieces when the quantity changes, and sets their condition', async () => {
    const item = await create()

    const more = await updateItemFields(db, item, fields({ quantity: 5, condition: 'worn' }))
    assert.deepEqual(more, ['quantity', 'condition'])
    assert.equal((await findItemById(db, item.id))?.quantity, 5)
    assert.ok((await pieces(item.id)).every((row) => row.condition === 'worn'))

    const after = await findItemById(db, item.id)
    if (after === null) throw new Error('item gone')
    await updateItemFields(db, after, fields({ quantity: 2, condition: 'worn' }))
    assert.equal((await pieces(item.id)).length, 2)
    assert.equal((await findItemById(db, item.id))?.quantity, 2)
  })

  it('keeps each piece’s own condition when only the quantity or the name changes', async () => {
    const item = await create({ quantity: 4 })
    await db.exec(sql`
      update item_units set condition = 'repair'
      where id = (select id from item_units where item_id = ${item.id} order by id limit 1)
    `)
    const before = await findItemById(db, item.id)
    if (before === null) throw new Error('item gone')

    await updateItemFields(db, before, fields({ name: 'Lyre Spot', quantity: 5 }))

    const conditions = (await pieces(item.id)).map((row) => row.condition).sort()
    assert.deepEqual(conditions, ['good', 'good', 'good', 'good', 'repair'])
  })

  it('moves every piece, and refuses to delete a location that holds pieces', async () => {
    const item = await create()

    await moveItem(db, item.id, cave.id)

    assert.ok((await pieces(item.id)).every((row) => row.location_id === cave.id))
    assert.equal((await findItemById(db, item.id))?.location_id, cave.id)
    assert.equal(await locationHoldsItems(db, cave.id), true)
    assert.equal(await locationHoldsItems(db, local.id), false)
    await assert.rejects(db.exec(sql`delete from locations where id = ${cave.id}`))
  })

  it('retires the pieces of an archived item, which still shows what it was', async () => {
    const item = await create()

    await archiveItem(db, item.id, 'moderated')

    const rows = await pieces(item.id)
    assert.ok(rows.every((row) => row.retired_at !== null && row.retire_reason === 'other'))
    const archived = await findItemById(db, item.id)
    assert.equal(archived?.quantity, 3)
    assert.equal(archived?.location_id, local.id)
  })

  it('refuses a piece of another owner, and a piece without a location, in the database', async () => {
    const item = await create()
    const sam = await createActiveUser(db, 'Sam', 'sam@example.org')

    await assert.rejects(
      db.exec(sql`insert into item_units (item_id, owner_id, location_id)
        values (${item.id}, ${sam.id}, ${local.id})`),
    )
    await assert.rejects(
      db.exec(
        sql`insert into item_units (item_id, owner_id) values (${item.id}, ${item.owner_id})`,
      ),
    )
  })
})
