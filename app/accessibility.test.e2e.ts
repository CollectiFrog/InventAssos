// US-0.7.9, ADR 0024: axe-core audits the key pages at the three shell widths of ADR 0022.
// Any WCAG 2.1 A or AA violation fails the test, with the rule and the elements concerned.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import type { AxeResults } from 'axe-core'
import type { Page } from 'playwright'
import * as assert from 'remix/assert'
import { type Database, sql } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { signInWithBrowser, startBrowserApp } from '../test/browser.ts'
import { createActiveCollectif } from '../test/collectifs.ts'
import { openTestDatabase, resetDatabase } from '../test/database.ts'
import { createTestItem } from '../test/items.ts'
import { createTestLocation } from '../test/locations.ts'
import { createActiveUser } from '../test/users.ts'
import { createOuting, setItemTracking } from './data/availability.ts'
import { createImport } from './data/imports.ts'
import { createKit } from './data/kits.ts'
import { createReport } from './data/reports.ts'
import { labelPiece, putPiecesInKit, reportSomePieces } from './data/units.ts'
import { addDays, today } from './days.ts'

const widths = [
  { width: 390, height: 844 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
]

/** axe-core's browser build. Evaluated through Playwright: the app's CSP refuses injected scripts. */
const axeSource = readFileSync(
  createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  'utf8',
)

/** Violations of WCAG 2.1 A and AA on the page, as readable lines. */
async function violations(page: Page): Promise<string[]> {
  await page.evaluate(axeSource)
  const results = await page.evaluate(() =>
    (globalThis as unknown as { axe: { run(options: object): Promise<AxeResults> } }).axe.run({
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    }),
  )
  return results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  )
}

/**
 * Controls whose tap area is too small on a phone, or crosses another's (US-0.7.9, ADR 0045):
 * 44 px for buttons, menus and navigation links, 40 px for fields. The area is the control and its
 * `::after`, which reaches past it. Links inside running text are exempt, as in WCAG 2.5.8. A
 * checkbox or radio inside its label is measured by the label, which toggles it; so is a hidden
 * field whose label is drawn as a button.
 */
async function tapAreaFaults(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selector =
      'button, input:not([type=hidden]), select, textarea, summary, nav a, a.button, a.chip, a.text-action'
    const fixedAncestor = (element: Element): Element | null => {
      for (let one: Element | null = element; one; one = one.parentElement) {
        if (['fixed', 'sticky'].includes(getComputedStyle(one).position)) return one
      }
      return null
    }
    const targets = [...document.querySelectorAll<HTMLElement>(selector)]
      .filter((element) => element.offsetParent !== null)
      .map((element) => {
        const toggled =
          element instanceof HTMLInputElement && ['checkbox', 'radio'].includes(element.type)
        const drawn = element.matches('input.visually-hidden')
        const label = (element as HTMLInputElement).labels?.[0]
        const target = (drawn && label) || (toggled && element.closest('label')) || element
        const { left, top, right, bottom, width } = target.getBoundingClientRect()
        const area = { left, top, right, bottom }
        const after = getComputedStyle(target, '::after')
        if (
          after.content !== 'none' &&
          after.position === 'absolute' &&
          getComputedStyle(target).position !== 'static'
        ) {
          area.left += Math.min(0, Number.parseFloat(after.left))
          area.top += Math.min(0, Number.parseFloat(after.top))
          area.right -= Math.min(0, Number.parseFloat(after.right))
          area.bottom -= Math.min(0, Number.parseFloat(after.bottom))
        }
        const text = (element.textContent ?? '').trim().slice(0, 30)
        const name = `<${element.tagName.toLowerCase()} class="${element.className}" name="${element.getAttribute('name') ?? ''}"> « ${text} »`
        const field = !toggled && !drawn && element.matches('input, select, textarea')
        return { target, area, name, shown: width > 0, least: field ? 40 : 44 }
      })
      .filter((one) => one.shown)
    const faults: string[] = []
    // Half a pixel of slack: layout rounding gives 43.99 px for a 44 px control.
    for (const { area, name, least } of targets) {
      const width = area.right - area.left
      const height = area.bottom - area.top
      if (Math.min(width, height) < least - 0.5) {
        faults.push(`tap-area-${least}: ${name} ${Math.round(width)}×${Math.round(height)}`)
      }
    }
    const visible = targets.filter((one) => one.target.checkVisibility())
    visible.forEach((one, index) => {
      for (const other of visible.slice(index + 1)) {
        if (one.target.contains(other.target) || other.target.contains(one.target)) continue
        // The magnifier sits inside its field, which keeps clear of it (padding).
        if (one.target.closest('.search-bar') && other.target.closest('.search-bar')) continue
        if (fixedAncestor(one.target) !== fixedAncestor(other.target)) continue
        const across =
          Math.min(one.area.right, other.area.right) - Math.max(one.area.left, other.area.left)
        const down =
          Math.min(one.area.bottom, other.area.bottom) - Math.max(one.area.top, other.area.top)
        if (Math.min(across, down) > 1) {
          faults.push(
            `tap-areas-cross: ${one.name} and ${other.name} by ${Math.round(across)}×${Math.round(down)}`,
          )
        }
      }
    })
    return [...new Set(faults)]
  })
}

/** Audits each path in turn and fails with every violation found, page by page. */
async function audit(page: Page, paths: string[]): Promise<void> {
  const found: string[] = []
  for (const path of paths) {
    await page.goto(path)
    for (const line of await violations(page)) found.push(`${path} → ${line}`)
    if ((page.viewportSize()?.width ?? 0) < 720) {
      for (const line of await tapAreaFaults(page)) found.push(`${path} → ${line}`)
      // One top bar for the whole phone site: 44 px of account link, 8 around, 1 of border.
      const bar = await page.evaluate(
        () => document.querySelector('.top-bar')?.getBoundingClientRect().height ?? null,
      )
      if (bar !== null && bar !== 61) found.push(`${path} → top bar of ${bar} px, not 61`)
    }
  }
  assert.equal(found.length, 0, `\n${found.join('\n')}`)
}

describe('accessibility of the key pages (US-0.7.9)', () => {
  let db: Database
  let itemPath = ''
  let lyrePath = ''
  let lyreForm = ''
  let piecePath = ''
  let importPath = ''

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const rita = await createActiveUser(db, 'Rita Martin', 'rita@example.org')
    const frog = await createActiveCollectif(db, "Collecti'FROG", rita.id)
    const local = await createTestLocation(db, { collectifId: frog.id }, 'Local')
    await createTestLocation(db, { userId: rita.id }, 'Garage')
    for (const name of ['Console', 'Projecteur', 'Barnum']) {
      const item = await createTestItem(db, {
        locationId: local.id,
        owner: { collectifId: frog.id },
        createdBy: rita.id,
        name,
      })
      itemPath = `/materiel/${item.id}`
      const codes = await db.exec(sql`select code from item_units where item_id = ${item.id}`)
      piecePath = `/q/${String(codes.rows?.[0]?.code)}`
      // A report waits in Administration › Signalements (US-1.0.8).
      await createReport(db, {
        itemId: item.id,
        target: 'item',
        reason: 'other',
        note: 'Description à revoir.',
        reportedBy: rita.id,
      })
    }
    // One item with a bulk, a labelled piece, a kit and one to repair (US-0.11.2).
    const lyre = await createTestItem(db, {
      locationId: local.id,
      owner: { collectifId: frog.id },
      createdBy: rita.id,
      name: 'Lyre asservie',
      quantity: 6,
    })
    const bulk = { itemId: lyre.id, locationId: local.id, condition: null }
    await labelPiece(db, bulk, 'LYRE-01', 'SN-2231')
    await reportSomePieces(db, bulk, 1, { condition: 'repair', note: null, reportedBy: rita.id })
    const kitId = await createKit(db, {
      owner: { collectifId: frog.id },
      label: 'LOT-A valise rouge',
      locationId: local.id,
    })
    await putPiecesInKit(db, bulk, 2, kitId)
    // Followed, with its kit out today (US-1.4.2).
    await setItemTracking(db, lyre.id, true)
    await createOuting(db, {
      ownerId: frog.id,
      label: 'Bal de printemps',
      first: today(),
      last: addDays(today(), 2),
      kitIds: [kitId],
      items: [{ id: lyre.id, quantity: 1 }],
      by: rita.id,
    })
    lyrePath = `/materiel/${lyre.id}`
    lyreForm = `${lyrePath}?exemplaire=${local.id}..${kitId}&action=sortir`
    // An import in progress, with a column left « à vérifier » (US-0.10.1).
    const importId = await createImport(db, {
      createdBy: rita.id,
      locationId: local.id,
      fileName: 'inventaire.csv',
      header: ['Désignation', 'Qté', 'Famille', 'Bizarre'],
      rows: [
        { n: 2, cells: ['Lyre', '2', 'Projo', 'x'] },
        { n: 3, cells: ['Console', 'deux', 'Machin', ''] },
      ],
      columnMapping: ['name', 'quantity', 'category', null],
    })
    importPath = `/import/${importId}/colonnes`
  })
  after(async () => {
    await db.close()
  })

  for (const size of widths) {
    it(`visitor pages at ${size.width} px`, async (t) => {
      const { server } = await startBrowserApp(db)
      const page = await t.serve(server)
      await page.setViewportSize(size)
      await audit(page, ['/', '/connexion', '/inscription', '/mot-de-passe', '/signaler'])
    })

    it(`member pages at ${size.width} px`, async (t) => {
      const { app, server } = await startBrowserApp(db)
      const page = await t.serve(server)
      await page.setViewportSize(size)
      await signInWithBrowser(page, app, 'rita@example.org')
      await audit(page, [
        '/',
        '/inventaire',
        '/inventaire?vue=grille',
        `/inventaire?du=${today()}&au=${today()}`,
        `/inventaire?vue=grille&du=${today()}&au=${today()}`,
        '/inventaire?du=2020-01-01',
        '/inventaire?q=lyre&combien=2',
        '/inventaire?q=lyre+introuvable',
        '/inventaire?q=lyre&ville=Nantes',
        '/materiel',
        '/materiel?vue=agenda',
        '/lieux',
        '/materiel/nouveau',
        itemPath,
        lyrePath,
        `${lyrePath}?vue=barres&combien=2&du=${today()}&au=${today()}`,
        lyreForm,
        lyreForm.replace('sortir', 'etat'),
        `${itemPath}?modifier=fiche`,
        `${itemPath}?action=ajouter`,
        `${itemPath}?action=tout-deplacer`,
        `${itemPath}/signaler`,
        `${itemPath}/retirer`,
        `${itemPath}/etiquettes`,
        piecePath,
        `${piecePath}?action=deplacer`,
        '/collectifs',
        '/collectifs/collecti-frog',
        '/collectifs/collecti-frog?vue=agenda',
        `/collectifs/collecti-frog?vue=agenda&du=${today()}&au=${today()}`,
        '/collectifs/collecti-frog/lieux',
        '/collectifs/collecti-frog/membres',
        '/collectifs/collecti-frog/partage',
        '/compte/profil',
        '/compte/supprimer',
        '/import',
        importPath,
        importPath.replace('/colonnes', '/valeurs'),
        importPath.replace('/colonnes', '/apercu'),
      ])
    })

    it(`administration at ${size.width} px`, async (t) => {
      const { app, server } = await startBrowserApp(db, { adminEmails: ['boss@example.org'] })
      const page = await t.serve(server)
      await page.setViewportSize(size)
      await signInWithBrowser(page, app, 'boss@example.org')
      await audit(page, [
        '/admin',
        '/admin/signalements',
        '/admin/catalogue',
        '/admin/catalogue/synonymes',
        '/admin/comptes',
        '/admin/collectifs',
        '/admin/equipe',
        '/admin/categories',
        '/admin/categories?vue=grille',
      ])
    })
  }

  it('member pages in the dark theme', async (t) => {
    const { app, server } = await startBrowserApp(db)
    const page = await t.serve(server)
    await page.emulateMedia({ colorScheme: 'dark' })
    await signInWithBrowser(page, app, 'rita@example.org')
    await audit(page, [
      '/',
      '/inventaire',
      itemPath,
      '/collectifs/collecti-frog',
      '/collectifs/collecti-frog?vue=agenda',
      '/compte/profil',
    ])
  })
})
