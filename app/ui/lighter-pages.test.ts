// ADR 0031 and 0037: icon actions keep their names, adding is in the pages; ADR 0047: no hints.
import * as assert from 'remix/assert'
import type { Database } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestApp, type TestClient } from '../../test/app.ts'
import { signIn } from '../../test/auth.ts'
import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import type { Collectif, Item } from '../data/tables.ts'
import { routes } from '../routes.ts'

describe('lighter pages (ADR 0031)', () => {
  let db: Database
  let app: TestApp
  let rita: TestClient
  let frog: Collectif
  let item: Item

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const user = await createActiveUser(db, 'Rita', 'rita@example.org')
    frog = await createActiveCollectif(db, "Collecti'FROG", user.id)
    const local = await createTestLocation(db, { collectifId: frog.id }, 'Local')
    item = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: user.id,
      name: 'Console',
    })
    app = createTestApp(db)
    rita = app.client()
    await signIn(app, rita, 'rita@example.org')
  })
  after(async () => {
    await db.close()
  })

  it('gathers an item’s actions in one « ⋯ » beside « Retour », the red one last (ADR 0045)', async () => {
    const html = (await rita.get(routes.items.show.href({ itemId: item.id }))).text
    const menu =
      /<div class="page-nav">.*?<summary[^>]*aria-label="Autres actions sur cet objet"[^>]*>.*?<ul class="filter-options">(.*?)<\/ul>/s.exec(
        html,
      )?.[1] ?? ''
    const itemId = item.id
    assert.deepEqual(
      [...menu.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)</g)].map((link) => [link[2], link[1]]),
      [
        ['Modifier', routes.items.edit.index.href({ itemId })],
        ['Étiquettes QR', routes.labels.item.href({ itemId })],
        [
          'Visibilité et disponibilité…',
          `${routes.items.show.href({ itemId })}?regler=partage#partage`,
        ],
        ['Archiver…', routes.items.archive.index.href({ itemId })],
        ['Supprimer…', routes.items.remove.index.href({ itemId })],
      ],
    )
    assert.match(menu, /<li class="menu-last"><a href="[^"]+" class="danger-link">Supprimer…/)
  })

  it('adds equipment with « + Matériel » in the page, and the top bar has no « + » (ADR 0037)', async () => {
    const mine = (await rita.get(routes.items.index.href())).text
    assert.match(
      mine,
      /<a href="\/materiel\/nouveau" title="Ajouter du matériel" class="button secondary icon-button with-text">.*?<span aria-hidden="true">Matériel<\/span>/s,
    )
    for (const url of [routes.home.href(), routes.collectifs.show.href({ slug: frog.slug })]) {
      assert.doesNotMatch((await rita.get(url)).text, /top-add/, url)
    }
  })

  it('adds a place with « + Lieu » in the page', async () => {
    const plusLieu = (href: string) =>
      new RegExp(
        `<a href="${href.replace('?', '\\?')}" title="[^"]+" class="button secondary icon-button with-text">.*?<span aria-hidden="true">Lieu</span>`,
        's',
      )
    const mine = (await rita.get(routes.locations.index.href())).text
    assert.match(mine, plusLieu(`${routes.locations.create.index.href()}?pour=me`))
    const places = (await rita.get(routes.collectifs.places.href({ slug: frog.slug }))).text
    assert.match(
      places,
      plusLieu(`${routes.locations.create.index.href()}?pour=collectif:${frog.id}`),
    )
  })

  it('explains no field: a label and an error are enough (ADR 0047)', async () => {
    for (const href of [
      routes.items.create.index.href(),
      routes.locations.create.index.href(),
      routes.collectifs.edit.index.href({ slug: frog.slug }),
      routes.imports.start.index.href(),
      routes.report.index.href(),
      routes.account.profile.index.href(),
    ]) {
      const response = await rita.get(href)
      assert.equal(response.status, 200, href)
      assert.doesNotMatch(
        response.text,
        /class="hint|-hint"|<(input|select|textarea)[^>]* title=/,
        href,
      )
    }
  })

  it('puts « Mot de passe oublié ? » on the label’s line, outside the label (US-0.10.17)', async () => {
    const html = (await app.client().get(routes.signIn.form.index.href())).text
    assert.match(
      html,
      /<div class="label-row"><label for="field-password">Mot de passe<\/label><a href="\/mot-de-passe">Mot de passe oublié \?<\/a><\/div>/,
    )
  })
})
