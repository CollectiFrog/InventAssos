import * as assert from 'remix/assert'
import type { Database } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp } from '../../test/app.ts'
import { signIn } from '../../test/auth.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import { createKit } from '../data/kits.ts'
import { routes } from '../routes.ts'

describe('clear feedback (US-0.7.7)', () => {
  let db: Database
  let app: TestApp

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    await createActiveUser(db, 'Camille', 'camille@example.org')
    app = createTestApp(db, { adminEmails: ['boss@example.org'] })
  })
  after(async () => {
    await db.close()
  })

  it('confirms the sign-out', async () => {
    const client = app.client()
    await signIn(app, client, 'camille@example.org')
    const response = await client.post(routes.signOut.href())
    assert.equal(response.status, 303, response.text.slice(0, 200))
    const home = (await client.get(response.location ?? '')).text
    assert.match(home, /<p [^>]*role="status"[^>]*>Vous êtes déconnecté/)
    assert.doesNotMatch((await app.client().get(routes.home.href())).text, /Vous êtes déconnecté/)
  })

  it('confirms moving a category', async () => {
    const boss = app.client()
    await signIn(app, boss, 'boss@example.org')
    await boss.post(routes.admin.categories.down.href({ categoryId: 'sound' }))
    const page = (await boss.get(routes.admin.categories.index.href())).text
    assert.match(page, /« Son » descend d’une place\./)
  })

  it('shows a refusal as an error, not as a success', async () => {
    const camille = await createActiveUser(db, 'Camille B', 'b@example.org')
    const garage = await createTestLocation(db, { userId: camille.id }, 'Garage')
    await createTestItem(db, {
      locationId: garage.id,
      owner: { userId: camille.id },
      createdBy: camille.id,
    })
    const client = app.client()
    await signIn(app, client, 'b@example.org')
    await client.post(routes.locations.remove.href({ locationId: garage.id }))
    const page = (await client.get(routes.locations.index.href())).text
    assert.match(page, /<p role="alert" class="notice notice-error">« Garage » contient du mat/)
    assert.doesNotMatch(page, /notice-success/)
  })

  it('confirms on a page that has no message of its own, once', async () => {
    const camille = await createActiveUser(db, 'Camille C', 'c@example.org')
    const garage = await createTestLocation(db, { userId: camille.id }, 'Garage')
    const owner = { userId: camille.id }
    const kitId = await createKit(db, { owner, label: 'Valise', locationId: garage.id })
    const client = app.client()
    await signIn(app, client, 'c@example.org')
    await client.post(routes.kits.rename.href({ kitId }), { label: 'Valise rouge' })
    const url = routes.kits.show.href({ kitId })
    const page = (await client.get(url)).text
    assert.equal(page.match(/Lot renommé « Valise rouge »\./g)?.length, 1)
    assert.doesNotMatch((await client.get(url)).text, /Lot renommé/)
  })

  it('asks before erasing a place, saying what is lost', async () => {
    const camille = await createActiveUser(db, 'Camille D', 'd@example.org')
    await createTestLocation(db, { userId: camille.id }, 'Garage')
    const client = app.client()
    await signIn(app, client, 'd@example.org')
    const page = (await client.get(routes.locations.index.href())).text
    const confirm = /<details class="confirm">(.*?)<\/details>/s.exec(page)?.[1] ?? ''
    assert.match(confirm, /^<summary[^>]*title="Supprimer Garage…"/)
    assert.match(confirm, /Le lieu, son adresse et ses notes seront effacés\./)
    assert.match(confirm, /<button type="submit" class="danger">Supprimer « Garage »<\/button>/)
  })

  it('answers an unknown address with a page of the site, in French', async () => {
    const client = app.client()
    await signIn(app, client, 'camille@example.org')
    for (const visitor of [client, app.client()]) {
      const way =
        visitor === client
          ? /<a href="\/inventaire">Rechercher du matériel<\/a>/
          : /<a href="\/">Retour à l’accueil<\/a>/
      const response = await visitor.get('/nexistepas')
      assert.equal(response.status, 404)
      assert.match(response.text, /<h1>Page introuvable<\/h1>/)
      assert.match(response.text, way)
    }
  })

  it('proposes the next action when Rechercher has nothing, and a way out of a dead-end search', async () => {
    const client = app.client()
    await signIn(app, client, 'camille@example.org')
    const empty = (await client.get(routes.inventory.index.href())).text
    assert.match(empty, /<a href="\/materiel\/nouveau" class="button">Ajouter du matériel<\/a>/)
    assert.match(empty, /Voir les collectifs/)
    const none = (await client.get(`${routes.inventory.index.href()}?q=introuvable`)).text
    assert.match(none, /Aucun objet ne correspond à cette recherche/)
    assert.match(none, /<a href="\/inventaire" class="button secondary">Tout afficher<\/a>/)
  })

  it('starts a new item on its name, with the rest filled in already (US-1.6.9)', async () => {
    const client = app.client()
    await signIn(app, client, 'camille@example.org')
    const form = (await client.get(routes.items.create.index.href())).text
    // The first button answers « Enter »; it looks greyed until the name is typed.
    assert.match(form, /<button type="submit" form="fiche" class="waits">Ajouter<\/button>/)
    assert.match(form, /<option value="me" selected>/)
    assert.match(form, /<option value="other" selected>/)
    assert.match(form, /name="quantity" type="number"[^>]*value="1"/)
  })

  it('shows each error once, under its field, and opens on the first one (US-1.6.6)', async () => {
    const client = app.client()
    await signIn(app, client, 'camille@example.org')
    const page = (
      await client.post(routes.locations.create.action.href(), { owner: 'me', name: '', city: '' })
    ).text
    assert.match(page, /<title>Erreur : /)
    assert.equal(page.match(/Ce champ est obligatoire\./g)?.length, 2)
    assert.doesNotMatch(page, /notice-error/)
    const opened = /<input[^>]* autofocus[^>]*>/.exec(page)?.[0] ?? ''
    assert.match(opened, /name="name"/)
    assert.match(opened, /aria-describedby="field-name-error"/)
    assert.match(page, /<p id="field-name-error" class="error">Ce champ est obligatoire\.<\/p>/)
    const blank = (await client.get(routes.locations.create.index.href())).text
    assert.doesNotMatch(blank, /Erreur : /)
  })
})
