import * as assert from 'remix/assert'
import type { Database } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp } from '../../../../test/app.ts'
import { signIn } from '../../../../test/auth.ts'
import { createActiveCollectif } from '../../../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../../../test/database.ts'
import { createTestItem, itemFormFields } from '../../../../test/items.ts'
import { createTestLocation } from '../../../../test/locations.ts'
import { createActiveUser } from '../../../../test/users.ts'
import { listEntityHistory } from '../../../data/audit-log.ts'
import { findItemById } from '../../../data/items.ts'
import { setResponsible } from '../../../data/members.ts'
import type { Item } from '../../../data/tables.ts'
import { routes } from '../../../routes.ts'

describe('edit an item (US-0.5.3)', () => {
  let db: Database
  let app: TestApp
  // Max's item deposited at the Grenouilles' local, and a Grenouilles item kept in Max's garage.
  let deposited: Item
  let lent: Item
  // Cora's own item at her home: Rita sees it (they share the Grenouilles) but may not edit it.
  let corasOwn: Item

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const otto = await createActiveUser(db, 'Otto', 'otto@example.org')
    const max = await createActiveUser(db, 'Max', 'max@example.org')
    await createActiveUser(db, 'Lou', 'lou@example.org')
    const cora = await createActiveUser(db, 'Cora', 'cora@example.org')
    const grenouilles = await createActiveCollectif(db, 'Les Grenouilles', rita.id)
    await setResponsible(db, { userId: cora.id, collectifId: grenouilles.id, status: 'active' })
    corasOwn = await createTestItem(db, {
      locationId: (await createTestLocation(db, { userId: cora.id }, 'Chez Cora')).id,
      owner: { userId: cora.id },
      createdBy: cora.id,
      name: 'Perceuse de Cora',
    })
    await createActiveCollectif(db, 'Les Crapauds', otto.id)
    const local = await createTestLocation(db, { collectifId: grenouilles.id }, 'Local')
    const garage = await createTestLocation(db, { userId: max.id }, 'Garage')
    deposited = await createTestItem(db, {
      locationId: local.id,
      owner: { userId: max.id },
      createdBy: rita.id,
      name: 'Ampli de Max',
    })
    lent = await createTestItem(db, {
      locationId: garage.id,
      owner: { collectifId: grenouilles.id },
      createdBy: rita.id,
      name: 'Projecteur du collectif',
    })
    app = createTestApp(db, { adminEmails: ['boss@example.org'] })
  })
  after(async () => {
    await db.close()
  })

  async function edit(email: string, item: Item, name: string) {
    const client = app.client()
    await signIn(app, client, email)
    return client.post(routes.items.edit.action.href({ itemId: item.id }), itemFormFields({ name }))
  }

  const sheet = (item: Item) => `${routes.items.show.href({ itemId: item.id })}?modifier=fiche`

  const allowed: [string, () => Item, string][] = [
    ['the person who owns it, even stored at a collectif', () => deposited, 'max@example.org'],
    [
      'a responsible of the collectif whose location stores it',
      () => deposited,
      'rita@example.org',
    ],
    ['a responsible of the collectif that owns it', () => lent, 'rita@example.org'],
    ['the person whose location stores it', () => lent, 'max@example.org'],
    ['the platform admin', () => deposited, 'boss@example.org'],
  ]
  for (const [who, item, email] of allowed) {
    it(`lets ${who} edit it`, async () => {
      const response = await edit(email, item(), 'Renommé')
      assert.equal(response.status, 303)
      assert.equal((await findItemById(db, item().id))?.name, 'Renommé')
    })
  }

  const refused: [string, () => Item, string][] = [
    ['a responsible of another collectif', () => deposited, 'otto@example.org'],
    ['a validated user with no link to the deposited item', () => deposited, 'lou@example.org'],
    ['a validated user with no link to the lent item', () => lent, 'lou@example.org'],
  ]
  for (const [who, item, email] of refused) {
    it(`refuses ${who}, who may not even see it (404, ADR 0021)`, async () => {
      const response = await edit(email, item(), 'Volé')
      assert.equal(response.status, 404)
      assert.notEqual((await findItemById(db, item().id))?.name, 'Volé')
    })
  }

  it('refuses someone who sees the item but may not edit it (403)', async () => {
    const response = await edit('rita@example.org', corasOwn, 'Volé')
    assert.equal(response.status, 403)
    assert.equal((await findItemById(db, corasOwn.id))?.name, 'Perceuse de Cora')
  })

  it('logs the names of the changed fields, never their values', async () => {
    await edit('max@example.org', deposited, 'Ampli Fender')

    const entries = await listEntityHistory(db, 'item', deposited.id)
    const last = entries.at(-1)
    assert.equal(last?.action, 'item.updated')
    assert.match(JSON.stringify(last?.payload), /name/)
    assert.doesNotMatch(JSON.stringify(last), /Fender/)
  })

  it('shows the edit button only to those who may edit', async () => {
    const page = async (email: string) => {
      const client = app.client()
      await signIn(app, client, email)
      return (await client.get(routes.items.show.href({ itemId: deposited.id }))).text
    }
    assert.match(await page('max@example.org'), /\?modifier=fiche"/)
    const client = app.client()
    await signIn(app, client, 'rita@example.org')
    const seenOnly = await client.get(routes.items.show.href({ itemId: corasOwn.id }))
    assert.equal(seenOnly.status, 200)
    assert.doesNotMatch(seenOnly.text, /modifier=fiche/)
    const asked = await client.get(sheet(corasOwn))
    assert.doesNotMatch(asked.text, /id="fiche"/)
  })

  it('edits on the item page itself, where the former page leads (US-1.6.7)', async () => {
    const client = app.client()
    await signIn(app, client, 'max@example.org')
    const former = await client.get(routes.items.edit.index.href({ itemId: deposited.id }))
    assert.equal(former.location, sheet(deposited))
    const page = (await client.get(sheet(deposited))).text
    assert.match(page, /<h1 class="item-title">Ampli de Max<\/h1>/)
    assert.match(page, /<input id="field-name"[^>]*value="Ampli de Max"/)
    assert.match(page, /id="exemplaires"/)
    // How many and in which state is the pieces list's.
    assert.doesNotMatch(page, /id="field-(quantity|condition)"/)
    assert.doesNotMatch(page, /Autres actions sur cet objet/)
  })

  it('leaves the number and the state of the pieces alone', async () => {
    const client = app.client()
    await signIn(app, client, 'max@example.org')
    await client.post(
      routes.items.edit.action.href({ itemId: deposited.id }),
      itemFormFields({ quantity: '7', condition: 'repair', serialNumber: 'SN-1' }),
    )
    const item = await findItemById(db, deposited.id)
    assert.deepEqual([item?.quantity, item?.condition, item?.serial_number], [1, null, 'SN-1'])
  })

  it('shows the page again with what was typed when a field is refused', async () => {
    const response = await edit('max@example.org', deposited, '')
    assert.equal(response.status, 400)
    assert.match(response.text, /<title>Erreur : /)
    assert.match(response.text, /id="field-name-error"/)
    assert.match(response.text, /value="150,50"/)
  })

  it('saves the sheet before opening a pieces form (US-1.6.8)', async () => {
    const client = app.client()
    await signIn(app, client, 'max@example.org')
    const page = (await client.get(sheet(deposited))).text
    assert.match(page, /<button type="submit" form="fiche" name="suite" value="action=ajouter"/)
    const response = await client.post(
      routes.items.edit.action.href({ itemId: deposited.id }),
      itemFormFields({ name: 'Ampli', suite: 'action=ajouter&evil=https://evil.example' }),
    )
    const show = routes.items.show.href({ itemId: deposited.id })
    assert.equal(response.location, `${show}?action=ajouter#exemplaire`)
    assert.equal((await findItemById(db, deposited.id))?.name, 'Ampli')
  })
})
