import { readFile } from 'node:fs/promises'
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { createTestApp, type TestClient } from '../../../../test/app.ts'
import { signIn } from '../../../../test/auth.ts'
import { openTestDatabase, resetDatabase } from '../../../../test/database.ts'
import { createActiveUser } from '../../../../test/users.ts'
import { listSynonyms, saveSynonyms } from '../../../data/synonyms.ts'
import { setUserRole } from '../../../data/users.ts'
import { routes } from '../../../routes.ts'
import { parseSynonyms, writeSynonyms } from './synonyms-page.tsx'

describe('Administration › Catalogue › Synonymes (US-1.5.3)', () => {
  let db: Database
  let mona: TestClient

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const { id } = await createActiveUser(db, 'Mona', 'mona@example.org')
    await setUserRole(db, id, 'moderator')
    const app = createTestApp(db)
    mona = app.client()
    await signIn(app, mona, 'mona@example.org')
  })
  after(async () => {
    await db.close()
  })

  const url = routes.admin.catalogue.synonyms.href()
  const save = (groupes: string, avant = '') =>
    mona.post(routes.admin.catalogue.saveSynonyms.href(), { groupes, avant })

  it('reads back what it wrote, and logs the count only', async () => {
    const response = await save(' Rallonge , enrouleur\r\n\r\nsono : enceinte, ampli, ampli')
    assert.equal(response.status, 303)
    assert.deepEqual(await listSynonyms(db), [
      { terms: ['Rallonge', 'enrouleur'], oneWay: false },
      { terms: ['sono', 'enceinte', 'ampli'], oneWay: true },
    ])
    assert.match((await mona.get(url)).text, />Rallonge, enrouleur\nsono : enceinte, ampli</)
    const log = await db.exec(sql`
      select payload from audit_log where action = 'synonyms.changed'
    `)
    assert.deepEqual(log.rows, [{ payload: { count: 2 } }])
    // The same text, sent back with a browser's line ends.
    const again = 'Rallonge, enrouleur\r\nsono : enceinte, ampli'
    assert.equal((await save('projo, beamer', again)).status, 303)
  })

  it('says which line is wrong, and keeps what was typed', async () => {
    const cases: [string, RegExp][] = [
      ['rallonge, touret\nseul', /Ligne 2 : écrivez au moins deux mots/],
      ['a, b : c', /un seul mot avant « : »/],
      ['a : b : c', /un seul « : »/],
      ['a, …', /un mot sans lettre/],
      [`a, ${'b'.repeat(61)}`, /60 caractères/],
    ]
    for (const [text, error] of cases) {
      const response = await save(text)
      assert.equal(response.status, 400, text)
      assert.match(response.text, error)
    }
    assert.match((await save('seul')).text, />seul<\/textarea>/)
    assert.deepEqual(await listSynonyms(db), [])
  })

  it('does not undo what someone else saved meanwhile', async () => {
    await saveSynonyms(db, [{ terms: ['projo', 'beamer'], oneWay: false }])
    const response = await save('rallonge, touret')
    assert.equal(response.status, 400)
    assert.match(response.text, /La liste a changé entre-temps/)
    // A wrong line first does not hide it: the page keeps the list it was opened on.
    const wrong = await save('seul')
    assert.match(wrong.text, /name="avant" value=""/)
    assert.equal((await save('rallonge, touret', 'projo, beamer')).status, 303)
  })

  it('lets one of two saves at the same moment through, and warns the other', async () => {
    const [one, two] = await Promise.all([save('rallonge, touret'), save('projo, beamer')])
    assert.deepEqual([one.status, two.status].sort(), [303, 400])
    assert.equal((await listSynonyms(db)).length, 1)
  })

  it('refuses a control character', async () => {
    assert.match((await save('a\u0000, b')).text, /caractère invisible/)
  })

  it('reads the starting list of the migration as it writes it', async () => {
    const file = new URL('../../../../db/migrations/0032_search_synonyms/up.sql', import.meta.url)
    const script = await readFile(file, 'utf8')
    await db.executeScript(script.slice(script.indexOf('insert into search_synonyms')))
    const groups = await listSynonyms(db)
    assert.equal(groups.length, 34)
    assert.deepEqual(parseSynonyms(writeSynonyms(groups)), { groups })
  })
})
