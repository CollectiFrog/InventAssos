// The agenda of an owner's equipment (US-1.4.2): what it shows, and where it lives. It has no page
// of its own: it is the « Agenda » view of a collectif's equipment and of Mon matériel.
import { getCsrfToken } from 'remix/middleware/csrf'

import {
  type AgendaItem,
  type AgendaOwner,
  type Availability,
  listAgendaItems,
  listAvailability,
  listOutings,
  listTracking,
  type Outing,
} from '../../data/availability.ts'
import { addDays, type Day, daysFrom, mondayOf, parseDay, today } from '../../days.ts'
import type { CurrentUser } from '../../middleware/current-user.ts'
import type { AppContext } from '../../middleware/index.ts'
import { canManageAvailability } from '../../permissions.ts'
import { routes } from '../../routes.ts'
import type { FieldErrors } from '../../ui/form.tsx'

/** Days shown at once: four weeks. */
export const agendaDays = 28

/** What the outing form held when the server refused it. */
export interface OutingFormState {
  label: string
  first: string
  last: string
  kitIds: string[]
  /** Typed counts by item ID. */
  counts: Record<string, string>
  errors: FieldErrors
}

/** Everything the agenda view needs. */
export interface AgendaData {
  ownerId: string
  days: Day[]
  today: Day
  previousHref: string
  nextHref: string
  todayHref: string
  items: AgendaItem[]
  availability: ReadonlyMap<string, Availability>
  outings: Outing[]
  /** Null when the viewer may only look. */
  manage: {
    csrfToken: string
    tracking: { id: string; name: string; tracked: boolean }[]
    form: OutingFormState
    /** The form comes open: asked for by a link, or refused. */
    formOpen: boolean
  } | null
}

/** The address of an owner's agenda from a day; `note` opens the form with these days. */
export function agendaHref(
  owner: Pick<AgendaOwner, 'slug'>,
  options: { from?: Day; note?: { first: Day; last: Day } } = {},
): string {
  const query = new URLSearchParams({ vue: 'agenda' })
  if (options.from) query.set('debut', options.from)
  if (options.note) {
    query.set('du', options.note.first)
    query.set('au', options.note.last)
  }
  const page = owner.slug
    ? routes.collectifs.show.href({ slug: owner.slug })
    : routes.items.index.href()
  return `${page}?${query}${options.note ? '#noter' : ''}`
}

/** Reads back the refused form the action left in the session. */
function refusedForm(value: unknown): OutingFormState | null {
  if (typeof value !== 'object' || value === null || !('errors' in value)) return null
  return value as OutingFormState
}

/** Loads the agenda of an owner the caller checked the actor may see. */
export async function loadAgenda(
  context: AppContext,
  actor: CurrentUser,
  owner: Pick<AgendaOwner, 'id' | 'slug' | 'ownerCollectifId' | 'ownerUserId'>,
): Promise<AgendaData> {
  const { db, session, url } = context
  const now = today()
  const askedFirst = parseDay(url.searchParams.get('du'))
  const askedLast = parseDay(url.searchParams.get('au'))
  const start = mondayOf(parseDay(url.searchParams.get('debut')) ?? askedFirst ?? now)
  const days = daysFrom(start, agendaDays)
  const last = addDays(start, agendaDays - 1)
  const items = await listAgendaItems(db, owner.id)
  const manages = canManageAvailability(actor, owner)
  const refused = manages ? refusedForm(session.get('outingForm')) : null
  return {
    ownerId: owner.id,
    days,
    today: now,
    previousHref: agendaHref(owner, { from: addDays(start, -agendaDays) }),
    nextHref: agendaHref(owner, { from: addDays(start, agendaDays) }),
    todayHref: agendaHref(owner),
    items,
    availability: await listAvailability(
      db,
      items.map((item) => item.id),
      start,
      last,
    ),
    outings: await listOutings(db, owner.id, start, last),
    manage: manages
      ? {
          csrfToken: getCsrfToken(context),
          tracking: await listTracking(db, owner.id),
          form: refused ?? {
            label: '',
            first: askedFirst ?? '',
            last: askedLast ?? '',
            kitIds: [],
            counts: {},
            errors: {},
          },
          formOpen: refused !== null || askedFirst !== null,
        }
      : null,
  }
}
