// Retention applied (US-1.0.6): each duration of the record of processing is enforced by the
// hourly job, and each run that removes something leaves a count, never a name.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp } from '../../test/app.ts'
import { signIn } from '../../test/auth.ts'
import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createTestMailer, type TestMailer } from '../../test/mailer.ts'
import { createActiveUser } from '../../test/users.ts'
import { logAction } from './audit-log.ts'
import { applyRetention, listBlockedInactiveAccounts, type RetentionMail } from './retention.ts'
import { recordSignIn } from './sign-ins.ts'
import type { User } from './tables.ts'
import { createUser } from './users.ts'

describe('retention applied (US-1.0.6)', () => {
  let db: Database
  let mailer: TestMailer
  let mail: RetentionMail
  let rita: User

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    mailer = createTestMailer()
    mail = { send: (one) => mailer.send(one), signInUrl: 'http://app.test/connexion' }
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
    await recordSignIn(db, rita.id, 'link')
  })
  after(async () => {
    await db.close()
  })

  /** Moves one of an account's dates back by `interval`, from now. */
  async function age(
    column: 'updated_at' | 'last_active_at' | 'inactivity_warned_at',
    interval: string,
    id: string,
  ) {
    const when = sql`now() - ${interval}::interval`
    if (column === 'updated_at')
      await db.exec(sql`update users set updated_at = ${when} where id = ${id}`)
    if (column === 'last_active_at') {
      await db.exec(sql`update users set last_active_at = ${when} where id = ${id}`)
    }
    if (column === 'inactivity_warned_at') {
      await db.exec(sql`update users set inactivity_warned_at = ${when} where id = ${id}`)
    }
  }

  async function status(id: string): Promise<string> {
    const result = await db.exec(sql`select status from users where id = ${id}`)
    return String(result.rows?.[0]?.status)
  }

  it("keeps an existing item's history, and drops every other entry after 12 months", async () => {
    const place = await createTestLocation(db, { userId: rita.id }, 'Garage')
    const kept = await createTestItem(db, {
      locationId: place.id,
      owner: { userId: rita.id },
      createdBy: rita.id,
    })
    const entry = (action: string, entityId: string, entity = 'item') =>
      logAction(db, { actorId: rita.id, action, entity, entityId })
    await entry('item.updated', kept.id)
    await entry('item.contacted', kept.id)
    await entry('staff.viewed', kept.id)
    await entry('item.updated', '00000000-0000-0000-0000-000000000000')
    await entry('collectif.updated', 'c1', 'collectif')
    await db.exec(sql`update audit_log set at = now() - interval '13 months'`)
    await entry('item.contacted', kept.id)

    const counts = await applyRetention(db, mail)
    assert.equal(counts.auditEntries, 4)
    const left = await db.exec(sql`
      select action from audit_log where action <> 'retention.applied' order by at, id
    `)
    assert.deepEqual(
      (left.rows ?? []).map((row) => row.action),
      ['item.updated', 'item.contacted'],
    )
  })

  it("removes a deleted account's ID from item history lines older than 12 months", async () => {
    const gone = await createActiveUser(db, 'Max', 'max@example.org')
    const place = await createTestLocation(db, { userId: rita.id }, 'Garage')
    const item = await createTestItem(db, {
      locationId: place.id,
      owner: { userId: rita.id },
      createdBy: rita.id,
    })
    await logAction(db, {
      actorId: gone.id,
      action: 'item.updated',
      entity: 'item',
      entityId: item.id,
    })
    await logAction(db, {
      actorId: rita.id,
      action: 'item.moved',
      entity: 'item',
      entityId: item.id,
    })
    await logAction(db, {
      actorId: gone.id,
      action: 'item.moved',
      entity: 'item',
      entityId: item.id,
    })
    await db.exec(sql`update users set status = 'deleted' where id = ${gone.id}`)
    await db.exec(sql`
      update audit_log set at = now() - interval '13 months' where action in ('item.updated', 'item.moved')
        and id < (select max(id) from audit_log)
    `)

    assert.equal((await applyRetention(db, mail)).deletedAuthors, 1)
    const actors = await db.exec(sql`
      select actor_id from audit_log where action in ('item.updated', 'item.moved') order by id
    `)
    assert.deepEqual(
      (actors.rows ?? []).map((row) => row.actor_id),
      [null, rita.id, gone.id],
    )
  })

  it("clears a collectif's refusal reason 6 months after the decision", async () => {
    const old = await createActiveCollectif(db, 'Old', rita.id)
    const recent = await createActiveCollectif(db, 'New', rita.id)
    for (const [collectif, months] of [
      [old, '7 months'],
      [recent, '5 months'],
    ] as const) {
      await db.exec(sql`
        update collectifs set status = 'rejected', rejection_reason = 'Doublon',
          validated_at = now() - ${months}::interval
        where id = ${collectif.id}
      `)
    }
    assert.equal((await applyRetention(db, mail)).refusalReasons, 1)
    const reasons = await db.exec(sql`select slug, rejection_reason from collectifs order by slug`)
    assert.deepEqual(
      (reasons.rows ?? []).map((row) => [row.slug, row.rejection_reason]),
      [
        ['new', 'Doublon'],
        ['old', null],
      ],
    )
  })

  it('deletes sign-up requests, pending or refused, untouched for 6 months', async () => {
    const old = await createUser(db, { name: 'Old', email: 'old@example.org' })
    const refused = await createUser(db, {
      name: 'No',
      email: 'no@example.org',
      status: 'rejected',
    })
    const fresh = await createUser(db, { name: 'New', email: 'new@example.org' })
    await age('updated_at', '7 months', old.id)
    await age('updated_at', '7 months', refused.id)

    assert.equal((await applyRetention(db, mail)).unvalidatedAccounts, 2)
    assert.equal(await status(old.id), 'deleted')
    assert.equal(await status(refused.id), 'deleted')
    assert.equal(await status(fresh.id), 'pending')
    const erased = await db.exec(sql`select name, email from users where id = ${old.id}`)
    assert.doesNotMatch(JSON.stringify(erased.rows), /Old|old@example/)
  })

  it('warns once after 23 months without a sign-in, then deletes at 24 months', async () => {
    const place = await createTestLocation(db, { userId: rita.id }, 'Garage')
    await createTestItem(db, {
      locationId: place.id,
      owner: { userId: rita.id },
      createdBy: rita.id,
    })
    await age('last_active_at', '23 months 1 day', rita.id)

    assert.equal((await applyRetention(db, mail)).inactivityWarnings, 1)
    assert.equal(mailer.outbox.length, 1)
    assert.deepEqual(mailer.outbox[0]?.to, 'rita@example.org')
    assert.match(mailer.outbox[0]?.text ?? '', /donné à aucun collectif/)
    assert.match(mailer.outbox[0]?.text ?? '', /http:\/\/app\.test\/connexion/)
    await applyRetention(db, mail)
    assert.equal(mailer.outbox.length, 1, 'one warning only')
    assert.equal(await status(rita.id), 'active')

    await age('last_active_at', '24 months 1 day', rita.id)
    await age('inactivity_warned_at', '29 days', rita.id)
    const counts = await applyRetention(db, mail)
    assert.equal(counts.inactiveAccounts, 1)
    assert.equal(await status(rita.id), 'deleted')
    const left = await db.exec(sql`
      select (select count(*)::int from items) as items, (select count(*)::int from sign_ins) as sign_ins
    `)
    assert.deepEqual(left.rows?.[0], { items: 0, sign_ins: 0 })
  })

  it('never deletes an account signed in since the warning, nor one never warned', async () => {
    await age('last_active_at', '23 months 1 day', rita.id)
    await applyRetention(db, mail)
    await recordSignIn(db, rita.id, 'password')
    const counts1 = await applyRetention(db, mail)
    assert.equal(counts1.inactivityWarnings + counts1.inactiveAccounts, 0)
    assert.equal(await status(rita.id), 'active')

    // Without a mailer nobody is warned, so nobody is deleted for inactivity.
    await age('last_active_at', '25 months', rita.id)
    assert.equal((await applyRetention(db, null)).inactiveAccounts, 0)
    assert.equal(await status(rita.id), 'active')
  })

  it('lists a blocked inactive account for the staff to settle', async () => {
    await createActiveCollectif(db, 'Frog', rita.id)
    await age('last_active_at', '25 months', rita.id)
    await age('inactivity_warned_at', '2 months', rita.id)
    await applyRetention(db, mail)
    assert.deepEqual(
      (await listBlockedInactiveAccounts(db)).map((account) => account.email),
      ['rita@example.org'],
    )
    const admin = createTestApp(db, { adminEmails: ['boss@example.org'] })
    await createActiveUser(db, 'Boss', 'boss@example.org')
    const boss = admin.client()
    await signIn(admin, boss, 'boss@example.org')
    const page = await boss.get('/admin/comptes')
    assert.match(page.text, /Comptes inactifs à régler[\s\S]*rita@example\.org/)
  })

  it('keeps an inactive last responsible of a collectif and counts it as blocked', async () => {
    await createActiveCollectif(db, 'Frog', rita.id)
    await age('last_active_at', '25 months', rita.id)
    await age('inactivity_warned_at', '2 months', rita.id)
    const counts = await applyRetention(db, mail)
    assert.equal(counts.inactiveBlocked, 1)
    assert.equal(await status(rita.id), 'active')
  })

  it('deletes a report 12 months after its decision, and never an open one', async () => {
    await db.exec(sql`
      insert into reports (target, reason, status, decided_at, created_at) values
        ('other', 'image', 'kept', now() - interval '13 months', now() - interval '14 months'),
        ('other', 'image', 'removed', now() - interval '11 months', now() - interval '12 months'),
        ('other', 'image', 'open', null, now() - interval '20 months')
    `)
    assert.equal((await applyRetention(db, mail)).reports, 1)
    const left = await db.exec(sql`select status from reports order by status`)
    assert.deepEqual(
      (left.rows ?? []).map((row) => row.status),
      ['open', 'removed'],
    )
  })

  it('counts each run in the log, numbers only, and logs nothing when nothing went', async () => {
    assert.equal(
      Object.values(await applyRetention(db, mail)).every((n) => n === 0),
      true,
    )
    const none = await db.exec(sql`select count(*)::int as n from audit_log`)
    assert.equal(none.rows?.[0]?.n, 0)

    await db.exec(sql`update sign_ins set at = now() - interval '13 months'`)
    await applyRetention(db, mail)
    const logged = await db.exec(sql`
      select actor_id, payload from audit_log where action = 'retention.applied'
    `)
    assert.equal(logged.rows?.length, 1)
    assert.equal(logged.rows?.[0]?.actor_id, null)
    const payload = (logged.rows?.[0]?.payload ?? {}) as Record<string, number>
    assert.equal(payload.signIns, 1)
    assert.doesNotMatch(JSON.stringify(logged.rows), /rita/i)
  })
})
