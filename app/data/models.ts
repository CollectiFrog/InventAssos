// The shared catalogue of models (US-1.2.1 to US-1.2.4): the only module that reads or writes
// `models`. A model is a brand + model pair, the same for every collectif; items point to it and
// keep their own texts. Anyone feeds it by typing a pair on an item; moderators validate, correct
// and merge.
import { type Database, sql } from 'remix/data-table'
import { sqlArray } from './sql-array.ts'

export type ModelStatus = 'proposed' | 'validated' | 'merged'

/** The model's data sheet, shared (US-1.2.2). Every field optional. */
export interface ModelSpecs {
  powerW: number | null
  weightKg: number | null
  dimensions: string | null
  note: string | null
}

export interface CatalogueModel {
  id: string
  categoryId: string
  categoryName: string
  brand: string | null
  productLine: string | null
  model: string
  replacementValue: number | null
  specs: ModelSpecs
  status: ModelStatus
  mergedInto: string | null
  /** Items linked to it, all collectifs together: a count, no item. */
  itemCount: number
}

function specsOf(value: unknown): ModelSpecs {
  const raw = (typeof value === 'string' ? JSON.parse(value) : (value ?? {})) as Record<
    string,
    unknown
  >
  const number = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const text = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v : null)
  return {
    powerW: number(raw.powerW),
    weightKg: number(raw.weightKg),
    dimensions: text(raw.dimensions),
    note: text(raw.note),
  }
}

function toModel(row: Record<string, unknown>): CatalogueModel {
  return {
    id: String(row.id),
    categoryId: String(row.category_id),
    categoryName: String(row.category_name ?? ''),
    brand: row.brand == null ? null : String(row.brand),
    productLine: row.product_line == null ? null : String(row.product_line),
    model: String(row.model),
    replacementValue: row.replacement_value == null ? null : Number(row.replacement_value),
    specs: specsOf(row.specs),
    status: String(row.status) as ModelStatus,
    mergedInto: row.merged_into == null ? null : String(row.merged_into),
    itemCount: Number(row.item_count ?? 0),
  }
}

const modelColumns = sql`
  m.id, m.category_id, c.name as category_name, m.brand, m.product_line, m.model,
  m.replacement_value, m.specs, m.status, m.merged_into,
  (select count(*)::int from items i where i.model_id = m.id) as item_count
`

/** « Alto TS212 », « TS212 » without a brand. */
export function modelName(model: { brand: string | null; model: string }): string {
  return model.brand ? `${model.brand} ${model.model}` : model.model
}

/** One model, merged ones included; null when none has this ID. */
export async function findModel(db: Database, id: string): Promise<CatalogueModel | null> {
  const result = await db.exec(sql`
    select ${modelColumns} from models m join categories c on c.id = m.category_id
    where m.id = ${id}
  `)
  const row = result.rows?.[0]
  return row ? toModel(row) : null
}

/**
 * The catalogue for Administration › Catalogue: proposed models first, then validated ones, by
 * name; merged ones left out. `query` keeps those whose brand, range or model contains it.
 */
export async function listModels(db: Database, query = ''): Promise<CatalogueModel[]> {
  const q = query.trim()
  const result = await db.exec(sql`
    select ${modelColumns} from models m join categories c on c.id = m.category_id
    where m.status <> 'merged'
      ${
        q === ''
          ? sql``
          : sql`and inv_fold(coalesce(m.brand, '') || ' ' || coalesce(m.product_line, '') || ' ' || m.model)
                  like '%' || inv_fold(${q}) || '%'`
      }
    order by m.status = 'validated', inv_fold(coalesce(m.brand, '')), inv_fold(m.model)
    limit 500
  `)
  return (result.rows ?? []).map(toModel)
}

/** Brands and « brand model » names for the item form's suggestions (no merged model). */
export async function listCatalogueSuggestions(
  db: Database,
): Promise<{ brands: string[]; models: string[] }> {
  const result = await db.exec(sql`
    select brand, model from models where status <> 'merged'
    order by status = 'validated' desc, inv_fold(coalesce(brand, '')), inv_fold(model)
    limit 2000
  `)
  const rows = result.rows ?? []
  const brands = [
    ...new Set(
      rows
        .map((row) => row.brand)
        .filter((b) => b != null)
        .map(String),
    ),
  ]
  const models = [...new Set(rows.map((row) => String(row.model)))]
  return { brands, models }
}

/**
 * Links the given items to the model their brand + model name (US-1.2.1): an unknown pair becomes
 * a proposed model, with the item's category and value; a merged one leads to the model it was
 * merged into. An item without a model text is unlinked.
 */
export async function syncItemModels(db: Database, itemIds: readonly string[]): Promise<void> {
  if (itemIds.length === 0) return
  const ids = [...itemIds]
  await db.exec(sql`
    insert into models (category_id, brand, model, replacement_value, created_by)
    select distinct on (inv_fold(trim(coalesce(i.brand, ''))), inv_fold(trim(i.model)))
           i.category_id, nullif(trim(i.brand), ''), trim(i.model), i.replacement_value, i.created_by
    from items i
    where i.id = any(${sqlArray(ids)}::uuid[]) and i.model is not null and trim(i.model) <> ''
    order by inv_fold(trim(coalesce(i.brand, ''))), inv_fold(trim(i.model)), i.created_at
    on conflict do nothing
  `)
  await db.exec(sql`
    update items i set model_id = coalesce(m.merged_into, m.id)
    from models m
    where i.id = any(${sqlArray(ids)}::uuid[]) and i.model is not null and trim(i.model) <> ''
      and inv_fold(trim(coalesce(i.brand, ''))) = inv_fold(trim(coalesce(m.brand, '')))
      and inv_fold(trim(i.model)) = inv_fold(trim(m.model))
      and i.model_id is distinct from coalesce(m.merged_into, m.id)
  `)
  await db.exec(sql`
    update items set model_id = null
    where id = any(${sqlArray(ids)}::uuid[]) and model_id is not null and (model is null or trim(model) = '')
  `)
}

export interface ModelChanges {
  categoryId: string
  brand: string | null
  productLine: string | null
  model: string
  replacementValue: number | null
  specs: ModelSpecs
}

/** True when another model already has this brand + model (case and accents ignored). */
export async function modelIdentityTaken(
  db: Database,
  exceptId: string,
  brand: string | null,
  model: string,
): Promise<boolean> {
  const result = await db.exec(sql`
    select 1 from models
    where id <> ${exceptId}
      and inv_fold(trim(coalesce(brand, ''))) = inv_fold(trim(coalesce(${brand}, '')))
      and inv_fold(trim(model)) = inv_fold(trim(${model}))
  `)
  return (result.rows?.length ?? 0) > 0
}

/**
 * Corrects a model and validates it (US-1.2.3). A renamed model renames the items linked to it, so
 * that their next save finds it again.
 */
export async function updateModel(
  db: Database,
  id: string,
  changes: ModelChanges,
  by: string,
): Promise<void> {
  await db.exec(sql`
    update models
    set category_id = ${changes.categoryId}, brand = ${changes.brand},
        product_line = ${changes.productLine}, model = ${changes.model},
        replacement_value = ${changes.replacementValue}, specs = ${JSON.stringify(changes.specs)}::jsonb,
        status = 'validated', validated_by = ${by}, validated_at = coalesce(validated_at, now()),
        updated_at = now()
    where id = ${id} and status <> 'merged'
  `)
  await db.exec(sql`
    update items set brand = ${changes.brand}, model = ${changes.model}, updated_at = now()
    where model_id = ${id}
      and (brand is distinct from ${changes.brand} or model is distinct from ${changes.model})
  `)
}

/**
 * Merges a duplicate into another model (US-1.2.4): its items move, so do the models merged into
 * it before; it stays as an alias, so a later item typed the same way joins the right model.
 * Returns how many items moved.
 */
export async function mergeModel(
  db: Database,
  fromId: string,
  intoId: string,
  by: string,
): Promise<number> {
  const moved = await db.exec(sql`
    update items set model_id = ${intoId} where model_id = ${fromId} returning id
  `)
  await db.exec(sql`update models set merged_into = ${intoId} where merged_into = ${fromId}`)
  await db.exec(sql`
    update models set status = 'merged', merged_into = ${intoId}, validated_by = ${by},
      updated_at = now()
    where id = ${fromId} and id <> ${intoId}
  `)
  return moved.rows?.length ?? 0
}

/** Candidates to merge a model into: the closest names first, never itself nor a merged one. */
export async function listMergeTargets(
  db: Database,
  model: CatalogueModel,
): Promise<{ id: string; name: string }[]> {
  const name = modelName(model)
  const result = await db.exec(sql`
    select id, brand, model from models
    where id <> ${model.id} and status <> 'merged'
    order by similarity(inv_fold(coalesce(brand, '') || ' ' || model), inv_fold(${name})) desc,
             inv_fold(model)
    limit 50
  `)
  return (result.rows ?? []).map((row) => ({
    id: String(row.id),
    name: modelName({
      brand: row.brand == null ? null : String(row.brand),
      model: String(row.model),
    }),
  }))
}
