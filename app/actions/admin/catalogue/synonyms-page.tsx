import type { Handle } from 'remix/component'

import type { SynonymGroup } from '../../../data/synonyms.ts'
import { routes } from '../../../routes.ts'
import { CsrfField, TextArea } from '../../../ui/form.tsx'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { hasControlCharacter } from '../../../validation.ts'

const maxGroups = 300
const maxTerms = 20
const maxTermLength = 60

/** The groups as their page writes them, one per line. */
export function writeSynonyms(groups: readonly SynonymGroup[]): string {
  return groups
    .map(({ terms, oneWay }) =>
      oneWay ? `${terms[0]} : ${terms.slice(1).join(', ')}` : terms.join(', '),
    )
    .join('\n')
}

/** Reads the page's text back, or says in French which line is wrong. */
export function parseSynonyms(text: string): { groups: SynonymGroup[] } | { error: string } {
  const groups: SynonymGroup[] = []
  for (const [index, line] of text.split(/\r\n|\r|\n/).entries()) {
    if (line.trim() === '') continue
    const wrong = (what: string) => ({ error: `Ligne ${index + 1} : ${what}` })
    if (hasControlCharacter(line)) return wrong('un caractère invisible, à effacer.')
    const [first = '', ...rest] = line.split(':')
    if (rest.length > 1) return wrong('un seul « : » par ligne.')
    const oneWay = rest.length === 1
    if (oneWay && first.includes(',')) return wrong('un seul mot avant « : ».')
    const terms = [
      ...new Set(line.split(/[:,]/).map((term) => term.trim().normalize('NFC'))),
    ].filter(Boolean)
    if (terms.length < 2) return wrong('écrivez au moins deux mots, séparés par une virgule.')
    if (terms.length > maxTerms) return wrong(`${maxTerms} mots au maximum.`)
    if (terms.some((term) => term.length > maxTermLength)) {
      return wrong(`${maxTermLength} caractères par mot au maximum.`)
    }
    if (terms.some((term) => !/[\p{L}\p{N}]/u.test(term))) return wrong('un mot sans lettre.')
    groups.push({ terms, oneWay })
  }
  if (groups.length > maxGroups) return { error: `${maxGroups} lignes au maximum.` }
  return { groups }
}

/** Administration › Catalogue › Synonymes (US-1.5.3): one text, one group per line. */
export function SynonymsPage(
  handle: Handle<{
    viewer: Viewer
    csrfToken: string
    text: string
    /** The list as it was when the page opened, to notice another change. */
    before: string
    error?: string
  }>,
) {
  return () => {
    const { viewer, csrfToken, text, before, error } = handle.props
    return (
      <Layout
        title="Synonymes"
        invalid={Boolean(error)}
        viewer={viewer}
        section="admin"
        back={routes.admin.catalogue.index.href()}
      >
        <h1>Synonymes de la recherche</h1>
        <dl class="facts">
          <dt>rallonge, enrouleur</dt>
          <dd>L’un trouve l’autre.</dd>
          <dt>sono : enceinte, ampli</dt>
          <dd>« sono » trouve les autres, pas l’inverse.</dd>
        </dl>
        <form method="post" action={routes.admin.catalogue.saveSynonyms.href()} class="stack">
          <CsrfField token={csrfToken} />
          <input type="hidden" name="avant" value={before} />
          <TextArea
            label="Un groupe par ligne"
            name="groupes"
            value={text}
            rows={24}
            error={error}
            required
          />
          <button type="submit">Enregistrer</button>
        </form>
      </Layout>
    )
  }
}
