// The tables migration 0023 creates empty for later versions (ADR 0040, US-0.11.1): the rules they
// hold in SQL are tested now, so that V0.12 (photos), V1.3 (sharing) and V1.5 (booking) start from
// a schema that is known to work.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import { createKit } from './kits.ts'

describe('tables ready for photos, sharing and booking (US-0.11.1)', () => {
  let db: Database

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
  })
  after(async () => {
    await db.close()
  })

  async function frogWithItem() {
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const frog = await createActiveCollectif(db, 'Frog', rita.id)
    const local = await createTestLocation(db, { collectifId: frog.id })
    const item = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
    })
    return { rita, frog, local, item }
  }

  function photoKey(itemId: string): string {
    return `items/${itemId}/${crypto.randomUUID()}`
  }

  async function garbage(): Promise<string[]> {
    const result = await db.exec(sql`select storage_key from storage_garbage order by storage_key`)
    return (result.rows ?? []).map((row) => String(row.storage_key))
  }

  it('keeps one photo per item, and queues the file of a replaced or deleted photo', async () => {
    const { item } = await frogWithItem()
    const first = photoKey(item.id)
    await db.exec(sql`
      insert into item_photos (item_id, storage_key, width, height, bytes)
      values (${item.id}, ${first}, 1600, 1200, 250000)
    `)
    await assert.rejects(
      db.exec(sql`
        insert into item_photos (item_id, storage_key, width, height, bytes)
        values (${item.id}, ${photoKey(item.id)}, 800, 600, 90000)
      `),
    )

    const second = photoKey(item.id)
    await db.exec(sql`update item_photos set storage_key = ${second} where item_id = ${item.id}`)
    assert.deepEqual(await garbage(), [first])

    await db.exec(sql`delete from items where id = ${item.id}`)
    assert.deepEqual(await garbage(), [first, second].sort())
  })

  it('refuses a photo key outside the items/ prefix', async () => {
    const { item } = await frogWithItem()
    await assert.rejects(
      db.exec(sql`
        insert into item_photos (item_id, storage_key, width, height, bytes)
        values (${item.id}, ${'../secret'}, 10, 10, 10)
      `),
    )
  })

  it('shares a whole inventory or one item, to see or to borrow, never to edit', async () => {
    const { rita, frog, item } = await frogWithItem()
    const ours = await createActiveCollectif(db, 'Ours', rita.id)

    await db.exec(sql`insert into shares (owner_id, grantee_id) values (${frog.id}, ${ours.id})`)
    await db.exec(sql`
      insert into shares (item_id, grantee_id, access) values (${item.id}, ${ours.id}, 'borrow')
    `)
    await assert.rejects(
      db.exec(sql`
        insert into shares (item_id, grantee_id, access) values (${item.id}, ${ours.id}, 'edit')
      `),
    )
    await assert.rejects(
      db.exec(sql`
        insert into shares (owner_id, item_id, grantee_id)
        values (${frog.id}, ${item.id}, ${ours.id})
      `),
    )
    await assert.rejects(
      db.exec(sql`insert into shares (owner_id, grantee_id) values (${frog.id}, ${frog.id})`),
    )
  })

  async function book(ownerId: string, kitId: string, from: string, to: string): Promise<string> {
    const result = await db.exec(sql`
      insert into bookings (owner_id, period) values (${ownerId}, tstzrange(${from}::timestamptz, ${to}::timestamptz))
      returning id, period
    `)
    const id = String(result.rows?.[0]?.id)
    await db.exec(sql`
      insert into booking_kits (booking_id, owner_id, kit_id, period, status)
      select id, owner_id, ${kitId}, period, status from bookings where id = ${id}
    `)
    return id
  }

  async function accept(bookingId: string): Promise<void> {
    await db.exec(sql`
      update bookings set status = 'accepted', decided_at = now() where id = ${bookingId}
    `)
  }

  it('lends only a lendable kit, and never the same kit twice over one period', async () => {
    const { frog, local } = await frogWithItem()
    const kit = await createKit(db, {
      owner: { collectifId: frog.id },
      label: 'LOT-A',
      locationId: local.id,
    })
    await assert.rejects(book(frog.id, kit, '2027-06-01', '2027-06-05'))

    await db.exec(sql`update kits set lendable = true where id = ${kit}`)
    const first = await book(frog.id, kit, '2027-06-01', '2027-06-05')
    const second = await book(frog.id, kit, '2027-06-04', '2027-06-08')
    const after = await book(frog.id, kit, '2027-06-05', '2027-06-09')

    await accept(first)
    await assert.rejects(accept(second))
    await accept(after)
  })

  it('refuses a request made later than the owner’s notice period', async () => {
    const { frog, local } = await frogWithItem()
    const kit = await createKit(db, {
      owner: { collectifId: frog.id },
      label: 'LOT-A',
      locationId: local.id,
    })
    await db.exec(sql`update kits set lendable = true where id = ${kit}`)
    await db.exec(sql`update actors set notice_period = '7 days' where id = ${frog.id}`)

    const soon = new Date(Date.now() + 2 * 86_400_000).toISOString()
    const later = new Date(Date.now() + 4 * 86_400_000).toISOString()
    await assert.rejects(book(frog.id, kit, soon, later))
    await book(frog.id, kit, '2099-01-01', '2099-01-02')
  })
})
