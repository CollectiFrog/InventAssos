// ADR 0021: listings filter in SQL with the same rule as `canSeeItem`. This test builds every
// branch of the rule and checks that both sides agree, item by item, for each kind of viewer.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import type { CurrentUser } from '../middleware/current-user.ts'
import { canSeeItem, canSeeSharedItem, itemScopeOf } from '../permissions.ts'
import { findItemDetails, listInventory, listItemsOwnedBy, locationShowsItemTo } from './items.ts'
import { decideMembership, listMyCollectifs, requestMembership, setResponsible } from './members.ts'
import { setDefaultVisibility, setItemVisibility, setPartners } from './sharing.ts'
import type { User } from './tables.ts'

describe('item visibility: SQL listings match canSeeItem (ADR 0021)', () => {
  let db: Database
  let people: User[]
  let isAdmin: (user: User) => boolean

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const [rita, cora, otto, val, boss, mia] = await Promise.all(
      ['Rita', 'Cora', 'Otto', 'Val', 'Boss', 'Mia'].map((name) =>
        createActiveUser(db, name, `${name.toLowerCase()}@example.org`),
      ),
    )
    if (!rita || !cora || !otto || !val || !boss || !mia) throw new Error('seed failed')
    people = [rita, cora, otto, val, boss, mia]
    isAdmin = (user) => user.id === boss.id
    const c = await createActiveCollectif(db, 'Collectif C', rita.id)
    await setResponsible(db, { userId: cora.id, collectifId: c.id, status: 'active' })
    const d = await createActiveCollectif(db, 'Collectif D', otto.id)
    // A pending responsible does not belong to C yet; Mia, an accepted member, does (US-0.8.3).
    await setResponsible(db, { userId: val.id, collectifId: c.id, status: 'pending' })
    await requestMembership(db, mia.id, c.id)
    await decideMembership(db, {
      userId: mia.id,
      collectifId: c.id,
      from: { status: 'pending' },
      status: 'active',
      decidedBy: rita.id,
    })

    const places = {
      local: await createTestLocation(db, { collectifId: c.id }, 'Local C'),
      depot: await createTestLocation(db, { collectifId: d.id }, 'Dépôt D'),
      coraHome: await createTestLocation(db, { userId: cora.id }, 'Chez Cora'),
      valHome: await createTestLocation(db, { userId: val.id }, 'Chez Val'),
    }
    const owners = {
      c: { collectifId: c.id },
      d: { collectifId: d.id },
      cora: { userId: cora.id },
      val: { userId: val.id },
      otto: { userId: otto.id },
      mia: { userId: mia.id },
    }
    // Every owner in every place: covers each branch of the rule, and their absence.
    for (const [placeName, place] of Object.entries(places)) {
      for (const [ownerName, owner] of Object.entries(owners)) {
        await createTestItem(db, {
          locationId: place.id,
          owner,
          createdBy: rita.id,
          name: `${ownerName} @ ${placeName}`,
        })
      }
    }
  })
  after(async () => {
    await db.close()
  })

  async function actorFor(user: User): Promise<CurrentUser> {
    const collectifs = await listMyCollectifs(db, user.id)
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      status: 'active',
      isAdmin: isAdmin(user),
      isModerator: false,
      managedCollectifIds: new Set(
        collectifs.filter((c) => c.role === 'responsible').map((c) => c.id),
      ),
      memberCollectifIds: new Set(collectifs.map((c) => c.id)),
      collectifs,
    }
  }

  it('lists exactly the items canSeeItem allows, for every viewer', async () => {
    const all = await listInventory(db, { scope: { everything: true }, page: 1, pageSize: 100 })
    assert.equal(all.total, 24)

    for (const user of people) {
      const actor = await actorFor(user)
      const listed = await listInventory(db, { scope: itemScopeOf(actor), page: 1, pageSize: 100 })
      const expected: string[] = []
      for (const summary of all.items) {
        const item = await findItemDetails(db, summary.id)
        if (item !== null && (canSeeItem(actor, item) || canSeeSharedItem(actor, item))) {
          expected.push(summary.name)
        }
      }
      assert.deepEqual(
        listed.items.map((item) => item.name).sort(),
        expected.sort(),
        `${user.name} sees a different set`,
      )
    }
  })

  it('keeps both sides in step once owners share (US-1.3, ADR 0043)', async () => {
    const byName = (name: string) => {
      const user = people.find((person) => person.name === name)
      if (!user) throw new Error(name)
      return user
    }
    const all = await listInventory(db, { scope: { everything: true }, page: 1, pageSize: 100 })
    const idOf = (name: string) => {
      const found = all.items.find((item) => item.name === name)
      if (!found) throw new Error(name)
      return found.id
    }
    const collectifOf = async (name: string) =>
      String((await db.exec(sql`select id from collectifs where name = ${name}`)).rows?.[0]?.id)
    const c = await collectifOf('Collectif C')
    const d = await collectifOf('Collectif D')
    // Cora keeps her own items to herself; D opens its inventory to everyone, except one item;
    // C shares its inventory with D only; Val opens one item.
    await setDefaultVisibility(db, byName('Cora').id, 'private')
    await setDefaultVisibility(db, d, 'public')
    await setItemVisibility(db, idOf('d @ depot'), 'collectifs')
    await setPartners(db, c, [d], byName('Rita').id)
    await setItemVisibility(db, idOf('val @ valHome'), 'public')

    for (const user of people) {
      const actor = await actorFor(user)
      const scope = itemScopeOf(actor)
      const listed = await listInventory(db, { scope, page: 1, pageSize: 100 })
      const full: string[] = []
      const shared: string[] = []
      for (const summary of all.items) {
        const item = await findItemDetails(db, summary.id)
        if (item === null) continue
        if (canSeeItem(actor, item)) full.push(summary.name)
        else if (canSeeSharedItem(actor, item)) shared.push(summary.name)
      }
      assert.deepEqual(
        listed.items.map((item) => item.name).sort(),
        [...full, ...shared].sort(),
        `${user.name} lists a different set`,
      )
      // A shared row never carries its place.
      for (const row of listed.items) {
        if (shared.includes(row.name)) assert.equal(row.locationName, '', row.name)
      }
    }

    const names = async (name: string) =>
      (
        await listInventory(db, {
          scope: itemScopeOf(await actorFor(byName(name))),
          page: 1,
          pageSize: 100,
        })
      ).items.map((item) => item.name)
    // Rita no longer sees Cora's own items away from C's places; Cora still sees hers.
    const rita = await names('Rita')
    assert.ok(!rita.includes('cora @ depot') && rita.includes('cora @ local'))
    // D is public, but « d @ depot » is kept to D's people.
    assert.ok(rita.includes('d @ valHome') && !rita.includes('d @ depot'))
    // Otto, of D, sees C's items as C's partner; Mia, of C, does not see Val's but the public one.
    const otto = await names('Otto')
    assert.ok(otto.includes('c @ coraHome'))
    const mia = await names('Mia')
    assert.ok(mia.includes('val @ valHome') && !mia.includes('val @ depot'))
  })

  it('gives each viewer what ADR 0021 says', async () => {
    const seen = async (name: string) => {
      const user = people.find((person) => person.name === name)
      if (!user) throw new Error(name)
      const scope = itemScopeOf(await actorFor(user))
      return (await listInventory(db, { scope, page: 1, pageSize: 100 })).items.map((i) => i.name)
    }
    // Otto: D's items, his own, and whatever sits in D's depot; never C's items elsewhere.
    const otto = await seen('Otto')
    assert.ok(otto.includes('d @ local') && otto.includes('otto @ coraHome'))
    assert.ok(otto.includes('c @ depot'))
    assert.ok(!otto.includes('c @ local') && !otto.includes('cora @ coraHome'))
    // Val, only pending at C: her items and her home's, nothing else of C.
    const val = await seen('Val')
    assert.ok(val.includes('val @ depot') && val.includes('c @ valHome'))
    assert.ok(!val.includes('c @ local') && !val.includes('cora @ coraHome'))
    // Rita sees Cora's items wherever they are, since they share C.
    assert.ok((await seen('Rita')).includes('cora @ depot'))
    // Mia, a member of C, sees like a responsible: C's items, its people's, its local's; Rita sees hers.
    const mia = await seen('Mia')
    assert.ok(
      mia.includes('c @ depot') && mia.includes('cora @ depot') && mia.includes('d @ local'),
    )
    assert.ok(!mia.includes('d @ depot') && !mia.includes('otto @ coraHome'))
    assert.ok((await seen('Rita')).includes('mia @ depot'))
  })

  it("filters a collectif's and a person's items, and a location's, with the same rule", async () => {
    const byName = (name: string) => {
      const user = people.find((person) => person.name === name)
      if (!user) throw new Error(name)
      return user
    }
    const otto = itemScopeOf(await actorFor(byName('Otto')))
    const names = (items: { name: string }[]) => items.map((item) => item.name)

    // Otto sees Cora's items and C's items only where D keeps them.
    assert.deepEqual(names(await listItemsOwnedBy(db, { userId: byName('Cora').id }, otto)), [
      'cora @ depot',
    ])
    const all = await listInventory(db, { scope: { everything: true }, page: 1, pageSize: 100 })
    const c = all.items.find((item) => item.name === 'c @ local')
    if (!c) throw new Error('seed failed')
    // C's local holds "otto @ local": Otto may see the place, though he does not manage it.
    assert.equal(await locationShowsItemTo(db, c.locationId, otto), true)
  })
})
