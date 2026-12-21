import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { createSession } from 'remix/session'
import { after, before, describe, it } from 'remix/test'

import { openTestDatabase } from '../../test/database.ts'
import { createActiveUser } from '../../test/users.ts'
import { logAction, logActions } from './audit-log.ts'
import { createPostgresSessionStorage } from './sessions.ts'

// The query builder encodes these columns: a value encoded before would be stored as a JSON string.
describe('JSON columns', () => {
  let db: Database

  before(async () => {
    db = await openTestDatabase()
  })
  after(async () => {
    await db.close()
  })

  it('stores audit payloads as objects', async () => {
    const user = await createActiveUser(db, 'Alice', 'alice@example.org')
    const entry = {
      actorId: user.id,
      action: 'item.updated',
      entity: 'item',
      entityId: user.id,
      payload: { items: 2 },
    }
    await logAction(db, entry)
    await logActions(db, [entry])

    const stored = await db.exec(
      sql`select jsonb_typeof(payload) as type from audit_log where entity_id = ${user.id}`,
    )
    assert.deepEqual(
      stored.rows?.map((row) => row.type),
      ['object', 'object'],
    )
  })

  it('stores session data as an array', async () => {
    const user = await createActiveUser(db, 'Bob', 'bob@example.org')
    const session = createSession()
    session.set('userId', user.id)
    await createPostgresSessionStorage(db).save(session)

    const stored = await db.exec(
      sql`select jsonb_typeof(data) as type from sessions where user_id = ${user.id}`,
    )
    assert.equal(stored.rows?.[0]?.type, 'array')
  })
})
