// QR codes per piece (US-1.1.1 to US-1.1.4): every piece has a code, its label sheet prints it, a
// scan leads to the piece for whoever sees its item, and a printed piece is never deleted.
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
import { decideMembership, requestMembership } from '../../data/members.ts'
import type { Item, Location, User } from '../../data/tables.ts'
import { setStock } from '../../data/units.ts'
import { drawQr, formatPieceCode, normalizePieceCode } from '../../qr/qr.ts'
import { routes } from '../../routes.ts'

describe('QR codes per piece (US-1.1)', () => {
  let db: Database
  let app: TestApp
  let rita: User
  let mia: User
  let local: Location
  let strips: Item
  let rital: TestClient
  let miac: TestClient

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    mia = await createActiveUser(db, 'Mia', 'mia@example.org')
    const frog = await createActiveCollectif(db, 'Frog', rita.id)
    await requestMembership(db, mia.id, frog.id)
    await decideMembership(db, {
      userId: mia.id,
      collectifId: frog.id,
      from: { status: 'pending' },
      status: 'active',
      decidedBy: rita.id,
    })
    local = await createTestLocation(db, { collectifId: frog.id }, 'Local')
    strips = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
      name: 'Barre LED',
      ref: 'LED',
      quantity: 3,
    })
    app = createTestApp(db)
    rital = app.client()
    miac = app.client()
    await signIn(app, rital, 'rita@example.org')
    await signIn(app, miac, 'mia@example.org')
  })
  after(async () => {
    await db.close()
  })

  async function pieces() {
    const result = await db.exec(sql`
      select id, code, labelled_at, retired_at from item_units
      where item_id = ${strips.id} order by created_at, id
    `)
    return (result.rows ?? []).map((row) => ({
      id: String(row.id),
      code: String(row.code),
      printed: row.labelled_at != null,
      retired: row.retired_at != null,
    }))
  }

  it('gives every piece its own eight-character code', async () => {
    const codes = (await pieces()).map((piece) => piece.code)
    assert.equal(codes.length, 3)
    assert.equal(new Set(codes).size, 3)
    for (const code of codes) assert.match(code, /^[0-9A-HJKMNP-TV-Z]{8}$/)
  })

  it('reads a code as typed: lower case, a space or a dash, O for 0 and I or L for 1', () => {
    assert.equal(normalizePieceCode('7k2m-9qxc'), '7K2M9QXC')
    assert.equal(normalizePieceCode('7K2M 9QXC'), '7K2M9QXC')
    assert.equal(normalizePieceCode('OIL2M9QX'), '0112M9QX')
    assert.equal(normalizePieceCode('7K2M9QX'), null)
    assert.equal(normalizePieceCode('7K2M9QX!'), null)
    assert.equal(formatPieceCode('7K2M9QXC'), '7K2M 9QXC')
    const qr = drawQr('https://assomatos.example/q/7K2M9QXC')
    assert.ok(qr.size >= 25)
    assert.match(qr.path, /^M\d+ \d+h\d+v1h-\d+z/)
  })

  it('leads a scan to the piece for whoever sees its item, as typed or as printed', async () => {
    const [first] = await pieces()
    const code = String(first?.code)
    const page = await miac.get(routes.pieces.show.href({ code }))
    assert.equal(page.status, 200)
    assert.match(page.text, /Barre LED/)
    assert.match(page.text, new RegExp(formatPieceCode(code)))
    assert.match(page.text, /Local/)
    assert.doesNotMatch(page.text, /12 rue Secrète/)
    const typed = await miac.get(
      `/q/${code.toLowerCase().slice(0, 4)}-${code.toLowerCase().slice(4)}`,
    )
    assert.equal(typed.status, 200)
  })

  it('lets its managers say on the spot where the piece is, or in which state', async () => {
    const cave = await createTestLocation(db, { collectifId: local.collectif_id ?? '' }, 'Cave')
    const [first] = await pieces()
    const path = routes.pieces.show.href({ code: String(first?.code) })
    const page = (await miac.get(path)).text
    assert.match(page, new RegExp(`href="${path}\\?action=deplacer#exemplaire"`))
    assert.match(page, new RegExp(`href="${path}\\?action=etat#exemplaire"`))
    assert.doesNotMatch(page, /action=retirer/)
    assert.match((await miac.get(`${path}?action=deplacer`)).text, /<option[^>]*>Cave · Rennes/)

    const moved = await miac.post(path, { intent: 'deplacer', to: cave.id })
    assert.equal(moved.location, path)
    await miac.post(path, { intent: 'etat', condition: 'broken' })
    const after = (await miac.get(path)).text
    assert.match(after, />Cave<\/a>/)
    assert.match(after, /<dt>État<\/dt><dd>Hors service/)
    // This very piece, not another of the bulk.
    const row = await db.exec(sql`
      select id from item_units where item_id = ${strips.id} and location_id = ${cave.id}
    `)
    assert.deepEqual(row.rows, [{ id: first?.id }])

    const refused = await miac.post(path, { intent: 'etat', condition: 'nimporte' })
    assert.equal(refused.status, 400)
    assert.equal((await miac.post(path, { intent: 'retirer', reason: 'sold' })).status, 403)
  })

  it('sends a visitor to sign in and back, and answers 404 to an outsider or an unknown code', async () => {
    const [first] = await pieces()
    const path = routes.pieces.show.href({ code: String(first?.code) })
    const visitor = await app.client().get(path)
    assert.equal(visitor.status, 303)
    assert.match(visitor.location ?? '', /connexion\?suite=/)

    await createActiveUser(db, 'Out', 'out@example.org')
    const outsider = app.client()
    await signIn(app, outsider, 'out@example.org')
    assert.equal((await outsider.get(path)).status, 404)
    assert.equal((await miac.get(routes.pieces.show.href({ code: 'ZZZZZZZZ' }))).status, 404)
    assert.equal((await miac.get(routes.pieces.show.href({ code: 'pas-un-code' }))).status, 404)
  })

  it('prints a sheet of labels, one per piece, and remembers they were printed', async () => {
    const sheet = await miac.get(routes.labels.item.href({ itemId: strips.id }))
    assert.equal(sheet.status, 200)
    assert.equal((sheet.text.match(/class="piece-label"/g) ?? []).length, 3)
    assert.match(sheet.text, /Code QR de Barre LED/)
    assert.ok((await pieces()).every((piece) => piece.printed))

    const fresh = await miac.get(`${routes.labels.item.href({ itemId: strips.id })}?nouveaux=1`)
    assert.match(fresh.text, /Toutes les étiquettes ont déjà été imprimées/)
  })

  it('prints a place sheet for its managers only', async () => {
    assert.equal(
      (await rital.get(routes.labels.location.href({ locationId: local.id }))).status,
      200,
    )
    assert.equal(
      (await miac.get(routes.labels.location.href({ locationId: local.id }))).status,
      403,
    )
    assert.match(
      (await rital.get(routes.locations.show.href({ locationId: local.id }))).text,
      /Étiquettes QR/,
    )
  })

  it('never deletes a printed piece to lower a quantity: it is retired and its code still answers', async () => {
    await miac.get(routes.labels.item.href({ itemId: strips.id }))
    await setStock(db, strips.id, {
      quantity: 1,
      condition: undefined,
      serialNumber: null,
      locationId: null,
    })
    const after = await pieces()
    assert.equal(after.length, 3)
    assert.equal(after.filter((piece) => piece.retired).length, 2)
    const retired = after.find((piece) => piece.retired)
    const page = await miac.get(routes.pieces.show.href({ code: String(retired?.code) }))
    assert.match(page.text, /Retiré le/)
  })

  it('deletes an unprinted piece first when a quantity goes down', async () => {
    const [first] = await pieces()
    await db.exec(sql`update item_units set labelled_at = now() where id = ${String(first?.id)}`)
    await setStock(db, strips.id, {
      quantity: 2,
      condition: undefined,
      serialNumber: null,
      locationId: null,
    })
    const after = await pieces()
    assert.equal(after.length, 2)
    assert.ok(after.some((piece) => piece.id === first?.id && !piece.retired))
  })
})
