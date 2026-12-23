// Data access for items and categories: the only module that reads or writes them.
import { type Database, rawSql, sql } from 'remix/data-table'

import { isUuid } from './ids.ts'
import { ownerIdOf } from './locations.ts'
import { syncItemModels } from './models.ts'
import { holdsTerm, readWords, typoScore, wordScore } from './search.ts'
import { sqlArray } from './sql-array.ts'
import { readTerms, type SearchTerm } from './synonyms.ts'
import { type Item, type ItemCondition, items } from './tables.ts'
import {
  addPieces,
  locationHoldsPieces,
  movePieces,
  retirePiecesOf,
  setDistribution,
  setStock,
  stockColumns,
  stockJoin,
  type WantedCell,
} from './units.ts'

/** Owner of an item: a collectif or a person, never both (ADR 0009). */
export type ItemOwner = { collectifId: string } | { userId: string }

/**
 * An item row with its owner split by kind, as `Item` carries it: persons and collectifs share one
 * ID space, so a left join on each kind finds the owner (ADR 0040).
 */
const itemColumns = sql`i.*, oc.id as owner_collectif_id, ou.id as owner_user_id, ${stockColumns}`
const itemOwnerJoins = sql`
  left join collectifs oc on oc.id = i.owner_id
  left join users ou on ou.id = i.owner_id
`
/** The owner and the stock of `items i`, for `itemColumns`. */
const itemJoins = sql`${itemOwnerJoins} ${stockJoin}`
/** The location's owner split by kind, for `canChangeItem` and the location rules. */
const locationOwnerJoins = sql`
  left join collectifs lc on lc.id = l.owner_id
  left join users lu on lu.id = l.owner_id
`

function toItem(row: Record<string, unknown>): Item {
  return {
    ...(row as unknown as Item),
    owner_collectif_id: row.owner_collectif_id == null ? null : String(row.owner_collectif_id),
    owner_user_id: row.owner_user_id == null ? null : String(row.owner_user_id),
    quantity: Number(row.quantity ?? 0),
    location_id: String(row.location_id ?? ''),
    condition: (row.condition ?? null) as Item['condition'],
    serial_number: row.serial_number == null ? null : String(row.serial_number),
    model_id: row.model_id == null ? null : String(row.model_id),
  }
}

/** The fields a person fills in for an item; owner and location are handled apart. */
export interface ItemFields {
  name: string
  categoryId: string
  quantity: number
  brand: string | null
  model: string | null
  serialNumber: string | null
  /** The owner's own reference, unique per owner (US-0.10.3). */
  ref: string | null
  condition: Item['condition']
  replacementValue: number | null
  description: string | null
}

function toColumns(fields: ItemFields) {
  return {
    name: fields.name,
    category_id: fields.categoryId,
    brand: fields.brand,
    model: fields.model,
    ref: fields.ref,
    replacement_value: fields.replacementValue,
    description: fields.description,
  }
}

/** Creates an item in a location for its owner. */
export async function createItem(
  db: Database,
  input: { fields: ItemFields; locationId: string; owner: ItemOwner; createdBy: string },
): Promise<Item> {
  const ownerId = ownerIdOf(input.owner)
  const row = await db.create(
    items,
    { ...toColumns(input.fields), owner_id: ownerId, created_by: input.createdBy },
    { returnRow: true },
  )
  await addPieces(db, [
    {
      itemId: row.id,
      ownerId,
      locationId: input.locationId,
      quantity: input.fields.quantity,
      condition: input.fields.condition,
      serialNumber: input.fields.serialNumber,
    },
  ])
  await syncItemModels(db, [row.id])
  const item = await findItemById(db, row.id)
  if (item === null) throw new Error(`item ${row.id} vanished during its creation`)
  return item
}

/**
 * Whether another item of this owner, archived ones included, already has this reference. Compared
 * as the unique index does (`inv_fold`), so « AMP-01 » and « amp-01 » collide.
 */
export async function refTaken(
  db: Database,
  owner: ItemOwner,
  ref: string,
  exceptItemId: string | null = null,
): Promise<boolean> {
  const result = await db.exec(sql`
    select 1 from items
    where owner_id = ${ownerIdOf(owner)} and ref is not null and inv_fold(ref) = inv_fold(${ref})
      and (${exceptItemId}::uuid is null or id <> ${exceptItemId}::uuid)
    limit 1
  `)
  return (result.rows?.length ?? 0) > 0
}

/** An owner's item as an import needs it, with where it is stored (for `canChangeItem`). */
export interface ImportCandidate {
  item: Item
  locationName: string
  locationCollectifId: string | null
  locationUserId: string | null
}

const candidateColumns = sql`
  ${itemColumns}, l.name as location_name, lc.id as location_collectif_id,
  lu.id as location_user_id
`

function toCandidate(row: Record<string, unknown>): ImportCandidate {
  const { location_name, location_collectif_id, location_user_id, ...item } = row
  return {
    item: toItem(item),
    locationName: String(location_name),
    locationCollectifId: location_collectif_id == null ? null : String(location_collectif_id),
    locationUserId: location_user_id == null ? null : String(location_user_id),
  }
}

function ownerCondition(owner: ItemOwner) {
  return sql`i.owner_id = ${ownerIdOf(owner)}`
}

/**
 * The references of a file, each with the key the database compares it by (`inv_fold`) and the
 * owner's item that holds it, archived or not (US-0.10.3). Compared in SQL only, as the unique
 * index does, so the import never disagrees with the database.
 */
export async function matchRefs(
  db: Database,
  owner: ItemOwner,
  refs: readonly string[],
): Promise<Map<string, { key: string; candidate: ImportCandidate | null }>> {
  const distinct = [...new Set(refs)]
  const matches = new Map<string, { key: string; candidate: ImportCandidate | null }>()
  if (distinct.length === 0) return matches
  const result = await db.exec(sql`
    select r.ref as file_ref, inv_fold(r.ref) as file_key, ${candidateColumns}
    from unnest(${sqlArray(distinct)}::text[]) as r(ref)
    left join items i on ${ownerCondition(owner)} and i.ref is not null
      and inv_fold(i.ref) = inv_fold(r.ref)
    ${itemJoins}
    left join locations l on l.id = st.location_id
    ${locationOwnerJoins}
  `)
  for (const row of result.rows ?? []) {
    const { file_ref, file_key, ...rest } = row
    matches.set(String(file_ref), {
      key: String(file_key),
      candidate: rest.id == null ? null : toCandidate(rest),
    })
  }
  return matches
}

/** The owner's items among these IDs, archived or not (the « Identifiant » column, ADR 0027). */
export async function findOwnerItems(
  db: Database,
  owner: ItemOwner,
  ids: readonly string[],
): Promise<ImportCandidate[]> {
  const valid = [...new Set(ids.map((id) => id.toLowerCase()).filter(isUuid))]
  if (valid.length === 0) return []
  const result = await db.exec(sql`
    select ${candidateColumns} from items i ${itemJoins}
    join locations l on l.id = st.location_id ${locationOwnerJoins}
    where ${ownerCondition(owner)} and i.id = any(${sqlArray(valid)}::uuid[])
  `)
  return (result.rows ?? []).map(toCandidate)
}

/** Names of the active items in these locations, for the « already there » warning. */
export async function listActiveItemNames(
  db: Database,
  locationIds: readonly string[],
): Promise<{ locationId: string; name: string }[]> {
  if (locationIds.length === 0) return []
  const result = await db.exec(sql`
    select distinct u.location_id, i.name from items i
    join item_units u on u.item_id = i.id and u.retired_at is null
    where i.archived_at is null and u.location_id = any(${sqlArray(locationIds)}::uuid[])
  `)
  return (result.rows ?? []).map((row) => ({
    locationId: String(row.location_id),
    name: String(row.name),
  }))
}

/** True when a write failed on the per-owner reference index (a race after `refTaken`). */
export function isRefConflict(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  const constraint = String((error as { constraint?: unknown } | null)?.constraint ?? '')
  const cause = (error as { cause?: unknown } | null)?.cause
  if (code === '23505' && constraint.startsWith('items_ref_')) return true
  return cause !== undefined && cause !== error && isRefConflict(cause)
}

/** One item an import creates, with the ID chosen for it so the log can name it. */
export interface NewItem {
  id: string
  fields: ItemFields
  locationId: string
  owner: ItemOwner
  createdBy: string
}

/** Creates many items at once (an import, US-0.10.1), in chunks, inside the caller's transaction. */
export async function createItems(db: Database, list: readonly NewItem[]): Promise<void> {
  for (let start = 0; start < list.length; start += 500) {
    await db.createMany(
      items,
      list.slice(start, start + 500).map((item) => ({
        id: item.id,
        ...toColumns(item.fields),
        owner_id: ownerIdOf(item.owner),
        created_by: item.createdBy,
      })),
    )
  }
  await addPieces(
    db,
    list.map((item) => ({
      itemId: item.id,
      ownerId: ownerIdOf(item.owner),
      locationId: item.locationId,
      quantity: item.fields.quantity,
      condition: item.fields.condition,
      serialNumber: item.fields.serialNumber,
    })),
  )
  await syncItemModels(
    db,
    list.map((item) => item.id),
  )
}

/** Writes an import's update of one item: its fields, its stock, and its location when it moves. */
export async function updateImportedItem(
  db: Database,
  itemId: string,
  fields: ItemFields,
  locationId: string | null,
  stock: readonly WantedCell[] | null = null,
): Promise<void> {
  const before = await findItemById(db, itemId)
  await db.update(items, itemId, { ...toColumns(fields), updated_at: new Date() })
  await syncItemModels(db, [itemId])
  // Rows per location and condition (US-0.11.7): the pieces are spread as they say.
  if (stock !== null) {
    await setDistribution(db, itemId, stock)
    return
  }
  await setStock(db, itemId, {
    quantity: fields.quantity,
    // A file that repeats the item's usual condition leaves each piece's own.
    condition:
      before !== null && before.condition === fields.condition ? undefined : fields.condition,
    serialNumber: fields.serialNumber,
    locationId,
  })
}

/** Finds an item by ID, archived or not. */
export async function findItemById(db: Database, id: string): Promise<Item | null> {
  if (!isUuid(id)) return null
  const result = await db.exec(
    sql`select ${itemColumns} from items i ${itemJoins} where i.id = ${id}`,
  )
  const row = result.rows?.[0]
  return row === undefined ? null : toItem(row)
}

/** An item with the names needed to display it. */
export interface ItemSummary {
  id: string
  name: string
  quantity: number
  categoryName: string
  locationId: string
  locationName: string
  city: string
  ownerName: string
  /** Set when a person owns the item. */
  ownerUserId: string | null
  /** Set when a collectif owns the item. */
  ownerCollectifId: string | null
  archivedAt: Date | null
  /** Whether its owner shows when it is free (US-1.4.1). */
  showsAvailability: boolean
}

function toSummary(row: Record<string, unknown>): ItemSummary {
  // A shared item's place stays with its owner's people (US-1.3.4): the city only.
  const placeShown = row.full_access !== false
  return {
    id: String(row.id),
    name: String(row.name),
    quantity: Number(row.quantity),
    categoryName: String(row.category_name),
    locationId: placeShown ? String(row.location_id) : '',
    locationName: placeShown ? String(row.location_name) : '',
    city: String(row.city),
    ownerName: String(row.owner_name ?? ''),
    ownerUserId: row.owner_user_id == null ? null : String(row.owner_user_id),
    ownerCollectifId: row.owner_collectif_id == null ? null : String(row.owner_collectif_id),
    archivedAt: row.archived_at == null ? null : new Date(String(row.archived_at)),
    showsAvailability: row.shows_availability === true,
  }
}

const summaryColumns = sql`
  i.id, i.name, coalesce(st.quantity, 0) as quantity, st.location_id, i.archived_at,
  i.shows_availability, ou.id as owner_user_id,
  oc.id as owner_collectif_id,
  cat.name as category_name, l.name as location_name, l.city,
  coalesce(oc.name, ou.name) as owner_name
`
const summaryJoins = sql`
  join categories cat on cat.id = i.category_id
  ${stockJoin}
  join locations l on l.id = st.location_id
  ${itemOwnerJoins}
`

/** What a list of items can be sorted by (`?tri=`, US-0.7.13); « pertinence » needs words. */
export const itemSortColumns = [
  'nom',
  'categorie',
  'quantite',
  'ville',
  'proprietaire',
  'pertinence',
] as const

/** One column, ascending or descending; ties are broken by name. */
export interface ItemSort {
  column: (typeof itemSortColumns)[number]
  descending: boolean
}

/** The ORDER BY of a sort, from a fixed list of expressions: never text from the URL. */
function orderBy(sort: ItemSort = { column: 'nom', descending: false }, ranked = false) {
  const expression = {
    nom: sql`inv_fold(i.name)`,
    categorie: sql`cat.position`,
    quantite: sql`st.quantity`,
    ville: sql`inv_fold(l.city)`,
    proprietaire: sql`inv_fold(coalesce(oc.name, ou.name))`,
    // Only `listInventory` ranks; the other lists fall back to the name.
    pertinence: ranked ? sql`h.score desc` : sql`inv_fold(i.name)`,
  }[sort.column]
  const first = ranked ? sql`h.near,` : sql``
  return sort.descending
    ? sql`order by ${first} ${expression} desc, inv_fold(i.name), i.id`
    : sql`order by ${first} ${expression}, inv_fold(i.name), i.id`
}

/** Whose point of view a listing takes; built by `itemScopeOf` in app/permissions.ts. */
export type ItemScope =
  { everything: true } | { everything: false; userId: string; collectifIds: readonly string[] }

/**
 * The SQL side of `canSeeItem` (ADR 0021), over `items i`. Keep both in step:
 * app/data/items.visibility.test.ts compares them. « Stored in a location I keep » reads the
 * item's pieces (an archived item's retired ones too, as its page does).
 */
function visibleIn(scope: ItemScope) {
  if (scope.everything) return sql`true`
  const ids = [...scope.collectifIds]
  return sql`(
    i.owner_id = ${scope.userId}
    or i.owner_id = any(${sqlArray(ids)}::uuid[])
    or (exists (
      select 1 from collectif_members vr
      where vr.user_id = i.owner_id and vr.status = 'active'
        and vr.collectif_id = any(${sqlArray(ids)}::uuid[])
    ) and ${effectiveVisibility} <> 'private')
    or exists (
      select 1 from item_units vu join locations vl on vl.id = vu.location_id
      where vu.item_id = i.id and (vu.retired_at is null or i.archived_at is not null)
        and (vl.owner_id = ${scope.userId} or vl.owner_id = any(${sqlArray(ids)}::uuid[]))
    )
  )`
}

/** An item's visibility: its own, or else its owner's default (US-1.3.1, US-1.3.3). */
const effectiveVisibility = sql`coalesce(i.visibility, (
  select va.default_visibility from actors va where va.id = i.owner_id
))`

/**
 * Items shared with the scope beyond `visibleIn` (US-1.3, ADR 0043): open to the whole platform,
 * or an inventory shared with the person or one of their collectifs, unless the item itself is
 * kept to its owner's people. Only the search lists these, as a card without its place.
 */
function sharedIn(scope: ItemScope) {
  if (scope.everything) return sql`false`
  const actors = [scope.userId, ...scope.collectifIds]
  return sql`(
    ${effectiveVisibility} = 'public'
    or (i.visibility is null and exists (
      select 1 from shares vs
      where vs.owner_id = i.owner_id and vs.item_id is null
        and vs.grantee_id = any(${sqlArray(actors)}::uuid[])
        and (vs.expires_at is null or vs.expires_at > now())
    ))
  )`
}

/** Splits the comma-joined IDs of a `string_agg`. */
function idList(value: unknown): string[] {
  return typeof value === 'string' && value !== '' ? value.split(',') : []
}

/**
 * Active items of others with pieces at a person's own locations, by name (US-0.7.3, US-1.6.3);
 * `quantity` counts those pieces only.
 */
export async function listItemsKeptBy(db: Database, userId: string): Promise<ItemSummary[]> {
  const result = await db.exec(sql`
    select ${summaryColumns}, here.n as kept from items i ${summaryJoins}
    join lateral (
      select count(*)::int as n from item_units ku join locations kl on kl.id = ku.location_id
      where ku.item_id = i.id and ku.retired_at is null and kl.owner_id = ${userId}
    ) here on here.n > 0
    where i.archived_at is null and i.owner_id <> ${userId}
    order by inv_fold(i.name), i.id
  `)
  return (result.rows ?? []).map((row) => ({ ...toSummary(row), quantity: Number(row.kept) }))
}

/** Everything the item page shows, with the location's owner for permission checks. */
export interface ItemDetails extends Item {
  categoryName: string
  locationName: string
  city: string
  locationCollectifId: string | null
  locationUserId: string | null
  ownerName: string
  ownerSlug: string | null
  /** Set when a person owns the item, to link to their page. */
  ownerUserId: string | null
  /**
   * The collectif's contact phone, or the owner's phone while their account is active, each only
   * when shared (US-1.0.3).
   */
  contactPhone: string | null
  /** Collectifs the owning person belongs to, for `canSeeItem` and `canSeePerson`. */
  ownerCollectifIds: string[]
  /** Who sees it: its own visibility, or its owner's default (US-1.3). */
  effectiveVisibility: 'private' | 'collectifs' | 'public'
  /** Collectifs and people its owner's inventory is shared with, unless the item opts out. */
  sharedWith: string[]
}

/** Loads an item with its category, location and owner names. */
export async function findItemDetails(db: Database, id: string): Promise<ItemDetails | null> {
  const item = await findItemById(db, id)
  if (item === null) return null
  const result = await db.exec(sql`
    select cat.name as category_name, l.name as location_name, l.city,
           lc.id as location_collectif_id, lu.id as location_user_id,
           coalesce(oc.name, ou.name) as owner_name, oc.slug as owner_slug,
           case when oc.id is not null and oc.contact_phone_shared_at is not null
                  then oc.contact_phone
                when ou.status = 'active' and ou.phone_shared_at is not null then ou.phone
           end as contact_phone,
           (select string_agg(r.collectif_id::text, ',') from collectif_members r
            join collectifs rc on rc.id = r.collectif_id
            where r.user_id = i.owner_id and r.status = 'active' and rc.status = 'active'
           ) as owner_collectif_ids,
           ${effectiveVisibility} as effective_visibility,
           (select string_agg(vs.grantee_id::text, ',') from shares vs
            where i.visibility is null and vs.owner_id = i.owner_id and vs.item_id is null
              and (vs.expires_at is null or vs.expires_at > now())
           ) as shared_with
    from items i ${summaryJoins} ${locationOwnerJoins}
    where i.id = ${id}
  `)
  const row = result.rows?.[0] ?? {}
  return {
    ...item,
    categoryName: String(row.category_name ?? ''),
    locationName: String(row.location_name ?? ''),
    city: String(row.city ?? ''),
    locationCollectifId:
      row.location_collectif_id == null ? null : String(row.location_collectif_id),
    locationUserId: row.location_user_id == null ? null : String(row.location_user_id),
    ownerName: String(row.owner_name ?? ''),
    ownerSlug: row.owner_slug == null ? null : String(row.owner_slug),
    contactPhone: row.contact_phone == null ? null : String(row.contact_phone),
    ownerUserId: item.owner_user_id,
    ownerCollectifIds: idList(row.owner_collectif_ids),
    effectiveVisibility: (row.effective_visibility ??
      'collectifs') as ItemDetails['effectiveVisibility'],
    sharedWith: idList(row.shared_with),
  }
}

/** True when items, archived ones included, are stored in the location: it cannot be deleted. */
export async function locationHoldsItems(db: Database, locationId: string): Promise<boolean> {
  return locationHoldsPieces(db, locationId)
}

/** The stock fields of the item form, as `Item` names them (for the log). */
const stockKeys = ['quantity', 'serial_number', 'condition'] as const

/** Updates the item's fields and stock; returns the names of the fields that changed (for the log). */
export async function updateItemFields(
  db: Database,
  item: Item,
  fields: ItemFields,
): Promise<string[]> {
  const next = toColumns(fields)
  const changed: string[] = (Object.keys(next) as (keyof typeof next)[]).filter((key) => {
    const before = item[key]
    const after = next[key]
    if (key === 'replacement_value') {
      return (before === null ? null : Number(before)) !== after
    }
    return before !== after
  })
  const stock = {
    quantity: fields.quantity,
    serial_number: fields.serialNumber,
    condition: fields.condition,
  }
  const stockChanged = stockKeys.filter((key) => item[key] !== stock[key])
  if (changed.length > 0) await db.update(items, item.id, { ...next, updated_at: new Date() })
  if (changed.includes('brand') || changed.includes('model')) await syncItemModels(db, [item.id])
  if (stockChanged.length > 0) {
    await setStock(db, item.id, {
      quantity: fields.quantity,
      // Unchanged in the form: each piece keeps its own condition.
      condition: stockChanged.includes('condition') ? fields.condition : undefined,
      serialNumber: fields.serialNumber,
      locationId: null,
    })
    if (changed.length === 0) await db.update(items, item.id, { updated_at: new Date() })
  }
  // In the form's order, as the history shows them.
  const order = [
    'name',
    'category_id',
    'quantity',
    'brand',
    'model',
    'serial_number',
    'ref',
    'condition',
    'replacement_value',
    'description',
  ]
  return [...changed, ...stockChanged].sort((a, b) => order.indexOf(a) - order.indexOf(b))
}

/** Stores the item in another location: its pieces move, except those in a kit. */
export async function moveItem(db: Database, itemId: string, locationId: string): Promise<void> {
  await movePieces(db, itemId, locationId)
  await db.update(items, itemId, { updated_at: new Date() })
}

/** Takes an item out of the inventory, keeping its row and history (no hard delete in V0.x). */
export async function archiveItem(
  db: Database,
  itemId: string,
  reason: NonNullable<Item['archive_reason']>,
): Promise<void> {
  await db.update(items, itemId, {
    archived_at: new Date(),
    archive_reason: reason,
    updated_at: new Date(),
  })
  await retirePiecesOf(db, itemId, reason)
}

/**
 * Deletes an item for good (US-0.8.9), with its pending deletion request. The audit log keeps its
 * entries, which hold IDs only (ADR 0010).
 */
export async function deleteItem(db: Database, itemId: string): Promise<void> {
  await db.exec(sql`delete from items where id = ${itemId}`)
}

/** How many items each choice of a filter would show, the other filters kept (US-1.5.5). */
export interface InventoryCounts {
  byCategory: Map<string, number>
  byCity: Map<string, number>
  byCondition: Map<string, number>
}

/** One page of the active inventory, and how many items match in total. */
export interface InventoryPage {
  items: ItemSummary[]
  total: number
  /** How many of `items`, the last ones, only resemble what was searched (US-1.5.3). */
  near: number
  counts: InventoryCounts
}

/** Search and filters of the inventory (US-0.6.2); empty values mean "any". */
export interface InventoryFilters {
  query?: string
  categoryId?: string
  collectifId?: string
  city?: string
  condition?: ItemCondition
  /** At least this many pieces (US-1.5.5). */
  quantity?: number
  /** Items known not to have enough free pieces over the dates searched. */
  withoutIds?: readonly string[]
}

/** What each part of an item is worth when a word is found there (US-1.5.2). */
const weights = { name: 10, model: 7, about: 4, rest: 2 }

/**
 * `hits` (id, score, near, full_access, and the choices of the filters that show counts): the active
 * items the scope may see or gets the card of, that match every word and the filters without counts.
 * Whoever gets a card is searched on what it shows: never the reference, the description, the labels,
 * serial numbers, lots nor places (US-1.3.4). A typo is accepted only for a word that no item holds
 * and no synonym knows; what matches through a typo or a synonym is `near`. `loose` keeps instead
 * the items that hold the most terms, all `near` (US-1.5.4).
 */
function inventoryHits(
  scope: ItemScope,
  filters: InventoryFilters,
  terms: readonly SearchTerm[],
  loose: boolean,
) {
  const where = sql`i.archived_at is null and (vis.full_access or ${sharedIn(scope)})`
  let kept = sql`true`
  if (filters.collectifId) kept = sql`${kept} and i.owner_id = ${filters.collectifId}::uuid`
  if (filters.quantity) kept = sql`${kept} and st.quantity >= ${filters.quantity}`
  if (filters.withoutIds?.length) {
    kept = sql`${kept} and i.id <> all(${sqlArray(filters.withoutIds)}::uuid[])`
  }
  const choices = sql`i.category_id, l.city, st.condition`
  const from = sql`
    from items i ${summaryJoins}
    cross join lateral (select ${visibleIn(scope)} as full_access) vis
  `
  if (terms.length === 0) {
    return sql`hits as (
      select i.id, 0::numeric as score, false as near, vis.full_access, ${choices}
      ${from} where ${where} and ${kept}
    )`
  }
  const texts = [
    { text: sql`t.name`, weight: weights.name },
    { text: sql`t.model`, weight: weights.model },
    { text: sql`t.about`, weight: weights.about },
    { text: sql`t.rest`, weight: weights.rest },
  ]
  let columns = sql``
  let maxima = sql``
  let every = sql`true`
  let score = sql`0`
  let near = sql`false`
  let count = sql`0`
  let n = 0
  terms.forEach((term, index) => {
    const synonym = rawSql(`synonym_${index}`)
    let held = sql`true`
    let exact = sql`true`
    for (const word of term.words) {
      const [found, typo, any] = columnNames(++n)
      columns = sql`${columns}, ${wordScore(texts, word)} as ${found},
        ${term.others.length > 0 ? sql`0::numeric` : typoScore(sql`(t.name || ' ' || t.model)`, word)}
          as ${typo}`
      maxima = sql`${maxima}, max(${found}) over () as ${any}`
      held = sql`${held} and (${found} > 0 or (${any} = 0 and ${typo} > 0))`
      exact = sql`${exact} and ${found} > 0`
      score = sql`${score} + ${found} + ${typo}`
    }
    columns = sql`${columns},
      ${holdsTerm(sql`(t.name || ' | ' || t.model)`, term.others)} as ${synonym}`
    every = sql`${every} and (${synonym} or (${held}))`
    near = sql`${near} or not (${exact})`
    count = sql`${count} + (${synonym} or (${held}))::int`
  })
  // Materialised: each text is folded once, not once per comparison.
  return sql`texts as materialized (
    select i.id, vis.full_access, ${choices}, (${kept}) as kept,
      search_fold(i.name) as name,
      search_fold(concat_ws('|', i.brand, m.product_line, i.model,
        case when vis.full_access then i.ref end, pieces.marks)) as model,
      search_fold(concat_ws('|', cat.name, l.city, coalesce(oc.name, ou.name), pieces.lots)) as about,
      search_fold(concat_ws('|',
        case when vis.full_access then i.description end, pieces.places)) as rest
    ${from}
    left join models m on m.id = i.model_id
    left join lateral (
      select string_agg(concat_ws('|', u.label, u.serial_number), '|') as marks,
        string_agg(distinct k.label, '|') as lots, string_agg(distinct pl.name, '|') as places
      from item_units u join locations pl on pl.id = u.location_id
        left join kits k on k.id = u.kit_id
      where vis.full_access and u.item_id = i.id and u.retired_at is null
    ) pieces on true
    where ${where}
  ), scored as materialized (
    select t.id, t.full_access, t.category_id, t.city, t.condition, t.kept ${columns} from texts t
  ), known as materialized (select scored.* ${maxima} from scored
  ), counted as (
    select known.*, ${count} as held from known
    where kept and ${loose ? chosenOf(filters) : sql`true`}
  ), hits as (
    select id, ${score} as score, ${loose ? sql`true` : near} as near, full_access,
      category_id, city, condition
    from counted
    where ${loose ? sql`held > 0 and held = (select max(held) from counted)` : every}
  )`
}

/** The filters whose menus show counts, each over the columns of `hits`. */
function choicesOf(filters: InventoryFilters) {
  return {
    category: filters.categoryId ? sql`category_id = ${filters.categoryId}` : sql`true`,
    city: filters.city ? sql`inv_fold(city) = inv_fold(${filters.city})` : sql`true`,
    condition: filters.condition ? sql`condition = ${filters.condition}` : sql`true`,
  }
}

function chosenOf(filters: InventoryFilters) {
  const { category, city, condition } = choicesOf(filters)
  return sql`(${category} and ${city} and ${condition})`
}

/** The columns of the nth word: found, close to a typo, best of all items. */
function columnNames(n: number) {
  return [rawSql(`found_${n}`), rawSql(`typo_${n}`), rawSql(`any_${n}`)] as const
}

/**
 * Active items the scope may see, one page at a time (US-0.6.2, US-0.7.11, US-1.5.1). `loose`: those
 * that hold the most words, for when none holds them all.
 */
export async function listInventory(
  db: Database,
  options: {
    scope: ItemScope
    page: number
    pageSize: number
    filters?: InventoryFilters
    sort?: ItemSort
    loose?: boolean
  },
): Promise<InventoryPage> {
  const { scope, pageSize, filters = {}, loose = false } = options
  const words = filters.query ? await readWords(db, filters.query) : []
  // Something typed without a letter nor a digit names nothing.
  if (filters.query && words.length === 0) {
    const none = () => new Map<string, number>()
    const counts = { byCategory: none(), byCity: none(), byCondition: none() }
    return { items: [], total: 0, near: 0, counts }
  }
  const hits = inventoryHits(scope, filters, await readTerms(db, words), loose)
  const { category, city, condition } = choicesOf(filters)
  const offset = (Math.max(1, options.page) - 1) * pageSize
  // The numbers come on a row of their own, so that a page past the end still knows them.
  const result = await db.exec(sql`
    with ${hits},
    chosen as (select * from hits where ${chosenOf(filters)}),
    page as (
      select ${summaryColumns}, h.full_access, h.near,
        row_number() over (${orderBy(options.sort, true)}) as rank
      from chosen h join items i on i.id = h.id ${summaryJoins}
      ${orderBy(options.sort, true)}
      limit ${pageSize} offset ${offset}
    )
    select n.*, page.* from (
      select (select count(*)::int from chosen) as total,
        (select json_object_agg(k, n) from (
          select category_id as k, count(*)::int as n from hits where ${city} and ${condition} group by 1
        ) c) as by_category,
        (select json_object_agg(k, n) from (
          select mode() within group (order by city) as k, count(*)::int as n from hits
          where ${category} and ${condition} group by inv_fold(city) order by inv_fold(city)
        ) c) as by_city,
        (select json_object_agg(k, n) from (
          select condition as k, count(*)::int as n from hits
          where condition is not null and ${category} and ${city} group by 1
        ) c) as by_condition
    ) n
    left join page on true order by page.rank
  `)
  const rows = result.rows ?? []
  const found = rows.filter((row) => row.id != null)
  const toMap = (value: unknown) => new Map(Object.entries((value ?? {}) as Record<string, number>))
  return {
    items: found.map(toSummary),
    total: Number(rows[0]?.total ?? 0),
    near: found.filter((row) => row.near === true).length,
    counts: {
      byCategory: toMap(rows[0]?.by_category),
      byCity: toMap(rows[0]?.by_city),
      byCondition: toMap(rows[0]?.by_condition),
    },
  }
}

/** E-mails that receive a contact message about an item: its owner, or the collectif's responsibles. */
export async function listOwnerContactEmails(db: Database, item: Item): Promise<string[]> {
  const result = item.owner_collectif_id
    ? await db.exec(sql`
        select u.email from collectif_members r join users u on u.id = r.user_id
        where r.collectif_id = ${item.owner_collectif_id} and r.role = 'responsible'
          and r.status = 'active'
          and u.status = 'active'
      `)
    : await db.exec(sql`
        select email from users where id = ${item.owner_user_id} and status = 'active'
      `)
  return (result.rows ?? []).map((row) => String(row.email))
}

/**
 * The owner's active items the scope may see, one entry per group of their pieces by location and
 * condition (US-0.11.7): « 7 at Local in good condition, 2 at Cave… », labels listed. By name.
 */
export async function listItemsForExport(
  db: Database,
  owner: ItemOwner,
  scope: ItemScope,
): Promise<
  {
    item: Item
    categoryName: string
    locationName: string
    quantity: number
    condition: ItemCondition | null
    labels: string[]
  }[]
> {
  const result = await db.exec(sql`
    select ${itemColumns}, cat.name as category_name, g.location_name, g.group_count,
           g.group_condition, g.group_labels
    from items i
    join categories cat on cat.id = i.category_id
    ${itemJoins}
    join lateral (
      select l.name as location_name, u.condition as group_condition,
             count(*)::int as group_count,
             coalesce(array_agg(u.label order by u.label) filter (where u.label is not null),
                      '{}') as group_labels
      from item_units u join locations l on l.id = u.location_id
      where u.item_id = i.id and u.retired_at is null
      group by l.name, u.location_id, u.condition
    ) g on true
    where i.archived_at is null and ${ownerCondition(owner)} and ${visibleIn(scope)}
    order by inv_fold(i.name), i.id, g.group_count desc, g.location_name, g.group_condition nulls last
  `)
  return (result.rows ?? []).map((row) => {
    const { category_name, location_name, group_count, group_condition, group_labels, ...item } =
      row
    return {
      item: toItem(item),
      categoryName: String(category_name),
      locationName: String(location_name),
      quantity: Number(group_count),
      condition: (group_condition ?? null) as ItemCondition | null,
      labels: (group_labels as string[] | null) ?? [],
    }
  })
}

/** Active items owned by a collectif or a person that the scope may see, by name (US-0.6.4). */
export async function listItemsOwnedBy(
  db: Database,
  owner: ItemOwner,
  scope: ItemScope,
  sort?: ItemSort,
): Promise<ItemSummary[]> {
  const result = await db.exec(sql`
    select ${summaryColumns} from items i ${summaryJoins}
    where i.archived_at is null and ${ownerCondition(owner)} and ${visibleIn(scope)}
    ${orderBy(sort)}
  `)
  return (result.rows ?? []).map(toSummary)
}

/** True when the scope may see an active item stored in the location (its page names it). */
export async function locationShowsItemTo(
  db: Database,
  locationId: string,
  scope: ItemScope,
): Promise<boolean> {
  const result = await db.exec(sql`
    select 1 from items i
    where i.archived_at is null and ${visibleIn(scope)}
      and exists (
        select 1 from item_units u
        where u.item_id = i.id and u.retired_at is null and u.location_id = ${locationId}
      )
    limit 1
  `)
  return (result.rows?.length ?? 0) > 0
}

/** The most recently added active items the scope may see, newest first (US-0.7.2). */
export async function listRecentItems(
  db: Database,
  scope: ItemScope,
  limit: number,
): Promise<ItemSummary[]> {
  const result = await db.exec(sql`
    select ${summaryColumns} from items i ${summaryJoins}
    where i.archived_at is null and ${visibleIn(scope)}
    order by i.created_at desc, i.id
    limit ${limit}
  `)
  return (result.rows ?? []).map(toSummary)
}

/** How many active items each of these collectifs owns; a collectif with none is absent. */
export async function countItemsOwnedBy(
  db: Database,
  collectifIds: readonly string[],
): Promise<Map<string, number>> {
  const ids = [...collectifIds]
  const result = await db.exec(sql`
    select owner_id, count(*)::int as n from items
    where archived_at is null and owner_id = any(${sqlArray(ids)}::uuid[])
    group by owner_id
  `)
  return new Map((result.rows ?? []).map((row) => [String(row.owner_id), Number(row.n)]))
}

/** Active items stored in a collectif's locations but owned by someone else: its deposits. */
export async function listItemsDepositedAt(
  db: Database,
  collectifId: string,
  scope: ItemScope,
): Promise<ItemSummary[]> {
  const result = await db.exec(sql`
    select ${summaryColumns} from items i ${summaryJoins}
    where i.archived_at is null and l.owner_id = ${collectifId}
      and i.owner_id <> ${collectifId}::uuid and ${visibleIn(scope)}
    order by inv_fold(i.name), i.id
  `)
  return (result.rows ?? []).map(toSummary)
}

/** How many items, archived ones included, use each category; an unused one is absent. */
export async function countItemsByCategory(db: Database): Promise<Map<string, number>> {
  const result = await db.exec(sql`
    select category_id, count(*)::int as n from items group by category_id
  `)
  return new Map((result.rows ?? []).map((row) => [String(row.category_id), Number(row.n)]))
}

/** Moves every item, archived ones included, from one category to another; returns their IDs. */
export async function recategorizeItems(
  db: Database,
  fromId: string,
  toId: string,
): Promise<string[]> {
  const result = await db.exec(sql`
    update items set category_id = ${toId}, updated_at = now()
    where category_id = ${fromId}
    returning id
  `)
  return (result.rows ?? []).map((row) => String(row.id))
}
