// The sign-in log (US-1.0.7): each sign-in is kept 12 months, moves the last activity, and shows
// in the person's account and in their data copy.
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp } from '../../test/app.ts'
import { signIn } from '../../test/auth.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createActiveUser } from '../../test/users.ts'
import { collectPersonalData } from './personal-data.ts'
import { deleteOldSignIns, listRecentSignIns, recordSignIn } from './sign-ins.ts'
import type { User } from './tables.ts'

describe('sign-in log (US-1.0.7)', () => {
  let db: Database
  let rita: User

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    rita = await createActiveUser(db, 'Rita', 'rita@example.org')
  })
  after(async () => {
    await db.close()
  })

  it('records a link sign-in, moves the last activity and voids an inactivity warning', async () => {
    await db.exec(sql`
      update users set last_active_at = now() - interval '23 months', inactivity_warned_at = now()
      where id = ${rita.id}
    `)
    const app = createTestApp(db)
    await signIn(app, app.client(), 'rita@example.org')

    assert.deepEqual(
      (await listRecentSignIns(db, rita.id)).map((signIn) => signIn.method),
      ['link'],
    )
    const user = await db.exec(sql`
      select last_active_at > now() - interval '1 minute' as recent, inactivity_warned_at
      from users where id = ${rita.id}
    `)
    assert.equal(user.rows?.[0]?.recent, true)
    assert.equal(user.rows?.[0]?.inactivity_warned_at, null)
  })

  it('lists the latest sign-ins first, five by default', async () => {
    for (let i = 0; i < 6; i++) await recordSignIn(db, rita.id, i === 5 ? 'password' : 'link')
    await db.exec(sql`
      update sign_ins set at = now() - interval '1 hour' * ((select max(id) from sign_ins) - id)
    `)
    const recent = await listRecentSignIns(db, rita.id)
    assert.equal(recent.length, 5)
    assert.equal(recent[0]?.method, 'password')
    const times = recent.map((one) => one.at.getTime())
    assert.deepEqual(
      times,
      [...times].sort((a, b) => b - a),
    )
  })

  it('deletes the sign-ins older than 12 months only', async () => {
    await recordSignIn(db, rita.id, 'link')
    await recordSignIn(db, rita.id, 'password')
    await db.exec(sql`
      update sign_ins set at = now() - interval '13 months'
      where id = (select min(id) from sign_ins)
    `)
    assert.equal(await deleteOldSignIns(db), 1)
    assert.deepEqual(
      (await listRecentSignIns(db, rita.id)).map((signIn) => signIn.method),
      ['password'],
    )
  })

  it("puts the sign-ins in the person's data copy", async () => {
    await recordSignIn(db, rita.id, 'password')
    const data = await collectPersonalData(db, rita.id)
    assert.equal(data.signIns.length, 1)
    assert.equal(data.signIns[0]?.method, 'password')
    assert.ok(data.account.lastActiveAt, 'the last activity the inactivity purge reads')
  })

  it("shows the recent sign-ins on the person's account page", async () => {
    const app = createTestApp(db)
    const client = app.client()
    await signIn(app, client, 'rita@example.org')
    const page = await client.get('/compte/profil')
    assert.match(page.text, /Connexions récentes/)
    assert.match(page.text, /lien par e-mail/i)
  })
})
