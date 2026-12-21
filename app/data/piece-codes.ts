// Piece codes and their labels (US-1.1.1 to US-1.1.4, ADR 0042): finds a piece from the code its
// QR label carries, lists the pieces a label sheet prints, and records that a label was printed.
import { type Database, sql } from 'remix/data-table'
import { sqlArray } from './sql-array.ts'
import type { ItemCondition } from './tables.ts'

/** A piece as its scan page shows it: where it is, never an address. */
export interface ScannedPiece {
  id: string
  code: string
  itemId: string
  label: string | null
  serialNumber: string | null
  condition: ItemCondition | null
  location: { id: string; name: string; city: string }
  kit: { id: string; label: string } | null
  retiredAt: Date | null
  retireReason: string | null
}

/** The piece a code names, retired or not; null when no piece has it. */
export async function findPieceByCode(db: Database, code: string): Promise<ScannedPiece | null> {
  const result = await db.exec(sql`
    select u.id, u.code, u.item_id, u.label, u.serial_number, u.condition, u.retired_at,
           u.retire_reason, l.id as location_id, l.name as location_name, l.city,
           k.id as kit_id, k.label as kit_label
    from item_units u
    join locations l on l.id = u.location_id
    left join kits k on k.id = u.kit_id
    where u.code = ${code}
  `)
  const row = result.rows?.[0]
  if (!row) return null
  return {
    id: String(row.id),
    code: String(row.code),
    itemId: String(row.item_id),
    label: row.label == null ? null : String(row.label),
    serialNumber: row.serial_number == null ? null : String(row.serial_number),
    condition: (row.condition ?? null) as ItemCondition | null,
    location: {
      id: String(row.location_id),
      name: String(row.location_name),
      city: String(row.city ?? ''),
    },
    kit: row.kit_id == null ? null : { id: String(row.kit_id), label: String(row.kit_label) },
    retiredAt: row.retired_at == null ? null : new Date(String(row.retired_at)),
    retireReason: row.retire_reason == null ? null : String(row.retire_reason),
  }
}

/** One label of a sheet. */
export interface PieceLabel {
  id: string
  code: string
  itemName: string
  itemRef: string | null
  label: string | null
  /** Already printed once (US-1.1.4). */
  printed: boolean
}

/** Which pieces a sheet prints: one item's, or those stored at one place. */
export type LabelScope = { itemId: string } | { locationId: string }

/** Most labels one sheet page lists: 20 A4 sheets of 21. */
export const maxLabels = 420

/**
 * Active pieces of the scope, item by item, labelled ones in label order, then the others; only
 * those never printed when `onlyNew`. At most `maxLabels`, plus one to tell there are more.
 */
export async function listPieceLabels(
  db: Database,
  scope: LabelScope,
  onlyNew: boolean,
): Promise<PieceLabel[]> {
  const where =
    'itemId' in scope ? sql`u.item_id = ${scope.itemId}` : sql`u.location_id = ${scope.locationId}`
  const result = await db.exec(sql`
    select u.id, u.code, i.name, i.ref, u.label, u.labelled_at is not null as printed
    from item_units u join items i on i.id = u.item_id
    where ${where} and u.retired_at is null and i.archived_at is null
      ${onlyNew ? sql`and u.labelled_at is null` : sql``}
    order by lower(i.name), i.id, u.label is null, inv_fold(u.label), u.created_at, u.id
    limit ${maxLabels + 1}
  `)
  return (result.rows ?? []).map((row) => ({
    id: String(row.id),
    code: String(row.code),
    itemName: String(row.name),
    itemRef: row.ref == null ? null : String(row.ref),
    label: row.label == null ? null : String(row.label),
    printed: row.printed === true,
  }))
}

/** Records that these pieces' labels were shown for printing; the first time only. */
export async function markLabelsPrinted(db: Database, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return
  await db.exec(sql`
    update item_units set labelled_at = now()
    where id = any(${sqlArray([...ids])}::uuid[]) and labelled_at is null
  `)
}
