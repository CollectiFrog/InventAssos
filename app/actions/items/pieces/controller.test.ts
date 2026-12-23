// An item's pieces, managed from its page (US-0.11.2 to US-0.11.6): bulk, labelled or in a kit.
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
import { addPiecesToKit, createKit, findKit } from '../../../data/kits.ts'
import type { Collectif, Item, Location, User } from '../../../data/tables.ts'
import { labelPiece, listStockGroups } from '../../../data/units.ts'
import { routes } from '../../../routes.ts'

describe('pieces of an item (US-0.11.2 to US-0.11.6)', () => {
  let db: Database
  let app: TestApp
  let rita: TestClient
  let ritaUser: User
  let frog: Collectif
  let local: Location
  let cave: Location
  let strips: Item

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    ritaUser = await createActiveUser(db, 'Rita', 'rita@example.org')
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

  const show = () => routes.items.show.href({ itemId: strips.id })
  const post = (fields: Record<string, string>) =>
    rita.post(routes.items.pieces.action.href({ itemId: strips.id }), fields)
  /** The key of the bulk at the Local, condition not stated, outside kits. */
  const bulk = () => `${local.id}..`

  /** Labels one piece of the bulk and returns its ID. */
  async function labelled(label: string): Promise<string> {
    const group = { itemId: strips.id, locationId: local.id, condition: null }
    return String(await labelPiece(db, group, label, null))
  }
  /** A kit at the Local holding `count` of the strips. */
  async function kitWith(count: number): Promise<string> {
    const id = await createKit(db, {
      owner: { collectifId: frog.id },
      label: 'LOT-A',
      locationId: local.id,
    })
    const kit = await findKit(db, id)
    if (kit) await addPiecesToKit(db, kit, strips.id, count)
    return id
  }
  /** Where the pieces are: place, kit, how many in bulk, labels. */
  async function stock() {
    return (await listStockGroups(db, strips.id)).map((g) => [
      g.locationName,
      g.kitLabel,
      g.anonymous,
      g.labelled.map((p) => p.label).join(' '),
    ])
  }

  it('lists the pieces by place on the item page, with what each row allows', async () => {
    await labelled('STRIP-07')
    await kitWith(2)
    const html = (await rita.get(show())).text

    assert.match(html, /Exemplaires <span class="count">10<\/span>/)
    assert.match(html, /<th scope="rowgroup" colspan="4"><a href="\/lieux\/[^"]+">Local<\/a>/i)
    assert.match(html, /<span class="tag piece-tag">STRIP-07<\/span>/)
    assert.match(html, /<a href="\/lots\/[^"]+" class="tag">Lot · LOT-A<\/a>/)
    const menus = [...html.matchAll(/<ul class="filter-options">(.*?)<\/ul>/gs)].map((menu) =>
      [...(menu[1] ?? '').matchAll(/action=([a-z-]+)/g)].map((link) => link[1]),
    )
    // The first menu is the item's own.
    assert.deepEqual(menus.slice(1), [
      ['deplacer', 'etat', 'etiqueter', 'lot', 'retirer'],
      ['deplacer', 'etat', 'etiqueter', 'lot', 'retirer'],
      ['deplacer-lot', 'sortir', 'etat', 'etiqueter', 'retirer'],
    ])
  })

  it('opens the chosen form under its row, and none for an action the row does not offer', async () => {
    const open = (action: string) => rita.get(`${show()}?exemplaire=${bulk()}&action=${action}`)
    const html = (await open('deplacer')).text
    assert.match(html, /<form[^>]*id="exemplaire"/)
    assert.match(html, /Combien, sur 10/)
    assert.match(html, /<option value="[^"]+"[^>]*>Cave · Rennes/)
    assert.doesNotMatch(html, /<option value="[^"]+"[^>]*>Local · Rennes/)

    assert.doesNotMatch((await open('sortir')).text, /id="exemplaire"/)
    assert.doesNotMatch((await open('nimporte')).text, /id="exemplaire"/)
  })

  it('leads the former pieces page to the list, for whoever sees the item', async () => {
    const old = routes.items.pieces.index.href({ itemId: strips.id })
    assert.equal((await rita.get(old)).location, `${show()}#exemplaires`)
    const val = app.client()
    await signIn(app, val, 'val@example.org')
    assert.equal((await val.get(old)).status, 404)
  })

  it('moves part of the bulk, and the item keeps the rest', async () => {
    const response = await post({
      intent: 'deplacer',
      exemplaire: bulk(),
      count: '3',
      to: cave.id,
    })
    assert.equal(response.status, 303)
    assert.equal(response.location, `${show()}#exemplaires`)
    assert.deepEqual(await stock(), [
      ['Local', null, 7, ''],
      ['Cave', null, 3, ''],
    ])
    assert.equal((await findItemById(db, strips.id))?.location_id, local.id)
    const html = (await rita.get(show())).text
    assert.match(html, /3 exemplaires déplacés vers « Cave »\./)
    assert.match(html, /3 exemplaires déplacés de « Local » vers « Cave »/)
  })

  it('moves one labelled piece on its own', async () => {
    const piece = await labelled('STRIP-07')
    await post({ intent: 'deplacer', exemplaire: piece, to: cave.id })
    assert.deepEqual(await stock(), [
      ['Local', null, 9, ''],
      ['Cave', null, 0, 'STRIP-07'],
    ])
  })

  it('moves a whole kit, or takes a piece out of it, here or elsewhere', async () => {
    const kit = await kitWith(3)
    const inKit = (place: Location) => `${place.id}..${kit}`
    await post({ intent: 'deplacer-lot', exemplaire: inKit(local), to: cave.id })
    assert.deepEqual(await stock(), [
      ['Local', null, 7, ''],
      ['Cave', 'LOT-A', 3, ''],
    ])

    await post({ intent: 'sortir', exemplaire: inKit(cave), count: '1', to: cave.id })
    await post({ intent: 'sortir', exemplaire: inKit(cave), count: '1', to: local.id })
    assert.deepEqual(await stock(), [
      ['Local', null, 8, ''],
      ['Cave', null, 1, ''],
      ['Cave', 'LOT-A', 1, ''],
    ])
    // A piece in a kit never moves without leaving it.
    const refused = await post({ intent: 'deplacer', exemplaire: inKit(cave), to: local.id })
    assert.equal(refused.status, 403)
  })

  it('puts pieces in a kit, which they join, or in a new one made on the spot', async () => {
    const kit = await kitWith(1)
    const piece = await labelled('STRIP-07')
    await post({ intent: 'deplacer-lot', exemplaire: `${local.id}..${kit}`, to: cave.id })
    await post({ intent: 'lot', exemplaire: piece, kit })
    await post({
      intent: 'lot',
      exemplaire: bulk(),
      count: '2',
      kit: 'nouveau',
      kitName: 'LOT-B valise bleue',
    })
    assert.deepEqual(await stock(), [
      ['Local', null, 6, ''],
      ['Cave', 'LOT-A', 1, 'STRIP-07'],
      ['Local', 'LOT-B valise bleue', 2, ''],
    ])

    const taken = await post({
      intent: 'lot',
      exemplaire: bulk(),
      count: '1',
      kit: 'nouveau',
      kitName: 'lot-a',
    })
    assert.equal(taken.status, 400)
    assert.match(taken.text, /Vous avez déjà un lot de ce nom/)
  })

  it('records a condition change for some pieces or one, with its report', async () => {
    await post({
      intent: 'etat',
      exemplaire: bulk(),
      count: '2',
      condition: 'repair',
      note: 'ne s’allument plus',
    })
    const piece = await labelled('STRIP-07')
    await post({ intent: 'etat', exemplaire: piece, condition: 'worn' })

    const groups = await listStockGroups(db, strips.id)
    assert.ok(groups.some((g) => g.condition === 'repair' && g.anonymous === 2))
    assert.ok(groups.some((g) => g.condition === 'worn' && g.labelled.length === 1))
    const reports = await db.exec(
      sql`select quantity, note, unit_id from condition_reports order by reported_at`,
    )
    assert.deepEqual(reports.rows, [
      { quantity: 2, note: 'ne s’allument plus', unit_id: null },
      { quantity: 1, note: null, unit_id: piece },
    ])
    const html = (await rita.get(show())).text
    assert.match(html, /class="status-badge status-broken">.*?À réparer/s)
    assert.match(html, /2 exemplaires notés « À réparer »/)
  })

  it('labels a piece, corrects its label, and gives it back to the bulk', async () => {
    await post({ intent: 'etiqueter', exemplaire: bulk(), label: 'STRIP-07', serial: 'SN-7' })
    const again = await post({ intent: 'etiqueter', exemplaire: bulk(), label: 'strip-07' })
    assert.equal(again.status, 400)
    assert.match(again.text, /porte déjà cette étiquette/)
    const sameSerial = await post({
      intent: 'etiqueter',
      exemplaire: bulk(),
      label: 'STRIP-08',
      serial: 'SN-7',
    })
    assert.equal(sameSerial.status, 400)
    assert.match(sameSerial.text, /a déjà ce numéro/)

    const pieces = async () => (await listStockGroups(db, strips.id)).flatMap((g) => g.labelled)
    const id = (await pieces())[0]?.id ?? ''
    // Its own label in another case is not a conflict.
    await post({ intent: 'etiqueter', exemplaire: id, label: 'Strip-07 bis', serial: 'SN-7' })
    assert.deepEqual(await pieces(), [{ id, label: 'Strip-07 bis', serialNumber: 'SN-7' }])
    const keepsSerial = await post({ intent: 'etiqueter', exemplaire: id, label: '', serial: 'X' })
    assert.equal(keepsSerial.status, 400)
    await post({ intent: 'etiqueter', exemplaire: id, label: '', serial: '' })
    assert.deepEqual(await stock(), [['Local', null, 10, '']])
  })

  it('retires sold pieces and deletes mistakes, and never takes more than the row holds', async () => {
    const piece = await labelled('STRIP-07')
    await post({ intent: 'retirer', exemplaire: piece, reason: 'sold' })
    await post({ intent: 'retirer', exemplaire: bulk(), count: '1', reason: 'sold' })
    await post({ intent: 'retirer', exemplaire: bulk(), count: '1', reason: 'error' })
    const tooMany = await post({
      intent: 'retirer',
      exemplaire: bulk(),
      count: '50',
      reason: 'lost',
    })

    assert.equal(tooMany.status, 400)
    assert.match(tooMany.text, /Il n’y en a que 7\./)
    // The refused form is still open under its row, as typed.
    assert.match(tooMany.text, /name="count"[^>]*value="50"/)
    const rows = await db.exec(sql`
      select count(*)::int as total, count(retired_at)::int as retired from item_units
      where item_id = ${strips.id}
    `)
    assert.deepEqual(rows.rows?.[0], { total: 9, retired: 2 })
    assert.equal((await findItemById(db, strips.id))?.quantity, 7)
  })

  it('adds pieces in a place and a state, and logs how many (US-1.6.8)', async () => {
    const form = (await rita.get(`${show()}?action=ajouter`)).text
    assert.match(form, new RegExp(`<option value="${local.id}" selected>`))
    const response = await post({ intent: 'ajouter', count: '3', to: cave.id, condition: 'repair' })
    assert.equal(response.status, 303)
    assert.deepEqual(await stock(), [
      ['Local', null, 10, ''],
      ['Cave', null, 3, ''],
    ])
    assert.equal((await listStockGroups(db, strips.id))[1]?.condition, 'repair')
    assert.match((await rita.get(show())).text, /3 exemplaires ajoutés à « Cave »\./)
    const log = await db.exec(sql`
      select payload from audit_log where action = 'item.pieces_added'
    `)
    assert.deepEqual(log.rows?.[0]?.payload, { count: 3, toLocationId: cave.id })
  })

  it('refuses a number out of range, and a place of someone else', async () => {
    for (const [count, message] of [
      ['0', /Au moins 1\./],
      ['', /Indiquez un nombre entier\./],
      ['9990', /Au plus 9989 de plus\./],
    ] as const) {
      const refused = await post({ intent: 'ajouter', count, to: cave.id })
      assert.equal(refused.status, 400, count)
      assert.match(refused.text, message)
    }
    const elsewhere = await post({ intent: 'ajouter', count: '1', to: strips.id })
    assert.equal(elsewhere.status, 403)
    assert.equal((await findItemById(db, strips.id))?.quantity, 10)
  })

  it('goes back to the list when the pieces changed meanwhile', async () => {
    const piece = await labelled('STRIP-07')
    await post({ intent: 'retirer', exemplaire: piece, reason: 'lost' })
    const late = await post({ intent: 'deplacer', exemplaire: piece, to: cave.id })
    assert.equal(late.status, 303)
    assert.match((await rita.get(show())).text, /ont changé entre-temps/)
  })

  it('moves everything outside kits to one place, even where some already are', async () => {
    await kitWith(2)
    await post({ intent: 'deplacer', exemplaire: bulk(), count: '3', to: cave.id })
    const page = await rita.get(`${show()}?action=tout-deplacer`)
    assert.match(page.text, /Tout déplacer<span class="status"> 8 exemplaires hors lot<\/span>/)
    await rita.post(routes.items.move.action.href({ itemId: strips.id }), { locationId: local.id })
    assert.deepEqual(await stock(), [
      ['Local', null, 8, ''],
      ['Local', 'LOT-A', 2, ''],
    ])
  })

  it('refuses a place the person may not store in, and an outsider altogether', async () => {
    const val = app.client()
    await signIn(app, val, 'val@example.org')
    const valUser = await db.exec(sql`select id from users where email = 'val@example.org'`)
    const home = await createTestLocation(db, { userId: String(valUser.rows?.[0]?.id) }, 'Chez Val')
    const fields = { intent: 'deplacer', exemplaire: bulk(), count: '1' }
    assert.equal((await post({ ...fields, to: home.id })).status, 403)
    const action = routes.items.pieces.action.href({ itemId: strips.id })
    assert.equal((await val.post(action, { ...fields, to: cave.id })).status, 404)
    assert.deepEqual(await stock(), [['Local', null, 10, '']])
  })

  it('keeps kits to those who manage their owner’s, whoever else may change the item', async () => {
    // Val's item, kept at the Local: Rita manages the place, not Val's kits.
    const valUser = await db.exec(sql`select id from users where email = 'val@example.org'`)
    const valId = String(valUser.rows?.[0]?.id)
    const amp = await createTestItem(db, {
      locationId: local.id,
      owner: { userId: valId },
      createdBy: valId,
      name: 'Ampli de Val',
      quantity: 2,
    })
    const kitId = await createKit(db, {
      owner: { userId: valId },
      label: 'Valise de Val',
      locationId: local.id,
    })
    const kit = await findKit(db, kitId)
    if (kit) await addPiecesToKit(db, kit, amp.id, 1)

    const html = (await rita.get(routes.items.show.href({ itemId: amp.id }))).text
    assert.match(html, /<span class="tag">Lot · Valise de Val<\/span>/)
    assert.doesNotMatch(html, /action=(lot|sortir|deplacer-lot)#/)
    for (const intent of ['sortir', 'deplacer-lot']) {
      const response = await rita.post(routes.items.pieces.action.href({ itemId: amp.id }), {
        intent,
        exemplaire: `${local.id}..${kitId}`,
        count: '1',
        to: cave.id,
      })
      assert.equal(response.status, 403, intent)
    }
    const into = await rita.post(routes.items.pieces.action.href({ itemId: amp.id }), {
      intent: 'lot',
      exemplaire: `${local.id}..`,
      count: '1',
      kit: kitId,
    })
    assert.equal(into.status, 403)
  })
})
