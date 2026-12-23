// Sharing beyond one's collectifs (US-1.3.1 to US-1.3.4, ADR 0043): private by default; a collectif
// opens its equipment to partner collectifs or to everyone, an item keeps its own setting, a person
// chooses for their own items; outsiders get a card without the place, the pieces or the history.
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
import { decideMembership, requestMembership } from '../../../data/members.ts'
import type { Collectif, Item, Location, User } from '../../../data/tables.ts'
import { setUserRole } from '../../../data/users.ts'
import { routes } from '../../../routes.ts'

describe('sharing beyond one’s collectifs (US-1.3)', () => {
  let db: Database
  let app: TestApp
  let rita: User
  let mia: User
  let frog: Collectif
  let toad: Collectif
  let local: Location
  let speaker: Item
  let rital: TestClient
  let miac: TestClient
  let ottoc: TestClient
  let zoec: TestClient
  let monac: TestClient

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    mia = await createActiveUser(db, 'Mia', 'mia@example.org')
    const otto = await createActiveUser(db, 'Otto', 'otto@example.org')
    await createActiveUser(db, 'Zoe', 'zoe@example.org')
    const mona = await createActiveUser(db, 'Mona', 'mona@example.org')
    await setUserRole(db, mona.id, 'moderator')
    frog = await createActiveCollectif(db, 'Frog', rita.id)
    toad = await createActiveCollectif(db, 'Toad', otto.id)
    await requestMembership(db, mia.id, frog.id)
    await decideMembership(db, {
      userId: mia.id,
      collectifId: frog.id,
      from: { status: 'pending' },
      status: 'active',
      decidedBy: rita.id,
    })
    local = await createTestLocation(db, { collectifId: frog.id }, 'Local secret')
    speaker = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
      name: 'Enceinte',
    })
    app = createTestApp(db)
    rital = app.client()
    miac = app.client()
    ottoc = app.client()
    zoec = app.client()
    monac = app.client()
    await signIn(app, rital, 'rita@example.org')
    await signIn(app, miac, 'mia@example.org')
    await signIn(app, ottoc, 'otto@example.org')
    await signIn(app, zoec, 'zoe@example.org')
    await signIn(app, monac, 'mona@example.org')
  })
  after(async () => {
    await db.close()
  })

  const itemPage = () => routes.items.show.href({ itemId: speaker.id })
  const sharingForm = () => routes.collectifs.sharing.index.href({ slug: frog.slug })
  const sharingAction = () => routes.collectifs.sharing.action.href({ slug: frog.slug })

  async function searchNames(client: TestClient) {
    const page = await client.get(routes.inventory.index.href())
    return page.text
  }

  it('keeps a collectif’s equipment private by default', async () => {
    assert.equal((await zoec.get(itemPage())).status, 404)
    assert.doesNotMatch(await searchNames(zoec), /Enceinte/)
  })

  it('opens the equipment to everyone as a card: no place, no pieces, no history', async () => {
    await rital.get(sharingForm())
    const saved = await rital.post(sharingAction(), { niveau: 'public' })
    assert.equal(saved.status, 303)
    const card = await zoec.get(itemPage())
    assert.equal(card.status, 200)
    assert.match(card.text, /Contacter le propriétaire/)
    assert.match(card.text, /Écrire à Frog/)
    assert.doesNotMatch(card.text, /Local secret|Historique|exemplaires|12 rue Secrète/)
    assert.match(await searchNames(zoec), /Enceinte/)
    assert.doesNotMatch(await searchNames(zoec), /Local secret/)
    // Every other page of the item stays closed.
    assert.equal((await zoec.get(routes.locations.show.href({ locationId: local.id }))).status, 404)
    assert.equal(
      (await zoec.get(routes.items.pieces.index.href({ itemId: speaker.id }))).status,
      404,
    )
    const code = (await db.exec(sql`select code from item_units where item_id = ${speaker.id}`))
      .rows?.[0]?.code
    assert.equal((await zoec.get(routes.pieces.show.href({ code: String(code) }))).status, 404)
    // The card can write to its owner.
    await zoec.get(itemPage())
    const sent = await zoec.post(routes.items.contact.href({ itemId: speaker.id }), {
      message: 'Disponible samedi ?',
    })
    assert.equal(sent.status, 303)
    assert.ok(app.mailer.outbox.some((mail) => /Disponible samedi/.test(mail.text)))
  })

  it('shares with partner collectifs only, and back to members only', async () => {
    await rital.get(sharingForm())
    const none = await rital.post(sharingAction(), { niveau: 'partners' })
    assert.equal(none.status, 400)
    assert.match(none.text, /Cochez au moins un collectif/)
    await rital.get(sharingForm())
    await rital.post(sharingAction(), { niveau: 'partners', partenaires: toad.id })
    assert.equal((await ottoc.get(itemPage())).status, 200)
    assert.equal((await zoec.get(itemPage())).status, 404)
    await rital.get(sharingForm())
    await rital.post(sharingAction(), { niveau: 'members' })
    assert.equal((await ottoc.get(itemPage())).status, 404)
    const logged = await db.exec(sql`
      select payload::text as p from audit_log where action = 'collectif.sharing_changed'
    `)
    assert.equal(logged.rows?.length, 2, 'the refused form logs nothing')
    assert.doesNotMatch(JSON.stringify(logged.rows), /Toad|Frog/)
  })

  it('lets only C’s responsibles or an admin choose, never a member or a moderator', async () => {
    assert.equal((await miac.get(sharingForm())).status, 403)
    assert.equal((await monac.get(sharingForm())).status, 403)
    assert.match(
      (await rital.get(routes.collectifs.show.href({ slug: frog.slug }))).text,
      /Qui voit le matériel/,
    )
  })

  it('lets an item keep its own setting', async () => {
    await rital.get(sharingForm())
    await rital.post(sharingAction(), { niveau: 'public' })
    await rital.get(itemPage())
    const kept = await rital.post(routes.items.visibility.href({ itemId: speaker.id }), {
      visibilite: 'collectifs',
    })
    assert.equal(kept.status, 303)
    assert.equal((await zoec.get(itemPage())).status, 404)
    await miac.get(itemPage())
    const refused = await miac.post(routes.items.visibility.href({ itemId: speaker.id }), {
      visibilite: 'public',
    })
    assert.equal(refused.status, 403)
  })

  it('lets a person choose for their own equipment, from Mon compte', async () => {
    const home = await createTestLocation(db, { userId: mia.id }, 'Chez Mia')
    const drill = await createTestItem(db, {
      locationId: home.id,
      owner: { userId: mia.id },
      createdBy: mia.id,
      name: 'Perceuse',
    })
    const drillPage = routes.items.show.href({ itemId: drill.id })
    // Default: her collectifs see it.
    assert.equal((await rital.get(drillPage)).status, 200)
    await miac.get(routes.account.profile.index.href())
    await miac.post(routes.account.profile.action.href(), {
      intent: 'visibilite',
      visibilite: 'private',
    })
    assert.equal((await rital.get(drillPage)).status, 404)
    await miac.get(routes.account.profile.index.href())
    await miac.post(routes.account.profile.action.href(), {
      intent: 'visibilite',
      visibilite: 'public',
    })
    const card = await zoec.get(drillPage)
    assert.equal(card.status, 200)
    assert.doesNotMatch(card.text, /Chez Mia/)
    const settings = (await miac.get(routes.account.profile.index.href())).text
    assert.match(settings, /Mon matériel visible par/)
    assert.match(settings, /selected>Tous les membres \(mon nom, photos, ville\)/)
    // Rechercher announces the change while it is new.
    assert.match(
      (await zoec.get(routes.inventory.index.href())).text,
      /Nouveau : vous pouvez partager/,
    )
    // Mia's data copy says what she chose.
    await miac.get(routes.account.profile.index.href())
    const copy = await miac.post(routes.account.data.href())
    assert.match(copy.text, /"ownItems":\s*"public"/)
  })
})
