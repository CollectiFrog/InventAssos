// How the text searches read what is typed (ADR 0046): words in any order, each found at the start
// of a word, inside one, or despite a typo. The items' search adds up what each word is worth.
import { type Database, type SqlStatement, sql } from 'remix/data-table'

/** Words that say nothing on their own; kept when nothing else was typed. */
const smallWords = new Set(
  'a au aux avec d de des du en et l la le les ou pour sur un une'.split(' '),
)
/** Beyond, words are ignored: nobody types that many. */
const maxWords = 8
/** From here a typo is looked for; shorter words resemble too many others. */
const typoLength = 5
/** How alike a typo and a word must be, from 0 to 1: one letter wrong in a word of six. */
const typoLikeness = 0.4

/** The words of a search as `search_fold` writes them, without small words nor plural marks. */
export async function readWords(db: Database, text: string): Promise<string[]> {
  const result = await db.exec(sql`select search_fold(${text}) as folded`)
  return [...new Set(tellingWords(String(result.rows?.[0]?.folded ?? '')))].slice(0, maxWords)
}

/** The words of a folded text that say something, in their order; « 3 x 6 » is one, as « 3x6 ». */
export function tellingWords(folded: string): string[] {
  const all = folded
    .replace(/(\d) x (?=\d)/g, '$1x')
    .split(/[ |]+/)
    .filter(Boolean)
  const telling = all.filter((word) => !smallWords.has(word) && !/^[a-z]$/.test(word))
  return (telling.length > 0 ? telling : all).map(withoutPlural)
}

/** « enceintes » → « enceinte », which both forms start with. */
function withoutPlural(word: string): string {
  return /^[a-z]{4,}$/.test(word) ? word.replace(/[sx]$/, '') : word
}

/** What a word found in a folded text is worth, from 0 to 1; a whole word before a part of one. */
function worth(text: SqlStatement, word: string): SqlStatement {
  if (/^\d+$/.test(word)) {
    return sql`case
      when ${text} ~ ${`(^|[^0-9])${word}([^0-9]|$)`} then 1
      when ${text} ~ ${`(^|[^0-9])${word}`} then 0.6
      else 0 end`
  }
  const joined = sql`replace(${text}, ' ', '')`
  // « 3x6 », « 150w », « sm58 »: written with or without spaces, never cutting a number.
  if (/\d/.test(word)) {
    const from = /^\d/.test(word) ? `(^|[^0-9])${word}` : word
    return sql`case when ${joined} ~ ${/\d$/.test(word) ? `${from}([^0-9]|$)` : from} then 0.9
      when ${joined} ~ ${from} then 0.6 else 0 end`
  }
  return sql`case
    when ' ' || ${text} || ' ' like ${`% ${word} %`} then 1
    when ' ' || ${text} like ${`% ${word}%`} then 0.9
    when ${word.length >= 4} and ${text} like ${`%${word}%`} then 0.4
    when ${word.length >= 6} and ${joined} like ${`%${word}%`} then 0.3
    else 0 end`
}

/** Whether a folded text holds one of these terms, each as whole words: how synonyms are found. */
export function holdsTerm(text: SqlStatement, terms: readonly string[][]): SqlStatement {
  let any = sql`false`
  for (const words of terms) {
    let all = sql`true`
    for (const word of words) all = sql`${all} and ' ' || ${text} ~ ${` ${word}[sx]?( |$)`}`
    any = sql`${any} or (${all})`
  }
  return sql`(${any})`
}

/** What a word is worth over several folded texts, each with its weight: the best one counts. */
export function wordScore(
  texts: readonly { text: SqlStatement; weight: number }[],
  word: string,
): SqlStatement {
  let best = sql`0::numeric`
  for (const { text, weight } of texts) {
    best = sql`greatest(${best}, ${weight}::numeric * (${worth(text, word)}))`
  }
  return best
}

/** How much a folded text resembles a word it does not hold, from 0 to 1; 0 for short words. */
export function typoScore(text: SqlStatement, word: string): SqlStatement {
  if (word.length < typoLength || /\d/.test(word)) return sql`0::numeric`
  return sql`(case
    when strict_word_similarity(${word}, ${text}) >= ${typoLikeness}::float
      then strict_word_similarity(${word}, ${text})
    when ${text} ~ ${`(^| )(${oneSlip(word)})[sx]?( |$)`} then 0.4
    else 0 end)::numeric`
}

/** One letter wrong, missing, added or swapped: what likeness misses in the shorter words. */
function oneSlip(word: string): string {
  const forms = new Set<string>()
  for (let at = 0; at < word.length; at++) {
    const [before, after] = [word.slice(0, at), word.slice(at + 1)]
    forms.add(`${before}[a-z]${after}`)
    forms.add(`${before}${after}`)
    forms.add(`${before}[a-z]${word.slice(at)}`)
    if (after) forms.add(`${before}${after[0]}${word[at]}${after.slice(1)}`)
  }
  return [...forms].join('|')
}

/** Whether a raw text holds every word; for the small searches that need no order. */
export function holdsWords(text: SqlStatement, words: readonly string[]): SqlStatement {
  const folded = sql`search_fold(${text})`
  let all = sql`true`
  for (const word of words) all = sql`${all} and (${worth(folded, word)}) > 0`
  return words.length > 0 ? sql`(${all})` : sql`false`
}
