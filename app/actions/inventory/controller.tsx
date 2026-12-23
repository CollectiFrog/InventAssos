import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'
import { listShortItems } from '../../data/availability.ts'
import { listCategories } from '../../data/categories.ts'
import { listCollectifs, searchCollectifNames } from '../../data/collectifs.ts'
import { isUuid } from '../../data/ids.ts'
import { findItemDetails, type InventoryFilters, listInventory } from '../../data/items.ts'
import { searchKits } from '../../data/kits.ts'
import { photoKeysOf } from '../../data/photos.ts'
import { findPieceByCode } from '../../data/piece-codes.ts'
import { itemConditions } from '../../data/tables.ts'
import { formatDays, today } from '../../days.ts'
import {
  canSeeItem,
  isActiveStaff,
  isValidatedUser,
  itemScopeOf,
  kitOwnersOf,
} from '../../permissions.ts'
import { signedThumbnails } from '../../photos/store.ts'
import { normalizePieceCode } from '../../qr/qr.ts'
import { routes } from '../../routes.ts'
import { type ActiveFilter, parseItemSort, parseItemView, sortParam } from '../../ui/item-table.tsx'
import { conditionLabels } from '../../ui/labels.ts'
import { loadStayResults, readStay } from '../availability/stay.ts'
import { forbidden, requireUser } from '../guards.tsx'
import { viewerOf } from '../viewer.ts'
import { InventoryPage } from './inventory-page.tsx'

// Far beyond any real inventory; keeps the SQL offset a small number (review F7).
const maxPage = 10_000

/** Items offered when none holds every word: a few leads, not a list to go through. */
const nearestShown = 12

/** Items per page of the inventory. */
export const pageSize = 24

/** Search the equipment of my collectifs (US-0.6.1, US-0.7.11), index template (US-0.7.13). */
export default createController(routes.inventory, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!isValidatedUser(actor)) return forbidden(context)

      const requested = Number.parseInt(context.url.searchParams.get('page') ?? '1', 10)
      const page = Number.isFinite(requested) && requested > 0 ? Math.min(requested, maxPage) : 1
      const params = context.url.searchParams
      // Without the control characters, which PostgreSQL refuses.
      const read = (name: string) =>
        params
          .get(name)
          ?.replace(/\p{Cc}+/gu, ' ')
          .trim()
          .slice(0, 100) || undefined
      const filters: InventoryFilters = {
        query: read('q'),
        categoryId: read('categorie'),
        collectifId: isUuid(read('collectif') ?? '') ? read('collectif') : undefined,
        city: read('ville'),
        condition: itemConditions.find((condition) => condition === read('etat')),
        quantity: /^[1-9]\d{0,3}$/.test(read('combien') ?? '')
          ? Number(read('combien'))
          : undefined,
      }
      // A code typed from a label opens its piece, if the person may see the item.
      const code = normalizePieceCode(filters.query ?? '')
      const piece = code === null ? null : await findPieceByCode(context.db, code)
      const pieceItem = piece === null ? null : await findItemDetails(context.db, piece.itemId)
      if (piece && pieceItem && !pieceItem.archived_at && canSeeItem(actor, pieceItem)) {
        return redirect(routes.pieces.show.href({ code: piece.code }))
      }
      // Dates are optional (US-1.4.6): they hide nothing, they say what is free then.
      const now = today()
      const typed = { first: read('du') ?? '', last: read('au') ?? '' }
      const dates = readStay(typed.first, typed.last, now)
      const stay = typeof dates === 'string' ? null : dates
      // The best answers first when words are typed, unless a column was chosen (US-1.5.2).
      const byDefault = filters.query ? 'pertinence' : 'nom'
      const sort = parseItemSort(params.get('tri'), byDefault)
      const view = parseItemView(params.get('vue'))
      const { db } = context
      const scope = itemScopeOf(actor)
      if (filters.quantity && stay) {
        filters.withoutIds = await listShortItems(db, filters.quantity, stay.first, stay.last)
      }
      const list = (changes: Partial<Parameters<typeof listInventory>[1]>) =>
        listInventory(db, { scope, page, pageSize, filters, sort, ...changes })
      let { items, total, near, counts } = await list({})
      const pageCount = Math.max(1, Math.ceil(total / pageSize))
      // A page past the end shows the last one, as its number says.
      if (total > 0 && page > pageCount) ({ items, near } = await list({ page: pageCount }))
      // Nothing holds every word: what holds the most of them, and what the filters hide (US-1.5.4).
      const { query } = filters
      const nothing = total === 0
      const { query: _, ...narrowed } = filters
      const hidden =
        nothing && Object.values(narrowed).some(Boolean)
          ? (await list({ page: 1, pageSize: 1, filters: { query } })).total
          : 0
      if (nothing && query) {
        const loose = await list({ page: 1, pageSize: nearestShown, loose: true })
        items = loose.items
        near = loose.near
      }
      const also =
        query && page === 1
          ? {
              kits: await searchKits(db, query, kitOwnersOf(actor), 5),
              collectifs: await searchCollectifNames(db, query, 5),
            }
          : { kits: [], collectifs: [] }
      // The listing already kept only items the actor may see; their photos come with them.
      const thumbnails =
        view === 'grille' && context.photos
          ? signedThumbnails(
              context.photos.urlSecret,
              await photoKeysOf(
                db,
                items.map((item) => item.id),
              ),
            )
          : undefined

      // Same URL with some parameters changed; any change but the page goes back to page 1.
      const hrefWith = (changes: Record<string, string>) => {
        const query = new URLSearchParams(params)
        if (!('page' in changes)) query.delete('page')
        for (const [name, value] of Object.entries(changes)) {
          if (value) query.set(name, value)
          else query.delete(name)
        }
        const search = query.toString()
        return search ? `${routes.inventory.index.href()}?${search}` : routes.inventory.index.href()
      }

      // Only the choices that would show something, and the one already made.
      const offered = (value: string, label: string, count = 0, chosen?: string) =>
        count > 0 || value === chosen ? [{ value, label: `${label} (${count})` }] : []
      const categories = (await listCategories(db)).flatMap((c) =>
        offered(c.id, c.name, counts.byCategory.get(c.id), filters.categoryId),
      )
      const conditions = itemConditions.flatMap((condition) =>
        offered(
          condition,
          conditionLabels[condition],
          counts.byCondition.get(condition),
          filters.condition,
        ),
      )
      // The collectif filter offers my collectifs only; admins and moderators see them all (ADR 0021).
      const collectifs = (
        isActiveStaff(actor) ? await listCollectifs(db, 'active') : actor.collectifs
      ).map((c) => ({ value: c.id, label: c.name }))
      const same = (city: string) =>
        city.localeCompare(filters.city ?? '', 'fr', { sensitivity: 'base' }) === 0
      const cities = [...counts.byCity].map(([city, count]) => ({
        // Typed « saint-malo » in the address, it is still the city of the list.
        value: filters.city && same(city) ? filters.city : city,
        label: `${city} (${count})`,
      }))
      if (filters.city && !cities.some(({ value }) => value === filters.city)) {
        cities.push({ value: filters.city, label: `${filters.city} (0)` })
      }
      const nameOf = (options: { value: string; label: string }[], value?: string) =>
        options.find((option) => option.value === value)?.label.replace(/ \(\d+\)$/, '') ?? value
      const activeFilters: ActiveFilter[] = [
        filters.query && { label: `« ${filters.query} »`, removeHref: hrefWith({ q: '' }) },
        filters.categoryId && {
          label: `Catégorie : ${nameOf(categories, filters.categoryId)}`,
          removeHref: hrefWith({ categorie: '' }),
        },
        filters.collectifId && {
          label: `Collectif : ${nameOf(collectifs, filters.collectifId)}`,
          removeHref: hrefWith({ collectif: '' }),
        },
        filters.city && { label: `Ville : ${filters.city}`, removeHref: hrefWith({ ville: '' }) },
        filters.condition && {
          label: `État : ${conditionLabels[filters.condition]}`,
          removeHref: hrefWith({ etat: '' }),
        },
        filters.quantity && {
          label: `Au moins ${filters.quantity}`,
          removeHref: hrefWith({ combien: '' }),
        },
        stay && {
          label: `Dates : ${formatDays(stay.first, stay.last)}`,
          removeHref: hrefWith({ du: '', au: '' }),
        },
      ].filter((filter): filter is ActiveFilter => Boolean(filter))

      return context.render(
        <InventoryPage
          viewer={viewerOf(context)}
          items={items}
          total={total}
          near={near}
          hidden={hidden}
          also={also}
          page={Math.min(page, pageCount)}
          pageCount={pageCount}
          filters={filters}
          dates={{
            ...typed,
            earliest: now,
            stay,
            error: typeof dates === 'string' ? dates : undefined,
          }}
          free={
            stay && items.length > 0
              ? await loadStayResults(db, items, stay, now, filters.quantity)
              : undefined
          }
          params={params}
          sort={sort}
          sortValue={sortParam(sort, byDefault)}
          view={view}
          thumbnails={thumbnails}
          activeFilters={activeFilters}
          hrefWith={hrefWith}
          categories={categories}
          collectifs={collectifs}
          conditions={conditions}
          cities={cities}
        />,
      )
    },
  },
})
