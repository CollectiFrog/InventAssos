import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, describe, it } from 'remix/test'

import { createActiveCollectif } from '../../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../../test/database.ts'
import { createTestItem } from '../../test/items.ts'
import { createTestLocation } from '../../test/locations.ts'
import { createActiveUser } from '../../test/users.ts'
import { parseItemSort } from '../ui/item-table.tsx'
import { type ItemScope, itemSortColumns, listInventory } from './items.ts'
import { addPiecesToKit, createKit, findKit } from './kits.ts'
import { readWords } from './search.ts'
import { listSynonyms, readTerms, saveSynonyms } from './synonyms.ts'

const everything: ItemScope = { everything: true }

describe('the words of a search (US-1.5.1)', () => {
  let db: Database
  before(async () => {
    db = await openTestDatabase()
  })
  after(async () => {
    await db.close()
  })

  it('reads words without accents, small words nor plurals', async () => {
    const cases: [string, string[]][] = [
      ['Câbles  de  l’Étage', ['cable', 'etage']],
      ['Écran\u00a0Œuvre × 3', ['ecran', 'oeuvre', '3']],
      // A letter and its accent typed apart.
      ['Le\u0301gende', ['legende']],
      ['barnum 3x6', ['barnum', '3x6']],
      ['PAR LED 18x10 W', ['par', 'led', '18x10']],
      ['de la', ['de', 'la']],
      ['tente 3 × 3 m', ['tente', '3x3']],
      ['2 x 3 x 4', ['2x3x4']],
      ['% | \' ";--', []],
    ]
    for (const [typed, words] of cases) assert.deepEqual(await readWords(db, typed), words, typed)
    assert.equal(
      (await readWords(db, 'un deux trois quatre cinq six sept huit neuf dix')).length,
      8,
    )
  })
})

describe('the inventory search (US-1.5.1, US-1.5.2)', () => {
  let db: Database
  let frog: string
  let rita: string
  let zoe: string

  before(async () => {
    db = await openTestDatabase()
    await resetDatabase(db)
    rita = (await createActiveUser(db, 'Rita', 'rita@example.org')).id
    zoe = (await createActiveUser(db, 'Zoé', 'zoe@example.org')).id
    frog = (await createActiveCollectif(db, 'Frog', rita)).id
    const place = (await createTestLocation(db, { collectifId: frog }, 'Hangar bleu')).id
    const add = async (name: string, category: string, brand = '', model = '', text = '') => {
      const { id } = await createTestItem(db, {
        locationId: place,
        owner: { collectifId: frog },
        createdBy: rita,
        name,
        quantity: 2,
      })
      await db.exec(sql`
        update items set category_id = ${category}, brand = nullif(${brand}, ''),
          model = nullif(${model}, ''), description = nullif(${text}, '') where id = ${id}
      `)
      return id
    }
    await add('Barnum 3 x 6 m', 'structure')
    await add('Câble XLR 10 m', 'cabling', 'Cordial')
    await add('Enceinte active', 'sound', 'Alto', 'TS212')
    await add('Lyre LED 150 W spot', 'lighting', 'BeamZ', 'Fuze 150S', 'Prévoir deux personnes')
    const micro = await add('Micro voix', 'sound', 'Shure', 'SM58')
    await add('Pied de micro', 'sound', 'K&M', '210/9', 'Pour micro voix')
    await add('Praticable 2 x 1 m', 'structure')
    await add('Vidéoprojecteur', 'video', 'Epson')
    const kit = await createKit(db, {
      owner: { collectifId: frog },
      label: 'Valise verte',
      locationId: place,
    })
    const found = await findKit(db, kit)
    assert.ok(found)
    await addPiecesToKit(db, found, micro, 1)
    await db.exec(sql`update items set visibility = 'public'`)
  })
  after(async () => {
    await db.close()
  })

  const search = async (query: string, scope: ItemScope = everything) => {
    const page = await listInventory(db, {
      scope,
      page: 1,
      pageSize: 50,
      filters: { query },
      sort: { column: 'pertinence', descending: false },
    })
    assert.equal(page.total, page.items.length)
    return page.items.map((item) => item.name)
  }

  it('finds what is meant, however it is typed', async () => {
    const cases: [string, string[]][] = [
      ['enceintes', ['Enceinte active']],
      ['spot lyre', ['Lyre LED 150 W spot']],
      ['shure micros', ['Micro voix']],
      ['barnum 3x6', ['Barnum 3 x 6 m']],
      ['barnum 3 × 6', ['Barnum 3 x 6 m']],
      ['cable 10m', ['Câble XLR 10 m']],
      ['sm 58', ['Micro voix']],
      ['ts-212', ['Enceinte active']],
      ['fuze150s', ['Lyre LED 150 W spot']],
      ['video projecteur', ['Vidéoprojecteur']],
      ['barnun', ['Barnum 3 x 6 m']],
      ['enceinte aktive', ['Enceinte active']],
      ['structure', ['Barnum 3 x 6 m', 'Praticable 2 x 1 m']],
      ['enceinte frog rennes', ['Enceinte active']],
      ['barnum shure', []],
      ['%', []],
    ]
    for (const [typed, names] of cases) assert.deepEqual(await search(typed), names, typed)
  })

  it('puts the closest first: the name, a whole word, then the rest', async () => {
    assert.deepEqual(await search('micro voix'), ['Micro voix', 'Pied de micro'])
    assert.deepEqual(await search('cable'), ['Câble XLR 10 m', 'Praticable 2 x 1 m'])
    // « personnes » holds « son », which is not what was meant.
    assert.ok(!(await search('son')).includes('Lyre LED 150 W spot'))
  })

  it('does not cut numbers', async () => {
    assert.deepEqual(await search('lyre 50'), [])
    assert.deepEqual(await search('barnum 3x60'), [])
    assert.deepEqual(await search('barnum 3 x 60'), [])
  })

  it('forgives one letter wrong, missing, added or swapped, and says so', async () => {
    for (const typed of ['mirco', 'micto', 'enceite', 'micrro', 'pratiquable', 'barnun']) {
      const page = await listInventory(db, {
        scope: everything,
        page: 1,
        pageSize: 50,
        filters: { query: typed },
      })
      assert.ok(page.total > 0, typed)
      assert.equal(page.near, page.total, typed)
    }
    // Four letters resemble too much.
    assert.deepEqual(await search('pide'), [])
  })

  it('looks for a typo only when no item holds the word, whatever the filters', async () => {
    assert.deepEqual(await search('praticable'), ['Praticable 2 x 1 m'])
    const elsewhere = await listInventory(db, {
      scope: everything,
      page: 1,
      pageSize: 50,
      filters: { query: 'cable', quantity: 3 },
    })
    assert.equal(elsewhere.total, 0)
  })

  it('never searches a card on what it does not show', async () => {
    await db.exec(sql`
      update items set ref = 'SECRET-77', description = 'Code du cadenas 4821' where name = 'Micro voix'
    `)
    const outsider: ItemScope = { everything: false, userId: zoe, collectifIds: [] }
    for (const typed of ['secret', '77', 'cadenas', '4821', 'micro cadenas']) {
      assert.deepEqual(await search(typed, outsider), [], typed)
      assert.deepEqual(await search(typed), ['Micro voix'], typed)
    }
    await db.exec(sql`update items set ref = null, description = null where name = 'Micro voix'`)
  })

  it('sorts by every column, both ways', async () => {
    for (const column of itemSortColumns) {
      for (const value of [column, `-${column}`]) {
        for (const query of [undefined, 'micro']) {
          const { total } = await listInventory(db, {
            scope: everything,
            page: 1,
            pageSize: 5,
            filters: { query },
            sort: parseItemSort(value),
          })
          assert.equal(total, query ? 2 : 8, value)
        }
      }
    }
  })

  it('counts a city once, however it is spelled', async () => {
    await createTestLocation(db, { collectifId: frog }, 'Annexe')
    await db.exec(sql`update locations set city = 'RENNES' where name = 'Annexe'`)
    await db.exec(sql`
      update item_units set location_id = (select id from locations where name = 'Annexe')
      where item_id = (select id from items where name = 'Vidéoprojecteur')
    `)
    const page = await listInventory(db, { scope: everything, page: 1, pageSize: 1 })
    assert.deepEqual([...page.counts.byCity], [['Rennes', 8]])
    await db.exec(sql`
      update item_units set location_id = (select id from locations where name = 'Hangar bleu')
    `)
  })

  it('reads lots and places for whoever sees the item, never for a card', async () => {
    const member: ItemScope = { everything: false, userId: rita, collectifIds: [frog] }
    const outsider: ItemScope = { everything: false, userId: zoe, collectifIds: [] }
    assert.deepEqual(await search('valise verte', member), ['Micro voix'])
    assert.equal((await search('hangar', member)).length, 8)
    assert.deepEqual(await search('valise verte', outsider), [])
    assert.deepEqual(await search('hangar', outsider), [])
    assert.deepEqual(await search('micro shure', outsider), ['Micro voix'])
  })

  it('brings synonyms after what was typed, one way or both (US-1.5.3)', async () => {
    await saveSynonyms(db, [
      { terms: ['enceinte', 'haut-parleur'], oneWay: false },
      { terms: ['estrade', 'praticable'], oneWay: false },
      { terms: ['sono', 'enceinte', 'micro'], oneWay: true },
    ])
    assert.deepEqual((await listSynonyms(db))[2], {
      terms: ['sono', 'enceinte', 'micro'],
      oneWay: true,
    })
    const near = async (query: string) => {
      const page = await listInventory(db, {
        scope: everything,
        page: 1,
        pageSize: 50,
        filters: { query },
        sort: { column: 'nom', descending: false },
      })
      return [page.items.map((item) => item.name), page.near]
    }
    assert.deepEqual(await near('haut parleurs'), [['Enceinte active'], 1])
    assert.deepEqual(await near('haut-parleur alto'), [['Enceinte active'], 1])
    assert.deepEqual(await near('haut parleur shure'), [[], 0])
    assert.deepEqual(await near('estrades'), [['Praticable 2 x 1 m'], 1])
    assert.deepEqual(await near('sono'), [['Enceinte active', 'Micro voix', 'Pied de micro'], 3])
    // One way: « enceinte » does not bring the microphones.
    assert.deepEqual(await near('enceinte'), [['Enceinte active'], 0])
    await saveSynonyms(db, [])
    assert.deepEqual(await listSynonyms(db), [])
  })

  it('takes the longest synonym it knows', async () => {
    await saveSynonyms(db, [
      { terms: ['table', 'plateau'], oneWay: false },
      { terms: ['table de mixage', 'console son'], oneWay: false },
    ])
    const terms = await readTerms(db, await readWords(db, 'table de mixage yamaha'))
    assert.deepEqual(terms, [
      { words: ['table', 'mixage'], others: [['console', 'son']] },
      { words: ['yamaha'], others: [] },
    ])
    await saveSynonyms(db, [])
  })

  it('counts what each filter would show, the others kept (US-1.5.5)', async () => {
    await db.exec(sql`
      update item_units set condition = 'worn'
      where item_id = (select id from items where name = 'Micro voix')
    `)
    const counts = async (filters: Parameters<typeof listInventory>[1]['filters']) => {
      const page = await listInventory(db, { scope: everything, page: 1, pageSize: 1, filters })
      return [page.total, Object.fromEntries(page.counts.byCategory), page.counts]
    }
    const [total, byCategory] = await counts({ query: 'micro' })
    assert.deepEqual([total, byCategory], [2, { sound: 2 }])
    // The category's own menu still offers the others; the condition's follows the category.
    const [chosen, categories, all] = await counts({ categoryId: 'sound' })
    assert.equal(chosen, 3)
    assert.equal((categories as Record<string, number>).structure, 2)
    assert.deepEqual([...(all as { byCondition: Map<string, number> }).byCondition], [['worn', 1]])
    assert.equal((await counts({ condition: 'worn' }))[0], 1)
    assert.equal((await counts({ condition: 'worn', categoryId: 'video' }))[0], 0)
    assert.equal((await counts({ quantity: 2 }))[0], 8)
    assert.equal((await counts({ quantity: 3 }))[0], 0)
  })

  it('offers the items that hold the most words when none holds them all (US-1.5.4)', async () => {
    const loose = await listInventory(db, {
      scope: everything,
      page: 1,
      pageSize: 50,
      filters: { query: 'enceinte alto bluetooth' },
      loose: true,
    })
    assert.deepEqual(
      loose.items.map((item) => item.name),
      ['Enceinte active'],
    )
    assert.equal(loose.near, 1)
    // Within the category chosen, even when an item elsewhere holds more words.
    const chosen = await listInventory(db, {
      scope: everything,
      page: 1,
      pageSize: 50,
      filters: { query: 'enceinte alto barnum', categoryId: 'structure' },
      loose: true,
    })
    assert.deepEqual(
      chosen.items.map((item) => item.name),
      ['Barnum 3 x 6 m'],
    )
  })

  it('knows the total on a page past the end', async () => {
    const page = await listInventory(db, { scope: everything, page: 9, pageSize: 5 })
    assert.deepEqual([page.items.length, page.total], [0, 8])
  })
})
