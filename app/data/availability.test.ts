import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import { deleteAccount } from './account-deletion.ts'
import {
  countFree,
  createOuting,
  deleteOldOutings,
  deleteOuting,
  kitGoesOut,
  listAgendaItems,
  listAvailability,
  listOutings,
  type OutingLines,
  setItemTracking,
  setOwnerTracking,
} from './availability.ts'
import { addPiecesToKit, createKit, findKit } from './kits.ts'
import { collectPersonalData } from './personal-data.ts'

describe('availability and outings (US-1.4.1, US-1.4.2)', () => {
  let db: Database
  let rita: string
  let frog: string
  let place: string
  let lyre: string
  let red: string

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    rita = (await createActiveUser(db, 'Rita', 'rita@example.org')).id
    frog = (await createActiveCollectif(db, 'Frog', rita)).id
    place = (await createTestLocation(db, { collectifId: frog })).id
    // 7 usable lyres and one to repair: 4 in the red case, 3 outside.
    lyre = await item('Lyre', 8)
    await db.exec(sql`
      update item_units set condition = 'repair'
      where id = (select id from item_units where item_id = ${lyre} limit 1)
    `)
    red = await createKit(db, { owner: { collectifId: frog }, label: 'Rouge', locationId: place })
    await db.exec(sql`
      update item_units set kit_id = ${red} where id in (
        select id from item_units where item_id = ${lyre} and condition is null limit 4
      )
    `)
    await setItemTracking(db, lyre, true)
  })
  after(async () => {
    await db.close()
  })

  async function item(name: string, quantity: number, owner = { collectifId: frog }) {
    return (await createTestItem(db, { locationId: place, owner, createdBy: rita, name, quantity }))
      .id
  }
  async function out(first: string, last: string, lines: Partial<OutingLines>, label = 'Bal') {
    return db.transaction((tx) =>
      createOuting(tx, {
        ownerId: frog,
        label,
        first,
        last,
        by: rita,
        kitIds: [],
        items: [],
        ...lines,
      }),
    )
  }
  async function free(first: string, last: string) {
    return (await listAvailability(db, [lyre], first, last)).get(lyre)
  }

  async function over(first: string, last: string) {
    return (await countFree(db, [lyre], first, last)).get(lyre)
  }

  it('is off for every item until someone turns it on', async () => {
    const cable = await item('Câble', 2)
    assert.deepEqual(
      (await listAgendaItems(db, frog)).map((one) => one.name),
      ['Lyre'],
    )
    assert.equal(await setOwnerTracking(db, frog, [cable]), 1)
    assert.deepEqual(
      (await listAgendaItems(db, frog)).map((one) => one.name),
      ['Câble'],
    )
  })

  it('counts what is free each day, without the pieces to repair', async () => {
    await out('2027-04-10', '2027-04-11', { kitIds: [red] })
    await out('2027-04-11', '2027-04-12', { items: [{ id: lyre, quantity: 2 }] })
    assert.deepEqual(await free('2027-04-09', '2027-04-13'), { total: 7, free: [7, 3, 1, 5, 7] })
  })

  it('counts what stays free over a whole stay, not the best of each day', async () => {
    const blue = await createKit(db, {
      owner: { collectifId: frog },
      label: 'Bleue',
      locationId: place,
    })
    await db.exec(sql`
      update item_units set kit_id = ${blue}
      where item_id = ${lyre} and condition is null and kit_id is null
    `)
    await out('2027-04-10', '2027-04-10', { kitIds: [red] })
    await out('2027-04-11', '2027-04-11', { kitIds: [blue] })
    // 3 then 4 free, but no lyre is there on both days.
    assert.deepEqual((await free('2027-04-10', '2027-04-11'))?.free, [3, 4])
    assert.equal(await over('2027-04-10', '2027-04-11'), 0)
    assert.equal(await over('2027-04-11', '2027-04-11'), 4)
    assert.equal(await over('2027-04-12', '2027-04-13'), 7)
  })

  it('leaves the loose pieces of the busiest day only', async () => {
    await out('2027-04-10', '2027-04-10', { items: [{ id: lyre, quantity: 1 }] })
    await out('2027-04-11', '2027-04-11', { items: [{ id: lyre, quantity: 2 }] })
    assert.equal(await over('2027-04-10', '2027-04-11'), 5)
  })

  it('keeps whole days when the clocks change', async () => {
    await out('2027-03-28', '2027-03-28', { kitIds: [red] })
    assert.deepEqual((await free('2027-03-27', '2027-03-29'))?.free, [7, 3, 7])
    const [outing] = await listOutings(db, frog, '2027-03-28', '2027-03-28')
    assert.deepEqual([outing?.first, outing?.last], ['2027-03-28', '2027-03-28'])
  })

  it('refuses a kit already out, the shared last day included', async () => {
    await out('2027-04-10', '2027-04-12', { kitIds: [red] })
    const again = await out('2027-04-12', '2027-04-14', { kitIds: [red] })
    assert.deepEqual(again, { conflict: { kind: 'kit', id: red, label: 'Rouge' } })
    assert.ok('id' in (await out('2027-04-13', '2027-04-14', { kitIds: [red] })))
  })

  it('refuses more loose pieces than are left on the busiest day', async () => {
    await out('2027-04-10', '2027-04-12', { items: [{ id: lyre, quantity: 2 }] })
    const again = await out('2027-04-12', '2027-04-20', { items: [{ id: lyre, quantity: 2 }] })
    assert.deepEqual(again, { conflict: { kind: 'item', id: lyre, name: 'Lyre', free: 1 } })
    assert.ok(
      'id' in (await out('2027-04-12', '2027-04-20', { items: [{ id: lyre, quantity: 1 }] })),
    )
  })

  it('lets only one of two simultaneous outings take the last pieces', async () => {
    const lines = { items: [{ id: lyre, quantity: 3 }] }
    const both = await Promise.all([
      out('2027-04-10', '2027-04-12', lines),
      out('2027-04-10', '2027-04-12', lines),
    ])
    assert.equal(both.filter((one) => 'id' in one).length, 1)
  })

  it('refuses equipment of someone else, untracked, or nothing at all', async () => {
    const home = await createTestLocation(db, { userId: rita }, 'Chez Rita')
    const hers = await createTestItem(db, {
      locationId: home.id,
      owner: { userId: rita },
      createdBy: rita,
    })
    await setItemTracking(db, hers.id, true)
    const untracked = await item('Câble', 5)
    for (const lines of [
      { items: [{ id: hers.id, quantity: 1 }] },
      { items: [{ id: untracked, quantity: 1 }] },
      { kitIds: [hers.id] },
      { kitIds: ['nope'] },
      {},
    ]) {
      assert.deepEqual(await out('2027-04-10', '2027-04-12', lines), {
        conflict: { kind: 'unknown' },
      })
    }
  })

  it('frees the equipment when an outing is deleted, by its owner only', async () => {
    const made = await out('2027-04-10', '2027-04-10', { kitIds: [red] })
    const id = 'id' in made ? made.id : ''
    assert.equal(await deleteOuting(db, rita, id), false)
    assert.equal(await deleteOuting(db, frog, id), true)
    assert.deepEqual((await free('2027-04-10', '2027-04-10'))?.free, [7])
  })

  it('never goes below zero when a kit grows after its outing', async () => {
    await out('2027-04-10', '2027-04-10', { kitIds: [red], items: [{ id: lyre, quantity: 3 }] })
    const kit = await findKit(db, red)
    assert.ok(kit)
    await addPiecesToKit(db, kit, lyre, 3)
    assert.deepEqual((await free('2027-04-10', '2027-04-10'))?.free, [0])
  })

  it('drops the lines of an item deleted or given to someone else', async () => {
    const cable = await item('Câble', 5)
    await setItemTracking(db, cable, true)
    await out('2027-04-10', '2027-04-10', { items: [{ id: cable, quantity: 1 }] })
    await db.exec(sql`update items set owner_id = ${rita} where id = ${cable}`)
    assert.deepEqual(await listOutings(db, frog, '2027-04-10', '2027-04-10'), [])
    assert.equal(await deleteOldOutings(db), 1)
  })

  it('forgets outings 12 months after they end, and knows a kit still expected out', async () => {
    await out('2020-04-10', '2020-04-10', { kitIds: [red] })
    assert.equal(await kitGoesOut(db, red), false)
    await out('2090-04-10', '2090-04-10', { kitIds: [red] })
    assert.equal(await kitGoesOut(db, red), true)
    assert.equal(await deleteOldOutings(db), 1)
    assert.equal(await kitGoesOut(db, red), true)
  })

  it('exports a person’s outings, and forgets who noted them with their account', async () => {
    await out('2027-04-10', '2027-04-10', { kitIds: [red] }, 'Fête')
    const val = (await createActiveUser(db, 'Val', 'val@example.org')).id
    await db.exec(sql`update bookings set decided_by = ${val}`)
    const { outings } = await collectPersonalData(db, val)
    assert.deepEqual(
      outings.map((one) => [one.label, one.ofMyEquipment]),
      [['Fête', false]],
    )
    await db.transaction((tx) => deleteAccount(tx, val, []))
    const left = await db.exec(sql`select decided_by from bookings`)
    assert.deepEqual(left.rows, [{ decided_by: null }])
  })
})
