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
import { createOuting, setItemTracking } from '../../data/availability.ts'
import { addDays, addMonths, formatDays, monthOf, today } from '../../days.ts'
import { routes } from '../../routes.ts'
import { askMessage } from './free-days.ts'

/** The message box as shown, without the entities. */
function messageIn(html: string): string {
  return /<textarea id="field-message"[^>]*>([^<]*)</.exec(html)?.[1] ?? 'no form'
}

describe('an item’s free days (US-1.4.4, US-1.4.5)', () => {
  let db: Database
  let app: TestApp
  let rita: TestClient
  let zoe: TestClient
  let lyre: string
  // Always next month, so that the whole month is still to come.
  const month = addMonths(today(), 1)
  const tenth = addDays(month, 9)
  const twelfth = addDays(month, 11)

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const ritaId = (await createActiveUser(db, 'Rita', 'rita@example.org')).id
    await createActiveUser(db, 'Zoé', 'zoe@example.org')
    const frog = await createActiveCollectif(db, 'Frog', ritaId)
    const place = await createTestLocation(db, { collectifId: frog.id }, 'Local secret')
    lyre = (
      await createTestItem(db, {
        locationId: place.id,
        owner: { collectifId: frog.id },
        createdBy: ritaId,
        name: 'Lyre',
        quantity: 7,
      })
    ).id
    await db.exec(sql`update items set visibility = 'public' where id = ${lyre}`)
    await setItemTracking(db, lyre, true)
    await createOuting(db, {
      ownerId: frog.id,
      label: 'Bal secret',
      first: tenth,
      last: twelfth,
      kitIds: [],
      items: [{ id: lyre, quantity: 5 }],
      by: ritaId,
    })
    app = createTestApp(db)
    rita = app.client()
    zoe = app.client()
    await signIn(app, rita, 'rita@example.org')
    await signIn(app, zoe, 'zoe@example.org')
  })
  after(async () => {
    await db.close()
  })

  const page = async (client: TestClient, query: Record<string, string> = {}) => {
    const response = await client.get(
      `${routes.items.show.href({ itemId: lyre })}?${new URLSearchParams(query)}`,
    )
    assert.equal(response.status, 200)
    return response.text
  }

  it('gives outsiders the numbers of each day, never whom or what for', async () => {
    for (const vue of ['mois', 'barres']) {
      const html = await page(zoe, { vue, mois: month.slice(0, 7) })
      assert.match(html, /2 libres sur 7/)
      assert.match(html, /7 libres sur 7/)
      assert.doesNotMatch(html, /Bal secret|Local secret|vue=agenda|Noter une sortie/)
    }
  })

  it('shows nothing while its owner does not show it', async () => {
    await setItemTracking(db, lyre, false)
    for (const client of [rita, zoe]) {
      assert.doesNotMatch(await page(client, { du: tenth }), /id="disponibilite"|libres? sur/)
    }
  })

  it('fills in the message once enough pieces are free', async () => {
    const dates = { du: tenth, au: twelfth }
    const enough = await page(zoe, { ...dates, combien: '2' })
    assert.match(enough, /<p role="status"[^>]*>2 libres sur 7</)
    assert.match(enough, /href="#ecrire"[^>]*>Demander</)
    assert.ok(messageIn(enough).includes(`2 × « Lyre » du ${formatDays(tenth, twelfth)}`))

    const short = await page(zoe, { ...dates, combien: '3' })
    assert.match(short, /<p role="status" class="free-none">2 libres sur 7</)
    assert.doesNotMatch(short, />Demander</)
    assert.equal(messageIn(short), '')
  })

  it('leads the owner’s people to note an outing over the same days', async () => {
    const html = await page(rita, { du: tenth, au: twelfth, combien: '2' })
    assert.match(html, /href="[^"]*vue=agenda[^"]*"[^>]*>Noter une sortie</)
    assert.doesNotMatch(html, />Demander</)
  })

  it('says what is wrong with the dates, and never breaks on a bad address', async () => {
    const cases: [Record<string, string>, RegExp][] = [
      [{ du: twelfth, au: tenth }, /La fin est avant le début/],
      [{ du: addDays(today(), -1) }, /Cette date est passée/],
      [{ du: '2027-02-30' }, /Indiquez une date/],
      [{ du: tenth, au: addDays(tenth, 366) }, /Un an au maximum/],
      [{ du: tenth, combien: '-2' }, /Indiquez un nombre entier/],
    ]
    for (const [query, error] of cases) {
      const html = await page(zoe, query)
      assert.match(html, error)
      assert.doesNotMatch(html, />Demander</)
    }
    assert.match(await page(zoe, { mois: "2027-13'--", vue: 'x' }), /class="free-month"/)
  })

  it('stays between this month and two years ahead', async () => {
    assert.doesNotMatch(await page(zoe, { mois: '2020-01' }), /Mois précédent/)
    const far = await page(zoe, { mois: '2090-01' })
    assert.doesNotMatch(far, /Mois suivant/)
    assert.match(far, /Mois précédent/)
    assert.equal(monthOf(month), month)
  })

  it('chooses a stay in two touches: a day, then a later one', async () => {
    const first = await page(zoe, { du: tenth, au: tenth })
    assert.ok(first.includes(`du=${tenth}&amp;au=${twelfth}`))
    const both = await page(zoe, { du: tenth, au: twelfth })
    assert.ok(both.includes(`du=${twelfth}&amp;au=${twelfth}`), 'a third touch starts again')
  })
})

describe('the message to the owner (US-1.4.5)', () => {
  it('names the item, the days and the number, one piece without a count', () => {
    const asked = { quantity: 1, first: '2027-04-10', last: '2027-04-10', free: 1 }
    assert.equal(
      askMessage('Lyre', asked),
      'Bonjour,\n\nJ’aimerais emprunter « Lyre » le 10 avril 2027.\n',
    )
    assert.equal(askMessage('Lyre', { ...asked, quantity: 2 }), '')
    assert.equal(askMessage('Lyre', null), '')
  })
})
