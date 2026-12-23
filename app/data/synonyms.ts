// The search's synonyms (US-1.5.3): the only module that reads or writes `search_synonyms`.
import { type Database, sql } from 'remix/data-table'

import { tellingWords } from './search.ts'

/** Words that mean the same; `oneWay`: only the first one brings the others. */
export interface SynonymGroup {
  terms: string[]
  oneWay: boolean
}

/** A part of a search: its words, and what else means the same, each as words. */
export interface SearchTerm {
  words: string[]
  others: string[][]
}

/** Every group, in the order of its editing page. */
export async function listSynonyms(db: Database): Promise<SynonymGroup[]> {
  const result = await db.exec(sql`
    select terms, one_way from search_synonyms order by position
  `)
  return (result.rows ?? []).map((row) => ({
    terms: row.terms as string[],
    oneWay: row.one_way === true,
  }))
}

/** Makes other changes of the list wait for the end of this transaction; reading stays possible. */
export async function lockSynonyms(db: Database): Promise<void> {
  await db.exec(sql`lock table search_synonyms in share row exclusive mode`)
}

/** Replaces the whole list. */
export async function saveSynonyms(db: Database, groups: readonly SynonymGroup[]): Promise<void> {
  await db.exec(sql`delete from search_synonyms`)
  if (groups.length === 0) return
  await db.exec(sql`
    insert into search_synonyms (position, terms, one_way)
    select n, array(select json_array_elements_text(line -> 'terms')), (line ->> 'oneWay')::boolean
    from json_array_elements(${JSON.stringify(groups)}::json) with ordinality as list (line, n)
  `)
}

/** The search's words cut into terms: the longest that a group knows, else one word. */
export async function readTerms(db: Database, words: readonly string[]): Promise<SearchTerm[]> {
  const result = await db.exec(sql`
    select array(select search_fold(term) from unnest(terms) with ordinality u (term, n) order by n)
             as terms, one_way
    from search_synonyms order by position
  `)
  const groups = (result.rows ?? []).map((row) => ({
    terms: (row.terms as string[]).map((term) => tellingWords(term)),
    oneWay: row.one_way === true,
  }))
  const terms: SearchTerm[] = []
  for (let at = 0; at < words.length; ) {
    let length = 1
    let others: string[][] = []
    for (const group of groups) {
      group.terms.forEach((term, index) => {
        if (term.length === 0 || (group.oneWay && index > 0)) return
        if (!term.every((word, offset) => words[at + offset] === word)) return
        if (term.length > length) others = []
        if (term.length < length) return
        length = term.length
        others.push(...group.terms.filter((other) => other !== term && other.length > 0))
      })
    }
    terms.push({ words: words.slice(at, at + length), others })
    at += length
  }
  return terms
}
