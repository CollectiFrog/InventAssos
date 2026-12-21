import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, describe, it } from 'remix/test'

import { openTestDatabase } from '../../test/database.ts'
import { sqlArray } from './sql-array.ts'

describe('sqlArray', () => {
  let db: Database

  before(async () => {
    db = await openTestDatabase()
  })
  after(async () => {
    await db.close()
  })

  async function matches(values: readonly string[]): Promise<unknown> {
    const result = await db.exec(
      sql`select ${'b'}::text = any(${sqlArray(values)}::text[]) as found, ${1}::int as after`,
    )
    assert.equal(result.rows?.[0]?.after, 1)
    return result.rows?.[0]?.found
  }

  it('binds the whole array as one parameter, whatever surrounds it', async () => {
    assert.equal(await matches(['a', 'b']), true)
    assert.equal(await matches(['a']), false)
  })

  it('accepts an empty array, which matches nothing', async () => {
    assert.equal(await matches([]), false)
  })
})
