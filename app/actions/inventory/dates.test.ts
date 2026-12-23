import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestClient, testOrigin } from '../../../test/app.ts'
import { signIn } from '../../../test/auth.ts'
import { createActiveCollectif } from '../../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../../test/database.ts'
import { createTestItem } from '../../../test/items.ts'
import { createTestLocation } from '../../../test/locations.ts'
import { createActiveUser } from '../../../test/users.ts'
import { createOuting, setItemTracking } from '../../data/availability.ts'
import { addDays, dayOfMonth, today } from '../../days.ts'
import { routes } from '../../routes.ts'

describe('the search with dates (US-1.4.6)', () => {
  let db: Database
  let zoe: TestClient
  let lyre: string
  let cable: string
  const first = addDays(today(), 10)
  const last = addDays(today(), 12)

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const rita = (await createActiveUser(db, 'Rita', 'rita@example.org')).id
    await createActiveUser(db, 'Zoé', 'zoe@example.org')
    const frog = await createActiveCollectif(db, 'Frog', rita)
    const place = await createTestLocation(db, { collectifId: frog.id })
    const add = async (name: string, quantity: number) =>
      (
        await createTestItem(db, {
          locationId: place.id,
          owner: { collectifId: frog.id },
          createdBy: rita,
          name,
          quantity,
        })
      ).id
    lyre = await add('Lyre', 7)
    cable = await add('Câble', 3)
    // Zoé belongs to no collectif: she only gets the cards of what is open to everyone.
    await db.exec(sql`update items set visibility = 'public'`)
    await setItemTracking(db, lyre, true)
    await createOuting(db, {
      ownerId: frog.id,
      label: 'Bal secret',
      first: addDays(first, 1),
      last: addDays(first, 1),
      kitIds: [],
      items: [{ id: lyre, quantity: 5 }],
      by: rita,
    })
    const app = createTestApp(db)
    zoe = app.client()
    await signIn(app, zoe, 'zoe@example.org')
  })
  after(async () => {
    await db.close()
  })

  const search = async (query: Record<string, string> = {}) =>
    (await zoe.get(`${routes.inventory.index.href()}?${new URLSearchParams(query)}`)).text

  it('says nothing about availability without dates', async () => {
    const html = await search()
    assert.doesNotMatch(html, /free-strip|>Libres</)
    assert.match(html, />Qté/)
  })

  it('keeps every result, with what is free over the whole stay, or « ? »', async () => {
    for (const vue of ['', 'grille']) {
      const html = await search({ du: first, au: last, vue })
      assert.match(html, /2 objets/)
      assert.match(html, /<span class="free-some">2 \/ 7<\/span>/)
      assert.match(html, /Non indiqué<\/span> \/ 3/)
      assert.doesNotMatch(html, /Bal secret/)
    }
  })

  it('draws two weeks from three days before, the stay highlighted', async () => {
    const html = await search({ du: first, au: last })
    const header = /<span aria-hidden="true" class="strip-days">(.*?)<\/th>/s.exec(html)?.[1] ?? ''
    const days = [...header.matchAll(/<span( class="free-asked")?>(\d+)</g)]
    assert.equal(days.length, 14)
    assert.equal(days[0]?.[2], String(dayOfMonth(addDays(first, -3))))
    assert.equal(days.filter((day) => day[1]).length, 3)
    assert.equal(html.match(/class="bar-some"/g)?.length, 1)
    assert.equal(html.match(/class="bar-all"/g)?.length, 13)
    assert.equal(html.match(/class="bar-unknown"/g)?.length, 14)
  })

  it('passes the dates on to an item that shows its availability', async () => {
    const html = await search({ du: first, au: last })
    assert.ok(html.includes(`href="/materiel/${lyre}?du=${first}&amp;au=${last}"`))
    assert.ok(html.includes(`href="/materiel/${cable}"`))
  })

  it('keeps the dates with the filters, and the filters with the dates', async () => {
    const html = await search({ q: 'lyre', tri: '-nom', du: first, au: last })
    assert.match(html, /1 objet</)
    const form = /<form[^>]*class="dates-form">(.*?)<\/form>/s.exec(html)?.[1] ?? ''
    assert.deepEqual(
      [...form.matchAll(/type="hidden" name="([^"]+)"/g)].map((field) => field[1]),
      ['q', 'tri'],
    )
    assert.match(html, /<a href="\/inventaire\?q=lyre&amp;tri=-nom"[^>]*class="chip">Dates : /)
  })

  it('hides only what is known to be too few (US-1.5.5)', async () => {
    const names = (html: string) =>
      [...html.matchAll(/<strong>([^<]+)<\/strong><\/a>/g)].map((match) => match[1])
    const dates = { du: first, au: last }
    assert.deepEqual(names(await search({ ...dates, combien: '2' })), ['Câble', 'Lyre'])
    // 2 lyres are left over these days, 7 in all; nobody knows for the 3 cables.
    assert.deepEqual(names(await search({ ...dates, combien: '3' })), ['Câble'])
    assert.deepEqual(names(await search({ combien: '4' })), ['Lyre'])
    assert.equal(names(await search({ combien: '-1' })).length, 2)
    const html = await search({ ...dates, combien: '2' })
    assert.ok(html.includes(`du=${first}&amp;au=${last}&amp;combien=2"`))
  })

  it('says what is wrong with the dates, and still lists the results', async () => {
    const html = await search({ du: last, au: first })
    assert.match(html, /<title>Erreur : Rechercher/)
    assert.match(html, /role="alert"[^>]*>La fin est avant le début/)
    assert.match(html, /2 objets/)
    assert.doesNotMatch(html, /free-strip/)
  })

  it('goes back from a shared card to the search it came from', async () => {
    const from = `${routes.inventory.index.href()}?du=${first}&au=${last}`
    const url = routes.items.show.href({ itemId: lyre })
    const card = (await zoe.get(url, { Referer: testOrigin + from })).text
    assert.ok(card.includes(`href="${from.replace('&', '&amp;')}"`))
  })
})
