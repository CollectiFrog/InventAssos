// When an item is free, on its own page (US-1.4.4, US-1.4.5): a month of days, and the dates and
// quantity asked for. Everything is in the URL, so each choice is a link (ADR 0015).
import { countFree, listAvailability } from '../../data/availability.ts'
import type { ItemDetails } from '../../data/items.ts'
import {
  addDays,
  addMonths,
  type Day,
  dayCount,
  daysFrom,
  formatDays,
  monthOf,
  parseDay,
  today,
} from '../../days.ts'
import type { CurrentUser } from '../../middleware/current-user.ts'
import type { AppContext } from '../../middleware/index.ts'
import { canManageAvailability, canSeeAgenda, canSeeFreeDays } from '../../permissions.ts'
import { routes } from '../../routes.ts'
import { agendaHref } from './agenda.ts'

/** A month as a grid of days, or as one bar per day. */
export type FreeDaysView = 'mois' | 'barres'

/** How many months ahead the calendar goes: outings further away are rare. */
const monthsAhead = 24
/** Longest stay asked for, as for an outing. */
const maxDays = 366

/** Days and a quantity someone asks about, with what is free over all of them. */
export interface AskedDays {
  quantity: number
  first: Day
  last: Day
  free: number
}

/** Everything the « Disponibilité » block shows. */
export interface FreeDays {
  itemId: string
  view: FreeDaysView
  /** The first day of the month shown. */
  month: Day
  today: Day
  /** Usable pieces. */
  total: number
  /** The month's days; `free` is null for the days gone by. */
  days: { day: Day; free: number | null }[]
  /** Set once the dates make sense. */
  asked: AskedDays | null
  /** The fields as typed, and what is wrong with them. */
  form: { quantity: string; first: string; last: string; error?: string }
  previousHref: string | null
  nextHref: string | null
  viewHref: (view: FreeDaysView) => string
  /** Choosing a day: the first one, then a later one closes the stay. */
  dayHref: (day: Day) => string
  /** Where the owner's people note an outing over these days; null for the others. */
  noteHref: string | null
  /** The owner's agenda, for those who may see it. */
  agendaHref: string | null
}

/** The dates typed, or why they cannot be read; nothing at all when none was given. */
function readDates(
  first: string,
  last: string,
  now: Day,
): { first: Day; last: Day } | string | null {
  if (first === '' && last === '') return null
  const from = parseDay(first)
  const to = last === '' ? from : parseDay(last)
  if (from === null || to === null) return 'Indiquez une date.'
  if (to < from) return 'La fin est avant le début.'
  if (from < now) return 'Cette date est passée.'
  if (dayCount(from, to) > maxDays) return 'Un an au maximum.'
  return { first: from, last: to }
}

/** Loads the block for an item; null when it does not show when it is free. */
export async function loadFreeDays(
  context: AppContext,
  actor: CurrentUser,
  item: ItemDetails,
): Promise<FreeDays | null> {
  if (!canSeeFreeDays(actor, item)) return null
  const { db } = context
  const query = context.url.searchParams
  const now = today()
  const typed = {
    quantity: query.get('combien')?.trim() ?? '',
    first: query.get('du')?.trim() ?? '',
    last: query.get('au')?.trim() ?? '',
  }
  const dates = readDates(typed.first, typed.last, now)
  const rightQuantity = /^[1-9]\d{0,3}$/.test(typed.quantity || '1')
  const quantity = rightQuantity ? Number(typed.quantity || '1') : 1
  const stay = typeof dates === 'object' ? dates : null
  const error =
    typeof dates === 'string' ? dates : rightQuantity ? undefined : 'Indiquez un nombre entier.'

  const earliest = monthOf(now)
  const latest = addMonths(now, monthsAhead)
  const wanted = monthOf(parseDay(`${query.get('mois') ?? ''}-01`) ?? stay?.first ?? now)
  let month = wanted
  if (month < earliest) month = earliest
  if (month > latest) month = latest
  const end = addDays(addMonths(month, 1), -1)
  const found = (await listAvailability(db, [item.id], month, end)).get(item.id)
  const total = found?.total ?? 0
  const view: FreeDaysView = query.get('vue') === 'barres' ? 'barres' : 'mois'

  const href = (change: { view?: FreeDaysView; month?: Day; first?: Day; last?: Day }) => {
    const next = new URLSearchParams()
    if ((change.view ?? view) === 'barres') next.set('vue', 'barres')
    next.set('mois', (change.month ?? month).slice(0, 7))
    if (quantity > 1) next.set('combien', String(quantity))
    const first = change.first ?? stay?.first
    const last = change.last ?? stay?.last
    if (first && last) {
      next.set('du', first)
      next.set('au', last)
    }
    return `${routes.items.show.href({ itemId: item.id })}?${next}#disponibilite`
  }
  const owner = { ownerCollectifId: item.owner_collectif_id, ownerUserId: item.owner_user_id }
  const place = { slug: item.ownerSlug }
  // The agenda of a person's own equipment is in Mon matériel: only theirs to open.
  const opensAgenda =
    canSeeAgenda(actor, owner) && (item.owner_user_id === null || item.owner_user_id === actor.id)
  return {
    itemId: item.id,
    view,
    month,
    today: now,
    total,
    days: daysFrom(month, dayCount(month, end)).map((day, index) => ({
      day,
      free: day < now ? null : (found?.free[index] ?? 0),
    })),
    asked:
      stay && !error
        ? { ...stay, quantity, free: await countFree(db, item.id, stay.first, stay.last) }
        : null,
    form: { ...typed, quantity: typed.quantity || '1', error },
    previousHref: month > earliest ? href({ month: addMonths(month, -1) }) : null,
    nextHref: month < latest ? href({ month: addMonths(month, 1) }) : null,
    viewHref: (one) => href({ view: one }),
    dayHref: (day) =>
      stay && stay.first === stay.last && day > stay.first
        ? href({ first: stay.first, last: day })
        : href({ first: day, last: day }),
    noteHref:
      opensAgenda && stay && canManageAvailability(actor, owner)
        ? agendaHref(place, { note: stay })
        : null,
    agendaHref: opensAgenda ? agendaHref(place) : null,
  }
}

/** The message to the owner once the pieces asked for are free (US-1.4.5); they may change it. */
export function askMessage(itemName: string, asked: AskedDays | null | undefined): string {
  if (!asked || asked.quantity > asked.free) return ''
  const what = asked.quantity > 1 ? `${asked.quantity} × « ${itemName} »` : `« ${itemName} »`
  const when = `${asked.first === asked.last ? 'le' : 'du'} ${formatDays(asked.first, asked.last)}`
  return `Bonjour,\n\nJ’aimerais emprunter ${what} ${when}.\n`
}
