// The legal pages (US-1.0.1) and the information at sign-up (US-1.0.2).
import * as assert from 'remix/assert'
import type { Database } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp } from '../../test/app.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { findUserByEmail } from '../data/users.ts'
import { publisher } from '../legal.ts'
import { routes } from '../routes.ts'

describe('legal pages and information at sign-up (US-1.0.1, US-1.0.2)', () => {
  let db: Database

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
  })
  after(async () => {
    await db.close()
  })

  it('serves the legal notice, the privacy policy and the terms to visitors', async () => {
    const client = createTestApp(db).client()
    const legal = await client.get(routes.legal.href())
    assert.equal(legal.status, 200)
    assert.match(legal.text, new RegExp(`RNA : ${publisher.rna}`))
    assert.match(legal.text, /Directeur de la publication/)
    assert.match(legal.text, new RegExp(`Téléphone : ${publisher.phone}`))
    assert.match(legal.text, /Hébergement/)

    const privacy = await client.get(routes.privacy.href())
    assert.equal(privacy.status, 200)
    for (const part of [
      /Qui traite vos données/,
      /Sur quelle base/,
      /Combien de temps/,
      /saisir la CNIL/,
      /Deux cookies seulement/,
      /à partir de 15 ans/,
      // GDPR review before V1.0: the information the law requires, and nothing promised too soon.
      /après votre décès/,
      /Droit d’opposition/,
      /si possible sous 72 heures/,
      /sauvegardes\s+chiffrées, hors du serveur, sont prévues/,
      /empreinte pseudonymisée/,
      /Le téléphone d’un collectif/,
      /Sans compte/,
      // GDPR review of sharing (2026-12-21): new recipients, catalogue, phones never on a card.
      /Le catalogue des modèles/,
      /jamais visible sans compte/,
      /Il n’apparaît jamais sur la fiche vue hors du collectif/,
    ]) {
      assert.match(privacy.text, part)
    }
    assert.doesNotMatch(privacy.text, /sous forme chiffrée|mot de passe sont nécessaires/)

    const terms = await client.get(routes.terms.href())
    assert.equal(terms.status, 200)
    assert.match(terms.text, /donner au collectif/)
    assert.match(terms.text, /contester une décision/)
    assert.match(terms.text, /Partager le matériel/)
    assert.match(terms.text, /un objet partagé peut être vu de toute la plateforme/)
    assert.match(terms.text, /administrateur ou un modérateur valide/)
    assert.doesNotMatch(terms.text, /à tout moment/)
  })

  it('links the three pages from the footer of every page', async () => {
    const client = createTestApp(db).client()
    for (const path of [
      routes.home.href(),
      routes.signIn.form.index.href(),
      routes.privacy.href(),
    ]) {
      const html = (await client.get(path)).text
      assert.match(html, /<footer class="site-foot">/, path)
      assert.match(html, /href="\/mentions-legales"/, path)
      assert.match(html, /href="\/confidentialite"/, path)
      assert.match(html, /href="\/conditions"/, path)
    }
  })

  it('tells who processes the data at sign-up, and wants the age box', async () => {
    const app = createTestApp(db)
    const client = app.client()
    const page = (await client.get(routes.signUp.form.index.href())).text
    assert.match(page, /J’ai 15 ans ou plus/)
    assert.match(page, /href="\/confidentialite"/)
    assert.match(page, /vous acceptez les/)

    const refused = await client.post(routes.signUp.form.action.href(), {
      name: 'Camille',
      email: 'camille@example.org',
    })
    assert.equal(refused.status, 400)
    assert.match(refused.text, /Il faut avoir 15 ans ou plus/)
    await app.background.idle()
    assert.equal(await findUserByEmail(db, 'camille@example.org'), null)

    const accepted = await client.post(routes.signUp.form.action.href(), {
      name: 'Camille',
      email: 'camille@example.org',
      age: 'oui',
    })
    assert.equal(accepted.status, 303)
    await app.background.idle()
    assert.notEqual(await findUserByEmail(db, 'camille@example.org'), null)
  })
})
