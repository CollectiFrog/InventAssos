import * as assert from 'remix/assert'
import type { Database } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp } from '../../test/app.ts'
import { signIn } from '../../test/auth.ts'
import { createPendingCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createActiveUser } from '../../test/users.ts'
import { createReport } from '../data/reports.ts'
import { createUser, setUserRole } from '../data/users.ts'
import { routes } from '../routes.ts'

describe('where one starts, and what waits (US-1.6.4)', () => {
  let db: Database
  let app: TestApp

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    await createActiveUser(db, 'Rita', 'rita@example.org')
    app = createTestApp(db, { adminEmails: ['boss@example.org'] })
  })
  after(async () => {
    await db.close()
  })

  const clientOf = async (email: string) => {
    const client = app.client()
    await signIn(app, client, email)
    return client
  }

  it('leads members from the home page to the search', async () => {
    const rita = await clientOf('rita@example.org')
    const home = await rita.get(routes.home.href())
    assert.equal(home.status, 303)
    assert.equal(home.location, routes.inventory.index.href())
    const search = (await rita.get(routes.inventory.index.href())).text
    assert.match(search, /<a href="\/inventaire" class="brand">/)
    assert.doesNotMatch(search, /Accueil/)
  })

  it('shows a visitor the presentation, without the database status (ADR 0031)', async () => {
    const html = (await app.client().get(routes.home.href())).text
    assert.match(html, /Se connecter/)
    assert.doesNotMatch(html, /Base de données/)
  })

  it('leads out of a missing page: to the search, or to the presentation', async () => {
    const rita = await clientOf('rita@example.org')
    assert.match(
      (await rita.get('/nulle-part')).text,
      /<a href="\/inventaire">Rechercher du matériel<\/a>/,
    )
    assert.match(
      (await app.client().get('/nulle-part')).text,
      /<a href="\/">Retour à l’accueil<\/a>/,
    )
  })

  it('counts what waits for the staff on Administration, and for nobody else', async () => {
    const boss = await clientOf('boss@example.org')
    const empty = (await boss.get(routes.inventory.index.href())).text
    assert.doesNotMatch(empty, /nav-count/)

    const mona = await createActiveUser(db, 'Mona', 'mona@example.org')
    await setUserRole(db, mona.id, 'moderator')
    await createUser(db, { name: 'Pat', email: 'pat@example.org' })
    await createPendingCollectif(db, 'Nouveau collectif', mona.id)
    await createReport(db, {
      target: 'other',
      itemId: null,
      page: '/collectifs',
      reason: 'other',
      note: null,
      contact: null,
      reportedBy: null,
    })
    for (const client of [boss, await clientOf('mona@example.org')]) {
      const html = (await client.get(routes.inventory.index.href())).text
      assert.match(html, /class="nav-count">3<span class="visually-hidden"> en attente</)
      const admin = (await client.get(routes.admin.index.href())).text
      assert.match(admin, />Demandes · 2</)
      assert.match(admin, />Signalements · 1</)
    }
    const rita = await clientOf('rita@example.org')
    assert.doesNotMatch((await rita.get(routes.inventory.index.href())).text, /nav-count/)
  })
})
