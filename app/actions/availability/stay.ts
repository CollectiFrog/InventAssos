// The days someone wants equipment for, on an item's page (US-1.4.5) and in the search (US-1.4.6).
import type { Database } from 'remix/data-table'

import { countFree, listAvailability, maxOutingDays } from '../../data/availability.ts'
import type { ItemSummary } from '../../data/items.ts'
import { addDays, type Day, dayCount, daysFrom, parseDay } from '../../days.ts'
import type { FreeInStay, Stay, StayResults } from '../../ui/availability.tsx'

/** Days drawn for each result, from three days before the stay. */
const stripDays = 14

/** The dates typed, or why they cannot be read; nothing at all when none was given. */
export function readStay(first: string, last: string, now: Day): Stay | string | null {
  if (first === '' && last === '') return null
  const from = parseDay(first)
  const to = last === '' ? from : parseDay(last)
  if (from === null || to === null) return 'Indiquez une date.'
  if (to < from) return 'La fin est avant le début.'
  if (from < now) return 'Cette date est passée.'
  if (dayCount(from, to) > maxOutingDays) return 'Un an au maximum.'
  return { first: from, last: to }
}

/**
 * What is free over the stay, for items the actor's listing returned: they see each one or its
 * card, so `canSeeFreeDays` only depends on its owner showing it.
 */
export async function loadStayResults(
  db: Database,
  items: readonly ItemSummary[],
  stay: Stay,
  now: Day,
  quantity?: number,
): Promise<StayResults> {
  const early = addDays(stay.first, -3)
  const days = daysFrom(early < now ? now : early, stripDays)
  const shown = items.filter((item) => item.showsAvailability && item.archivedAt === null)
  const ids = shown.map((item) => item.id)
  const perDay = await listAvailability(db, ids, days[0] ?? stay.first, days.at(-1) ?? stay.last)
  const over = await countFree(db, ids, stay.first, stay.last)
  const byItem = new Map<string, FreeInStay>()
  for (const [id, { total, free }] of perDay) {
    byItem.set(id, { total, perDay: free, free: over.get(id) ?? 0 })
  }
  return { stay, quantity, days, byItem }
}
