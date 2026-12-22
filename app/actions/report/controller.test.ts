// Reports (US-1.0.8): members report an item or its photo, anyone the public form; moderators hide,
// remove or keep, the owner is told why a photo goes, and whoever reported hears the decision.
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
import { findItemPhoto, photoKeysOf, setItemPhoto } from '../../data/photos.ts'
import type { Collectif, Item, User } from '../../data/tables.ts'
import { setUserRole } from '../../data/users.ts'
import { defaultRateLimits } from '../../rate-limits.ts'
import { routes } from '../../routes.ts'

describe('reports (US-1.0.8)', () => {
  let db: Database
  let app: TestApp
  let rita: User
  let mia: User
  let frog: Collectif
  let speaker: Item
  let rital: TestClient
  let miac: TestClient
  let mona: TestClient

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    mia = await createActiveUser(db, 'Mia', 'mia@example.org')
    const moderator = await createActiveUser(db, 'Mona', 'mona@example.org')
    await setUserRole(db, moderator.id, 'moderator')
    frog = await createActiveCollectif(db, 'Frog', rita.id)
    await requestMembership(db, mia.id, frog.id)
    await decideMembership(db, {
      userId: mia.id,
      collectifId: frog.id,
      from: { status: 'pending' },
      status: 'active',
      decidedBy: rita.id,
    })
    // Rita's own speaker at her home: Mia sees it through Frog, but only Rita changes it.
    const home = await createTestLocation(db, { userId: rita.id }, 'Chez Rita')
    speaker = await createTestItem(db, {
      locationId: home.id,
      owner: { userId: rita.id },
      createdBy: rita.id,
      name: 'Enceinte',
    })
    await setItemPhoto(db, {
      itemId: speaker.id,
      storageKey: `items/${speaker.id}/00000000-0000-0000-0000-000000000001`,
      width: 40,
      height: 30,
      bytes: 1000,
      createdBy: rita.id,
    })
    app = createTestApp(db)
    rital = app.client()
    miac = app.client()
    mona = app.client()
    await signIn(app, rital, 'rita@example.org')
    await signIn(app, miac, 'mia@example.org')
    await signIn(app, mona, 'mona@example.org')
  })
  after(async () => {
    await db.close()
  })

  const itemPage = () => routes.items.show.href({ itemId: speaker.id })
  const reportForm = () => routes.items.report.index.href({ itemId: speaker.id })
  const reportAction = () => routes.items.report.action.href({ itemId: speaker.id })

  async function reports() {
    const result = await db.exec(sql`
      select id, target, reason, note, status, reported_by, contact, page from reports order by created_at
    `)
    return result.rows ?? []
  }

  async function reportPhoto() {
    await miac.get(reportForm())
    const response = await miac.post(reportAction(), {
      target: 'photo',
      reason: 'image',
      note: 'C’est moi sur la photo.',
    })
    assert.equal(response.status, 303)
    return String((await reports())[0]?.id)
  }

  const decide = (client: TestClient, reportId: string, body: Record<string, string>) =>
    client.post(routes.admin.reports.decide.href({ reportId }), body)

  it('lets a member report the photo from the item page; the staff are e-mailed', async () => {
    const page = await miac.get(itemPage())
    assert.match(page.text, /Signaler la photo/)
    assert.match(page.text, /Un problème avec cet objet \?/)
    // Its owner changes the photo directly: no report link for them.
    assert.doesNotMatch(
      (await rital.get(itemPage())).text,
      /Signaler la photo|Un problème avec cet objet/,
    )

    await reportPhoto()
    const [report] = await reports()
    assert.equal(report?.target, 'photo')
    assert.equal(report?.reported_by, mia.id)
    assert.match((await miac.get(itemPage())).text, /votre signalement est envoyé/)
    assert.ok(app.mailer.outbox.some((mail) => mail.subject === 'Nouveau signalement'))
    const logged = await db.exec(
      sql`select payload::text as p from audit_log where action = 'report.created'`,
    )
    assert.doesNotMatch(JSON.stringify(logged.rows), /moi sur la photo/)
  })

  it('refuses a report without a reason, and a member who does not see the item gets 404', async () => {
    await miac.get(reportForm())
    const missing = await miac.post(reportAction(), { target: 'item', reason: '' })
    assert.equal(missing.status, 400)
    assert.match(missing.text, /Choisissez une raison/)

    await createActiveUser(db, 'Out', 'out@example.org')
    const outsider = app.client()
    await signIn(app, outsider, 'out@example.org')
    assert.equal((await outsider.get(reportForm())).status, 404)
    assert.equal((await reports()).length, 0)
  })

  it('takes a public report from a visitor, with an optional e-mail to answer', async () => {
    const visitor = app.client()
    const form = await visitor.get(routes.report.index.href())
    assert.match(form.text, /Pas\s+besoin de compte/)
    const bad = await visitor.post(routes.report.action.href(), {
      page: '',
      reason: 'image',
      contact: 'pas-un-mail',
    })
    assert.equal(bad.status, 400)
    assert.match(bad.text, /Adresse e-mail invalide/)

    const sent = await visitor.post(routes.report.action.href(), {
      page: 'La photo de l’enceinte du collectif Frog',
      reason: 'image',
      contact: 'Zoe@Example.org',
    })
    assert.equal(sent.status, 303)
    assert.match(
      (await visitor.get(routes.report.index.href())).text,
      /votre signalement est envoyé/,
    )
    const [report] = await reports()
    assert.equal(report?.target, 'other')
    assert.equal(report?.reported_by, null)
    assert.equal(report?.contact, 'zoe@example.org')
  })

  it('counts public reports per client address', async () => {
    const limited = createTestApp(db, {
      rateLimits: { ...defaultRateLimits, reportsPerSender: { limit: 1, windowSeconds: 60 } },
    })
    const visitor = limited.client()
    await visitor.get(routes.report.index.href())
    const body = { page: 'Une page', reason: 'other' }
    assert.equal((await visitor.post(routes.report.action.href(), body)).status, 303)
    await visitor.get(routes.report.index.href())
    assert.equal((await visitor.post(routes.report.action.href(), body)).status, 429)
  })

  it('hides a reported photo from everyone but the staff while they look', async () => {
    const reportId = await reportPhoto()
    const queue = await mona.get(routes.admin.reports.index.href())
    assert.match(queue.text, /On me reconnaît sur la photo/)
    assert.match(queue.text, /moi sur la photo/)
    assert.match(queue.text, /Par un membre/)
    // Whole words: a photo URL has a random signature that may contain « Mia ».
    assert.doesNotMatch(queue.text, /\bMia\b|mia@example/)

    assert.equal((await decide(mona, reportId, { intent: 'hide' })).status, 303)
    assert.equal((await findItemPhoto(db, speaker.id))?.hidden, true)
    assert.equal((await photoKeysOf(db, [speaker.id])).size, 0)
    const member = (await miac.get(itemPage())).text
    assert.doesNotMatch(member, /<img/)
    assert.match((await rital.get(itemPage())).text, /Votre photo est masquée/)
    assert.match((await mona.get(itemPage())).text, /Masquée pendant l’examen/)

    assert.equal((await decide(mona, reportId, { intent: 'show' })).status, 303)
    assert.equal((await findItemPhoto(db, speaker.id))?.hidden, false)
  })

  it('removes the photo with a reason e-mailed to the owner, and tells whoever reported', async () => {
    const reportId = await reportPhoto()
    await mona.get(routes.admin.reports.index.href())
    const noReason = await decide(mona, reportId, { intent: 'remove-photo', message: '' })
    assert.equal(noReason.status, 303)
    assert.notEqual(await findItemPhoto(db, speaker.id), null)

    app.mailer.outbox.length = 0
    await mona.get(routes.admin.reports.index.href())
    await decide(mona, reportId, {
      intent: 'remove-photo',
      message: 'Une personne y est reconnaissable.',
    })
    assert.equal(await findItemPhoto(db, speaker.id), null)
    assert.equal((await reports())[0]?.status, 'removed')
    const toRita = app.mailer.outbox.find((mail) => mail.to === 'rita@example.org')
    assert.match(toRita?.text ?? '', /Une personne y est reconnaissable/)
    const toMia = app.mailer.outbox.find((mail) => mail.to === 'mia@example.org')
    assert.match(toMia?.text ?? '', /a été retiré/)
    const logged = await db.exec(sql`select payload::text as p from audit_log`)
    assert.doesNotMatch(JSON.stringify(logged.rows), /reconnaissable/)
    assert.match((await mona.get(routes.admin.reports.index.href())).text, /Aucun signalement/)
  })

  it('keeps a photo: shown again, every report on it answered', async () => {
    const first = await reportPhoto()
    await reportPhoto()
    await mona.get(routes.admin.reports.index.href())
    await decide(mona, first, { intent: 'hide' })
    await mona.get(routes.admin.reports.index.href())
    const noReason = await decide(mona, first, { intent: 'keep', reason: '' })
    assert.equal(noReason.status, 303)
    assert.equal((await reports())[0]?.status, 'open')
    await mona.get(routes.admin.reports.index.href())
    app.mailer.outbox.length = 0
    await decide(mona, first, { intent: 'keep', reason: 'Le visage n’est pas reconnaissable.' })
    assert.equal((await findItemPhoto(db, speaker.id))?.hidden, false)
    assert.deepEqual(
      (await reports()).map((report) => report.status),
      ['kept', 'kept'],
    )
    const answers = app.mailer.outbox.filter((mail) =>
      /laisser le contenu en ligne/.test(mail.text),
    )
    assert.equal(answers.length, 2)
    assert.match(
      answers[0]?.text ?? '',
      /pas reconnaissable[\s\S]*contact@collecti-frog\.fr[\s\S]*CNIL/,
    )
    const logged = await db.exec(sql`select payload::text as p from audit_log`)
    assert.doesNotMatch(JSON.stringify(logged.rows), /reconnaissable/)
  })

  it('answers the reports on an item when a moderator archives it', async () => {
    await miac.get(reportForm())
    await miac.post(reportAction(), { target: 'item', reason: 'illegal' })
    await mona.get(routes.items.archive.index.href({ itemId: speaker.id }))
    await mona.post(routes.items.archive.action.href({ itemId: speaker.id }), {
      reason: 'moderated',
      message: 'Annonce abusive.',
    })
    assert.equal((await reports())[0]?.status, 'removed')
  })

  it('never lets a moderator hide the photo of an admin’s own item', async () => {
    const nina = await createActiveUser(db, 'Nina', 'nina@example.org')
    await setUserRole(db, nina.id, 'admin')
    const home = await createTestLocation(db, { userId: nina.id }, 'Chez Nina')
    const hers = await createTestItem(db, {
      locationId: home.id,
      owner: { userId: nina.id },
      createdBy: nina.id,
      name: 'Micro',
    })
    await setItemPhoto(db, {
      itemId: hers.id,
      storageKey: `items/${hers.id}/00000000-0000-0000-0000-000000000002`,
      width: 40,
      height: 30,
      bytes: 1000,
      createdBy: nina.id,
    })
    const result = await db.exec(sql`
      insert into reports (item_id, target, reason) values (${hers.id}, 'photo', 'image') returning id
    `)
    const reportId = String(result.rows?.[0]?.id)
    await mona.get(routes.admin.reports.index.href())
    assert.equal((await decide(mona, reportId, { intent: 'hide' })).status, 403)
    assert.equal((await findItemPhoto(db, hers.id))?.hidden, false)
  })

  it('shows a replaced photo again', async () => {
    await db.exec(sql`update item_photos set hidden_at = now()`)
    await setItemPhoto(db, {
      itemId: speaker.id,
      storageKey: `items/${speaker.id}/00000000-0000-0000-0000-000000000003`,
      width: 40,
      height: 30,
      bytes: 1000,
      createdBy: rita.id,
    })
    assert.equal((await findItemPhoto(db, speaker.id))?.hidden, false)
  })
})
