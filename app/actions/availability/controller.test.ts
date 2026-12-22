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
import { listOutings, setItemTracking } from '../../data/availability.ts'
import { addPiecesToKit, createKit, findKit } from '../../data/kits.ts'
import { routes } from '../../routes.ts'

describe('the agenda of an owner’s equipment (US-1.4.1 to US-1.4.3)', () => {
  let db: Database
  let app: TestApp
  let rita: TestClient
  let ritaId: string
  let frog: { id: string; slug: string }
  let lyre: string
  let red: string
  let place: string

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    ritaId = (await createActiveUser(db, 'Rita', 'rita@example.org')).id
    frog = await createActiveCollectif(db, 'Frog', ritaId)
    place = (await createTestLocation(db, { collectifId: frog.id })).id
    lyre = (
      await createTestItem(db, {
        locationId: place,
        owner: { collectifId: frog.id },
        createdBy: ritaId,
        name: 'Lyre',
        quantity: 5,
      })
    ).id
    red = await createKit(db, {
      owner: { collectifId: frog.id },
      label: 'Rouge',
      locationId: place,
    })
    const kit = await findKit(db, red)
    assert.ok(kit)
    await addPiecesToKit(db, kit, lyre, 3)
    app = createTestApp(db)
    rita = app.client()
    await signIn(app, rita, 'rita@example.org')
  })
  after(async () => {
    await db.close()
  })

  const agenda = () => `${routes.collectifs.show.href({ slug: frog.slug })}?vue=agenda`
  const add = (fields: Record<string, string>) =>
    rita.post(routes.availability.add.href({ ownerId: frog.id }), {
      nom: 'Bal',
      du: '2027-04-10',
      au: '2027-04-12',
      ...fields,
    })
  const outings = () => listOutings(db, frog.id, '2027-04-01', '2027-04-30')

  it('starts empty: the owner chooses the items to follow', async () => {
    assert.match((await rita.get(agenda())).text, /Aucun objet n’affiche sa disponibilité/)
    await rita.post(routes.availability.track.href({ ownerId: frog.id }), { suivi: lyre })
    assert.match((await rita.get(agenda())).text, /class="free free-all[^"]*">5</)
  })

  it('turns an item on and off from its page, in the log with IDs only', async () => {
    const path = routes.items.availability.href({ itemId: lyre })
    await rita.post(path, { suivi: 'oui' })
    const page = routes.items.show.href({ itemId: lyre })
    const shown = (await rita.get(page)).text
    assert.match(shown, /<dt>Disponibilité<\/dt><dd><a href="[^"]+vue=agenda[^"]*">Agenda<\/a>/)
    // The form itself opens from « ⋯ » (ADR 0045).
    assert.doesNotMatch(shown, /Ne plus afficher/)
    assert.match((await rita.get(`${page}?regler=partage`)).text, /Ne plus afficher/)
    await rita.post(path, { suivi: 'non' })
    const log = await db.exec(sql`
      select payload from audit_log where action = 'item.availability_changed' order by id
    `)
    assert.deepEqual(
      log.rows?.map((row) => row.payload),
      [{ shown: true }, { shown: false }],
    )
  })

  it('notes a lot and loose pieces, shows what is left, then frees them', async () => {
    await setItemTracking(db, lyre, true)
    const added = await add({ lots: red, [`combien:${lyre}`]: '1' })
    assert.equal(added.status, 303)
    const page = (await rita.get(`${agenda()}&debut=2027-04-05`)).text
    assert.equal(page.match(/class="free free-some">1</g)?.length, 3)
    assert.match(page, /title="Bal · 10 au 12 avril 2027" class="agenda-bar">Bal</)
    assert.match(page, /1 · Bal/)

    const [outing] = await outings()
    await rita.post(
      routes.availability.remove.href({ ownerId: frog.id, outingId: outing?.id ?? '' }),
      {},
    )
    assert.deepEqual(await outings(), [])
  })

  it('refuses a wrong form and gives back what was typed', async () => {
    await setItemTracking(db, lyre, true)
    for (const [fields, message] of [
      [{ lots: red, au: '2027-04-09' }, /La fin est avant le début/],
      [{ lots: red, nom: '' }, /Donnez un nom à la sortie/],
      [{ lots: red, du: 'demain' }, /Indiquez une date/],
      [{ lots: red, au: '2029-04-09' }, /Un an au maximum/],
      [{}, /Choisissez au moins un lot ou un objet/],
      [{ [`combien:${lyre}`]: '-1' }, /Indiquez des nombres entiers/],
      [{ [`combien:${lyre}`]: '3' }, /« Lyre » : 2 libres hors lot à ces dates/],
    ] as const) {
      const response = await add(fields)
      const page = (await rita.get(response.location ?? '')).text
      assert.match(page, message)
      assert.match(page, /<details id="noter" open/)
    }
    assert.deepEqual(await outings(), [])
  })

  it('does not dissolve a lot still noted as out', async () => {
    await setItemTracking(db, lyre, true)
    await add({ lots: red, du: '2090-04-10', au: '2090-04-10' })
    const response = await rita.post(routes.kits.dissolve.href({ kitId: red }), {})
    assert.equal(response.status, 400)
    assert.match(response.text, /supprimez d’abord ses sorties/)
  })

  it('shows a person their own equipment in Mon matériel, wherever it is', async () => {
    const drill = await createTestItem(db, {
      locationId: place,
      owner: { userId: ritaId },
      createdBy: ritaId,
      name: 'Perceuse',
    })
    await setItemTracking(db, drill.id, true)
    const page = (await rita.get(`${routes.items.index.href()}?vue=agenda`)).text
    assert.match(page, /Perceuse/)
    assert.doesNotMatch(page, /Lyre/)
  })
})
