import * as assert from 'remix/assert'
import type { Database } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp, type TestClient } from '../../../../test/app.ts'
import { signIn } from '../../../../test/auth.ts'
import { createActiveCollectif } from '../../../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../../../test/database.ts'
import { createTestItem } from '../../../../test/items.ts'
import { createTestLocation } from '../../../../test/locations.ts'
import { createActiveUser } from '../../../../test/users.ts'
import { archiveItem, findItemById } from '../../../data/items.ts'
import { setResponsible } from '../../../data/members.ts'
import type { Item } from '../../../data/tables.ts'
import { setUserRole } from '../../../data/users.ts'
import { routes } from '../../../routes.ts'

describe('« Retirer de l’inventaire » (US-1.6.2)', () => {
  let db: Database
  let app: TestApp
  let item: Item
  let kept: Item

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    const mia = await createActiveUser(db, 'Mia', 'mia@example.org')
    const mona = await createActiveUser(db, 'Mona', 'mona@example.org')
    await createActiveUser(db, 'Zoé', 'zoe@example.org')
    await setUserRole(db, mona.id, 'moderator')
    const frog = await createActiveCollectif(db, 'Frog', rita.id)
    await setResponsible(db, { userId: mia.id, collectifId: frog.id, status: 'active' })
    const owner = { collectifId: frog.id }
    const local = await createTestLocation(db, owner, 'Local')
    item = await createTestItem(db, {
      locationId: local.id,
      owner,
      createdBy: rita.id,
      name: 'Ampli',
    })
    // Zoé keeps an item of the Frog at home: she may archive it, not delete it.
    const zoe = await createActiveUser(db, 'Zoé', 'zoe2@example.org')
    const home = await createTestLocation(db, { userId: zoe.id }, 'Chez Zoé')
    kept = await createTestItem(db, {
      locationId: home.id,
      owner,
      createdBy: rita.id,
      name: 'Barnum',
    })
    app = createTestApp(db)
  })
  after(async () => {
    await db.close()
  })

  async function clientOf(email: string): Promise<TestClient> {
    const client = app.client()
    await signIn(app, client, email)
    return client
  }
  const page = (one: Item) => routes.items.withdraw.href({ itemId: one.id })
  const reasons = (html: string) =>
    [...html.matchAll(/name="reason" value="(\w+)"/g)].map((match) => match[1])

  it('asks why, then offers to delete an entry made by mistake', async () => {
    const rita = await clientOf('rita@example.org')
    const html = (await rita.get(page(item))).text
    assert.deepEqual(reasons(html), ['sold', 'lost', 'broken', 'other'])
    assert.match(html, /Vendu ou donné/)
    assert.doesNotMatch(html, /Message au propriétaire/)
    const button = new RegExp(
      `<button type="submit" formaction="${routes.items.remove.action.href({ itemId: item.id })}" formnovalidate`,
      'i',
    )
    assert.match(html, button)
  })

  it('lets a keeper archive only, and a moderator with a message', async () => {
    const zoe = await clientOf('zoe2@example.org')
    const keeps = (await zoe.get(page(kept))).text
    assert.deepEqual(reasons(keeps), ['sold', 'lost', 'broken', 'other'])
    assert.doesNotMatch(keeps, /Saisi par erreur/)
    const mona = await clientOf('mona@example.org')
    const moderates = (await mona.get(page(item))).text
    assert.deepEqual(reasons(moderates), ['moderated'])
    assert.match(moderates, /<textarea[^>]*name="message"[^>]*required/)
  })

  it('says what is missing, and keeps the part refused open', async () => {
    const rita = await clientOf('rita@example.org')
    const archive = routes.items.archive.action.href({ itemId: item.id })
    const noReason = await rita.post(archive, {})
    assert.equal(noReason.status, 400)
    assert.match(noReason.text, /<title>Erreur : /)
    assert.match(noReason.text, /<p id="field-reason-error" class="error">Choisissez une raison/)
    const mona = await clientOf('mona@example.org')
    const noMessage = await mona.post(routes.items.remove.action.href({ itemId: item.id }), {})
    assert.equal(noMessage.status, 400)
    assert.match(noMessage.text, /<details open class="confirm">/)
    assert.notEqual(await findItemById(db, item.id), null)
  })

  it('only offers to delete an archived item, to whoever may', async () => {
    await archiveItem(db, item.id, 'broken')
    const rita = await clientOf('rita@example.org')
    const html = (await rita.get(page(item))).text
    assert.deepEqual(reasons(html), [])
    assert.match(html, /Supprimer définitivement/)
    const again = await rita.post(routes.items.archive.action.href({ itemId: item.id }), {
      reason: 'lost',
    })
    assert.equal(again.status, 403)
  })

  it('stays closed to the others, and answers the old addresses', async () => {
    const other = await clientOf('zoe@example.org')
    assert.equal((await other.get(page(item))).status, 404)
    const rita = await clientOf('rita@example.org')
    for (const old of ['archiver', 'supprimer']) {
      const response = await rita.get(`/materiel/${item.id}/${old}`)
      assert.equal(response.status, 301)
      assert.equal(response.location, page(item))
    }
  })
})
