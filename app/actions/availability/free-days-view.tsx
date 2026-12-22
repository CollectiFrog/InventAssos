import type { Handle } from 'remix/component'

import { type Day, dayCount, dayOfMonth, formatDay, formatMonth, mondayOf } from '../../days.ts'
import { routes } from '../../routes.ts'
import { freeLevel } from '../../ui/availability.tsx'
import { Icon, IconLink } from '../../ui/icons.tsx'
import type { FreeDays, FreeDaysView } from './free-days.ts'

const weekdays = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

/** « 3 libres sur 7 ». */
function freeText(free: number, total: number): string {
  return `${free} libre${free > 1 ? 's' : ''} sur ${total}`
}

function isAsked({ asked }: FreeDays, day: Day): boolean {
  return asked !== null && day >= asked.first && day <= asked.last
}

/** The month's weeks still to come: a number to touch, a gauge of what is free under it. */
function MonthTable(handle: Handle<{ data: FreeDays }>) {
  return () => {
    const { data } = handle.props
    const weeks = new Map<Day, (FreeDays['days'][number] | null)[]>()
    for (const one of data.days) {
      const monday = mondayOf(one.day)
      const week = weeks.get(monday) ?? [null, null, null, null, null, null, null]
      week[dayCount(monday, one.day) - 1] = one
      weeks.set(monday, week)
    }
    const coming = [...weeks.values()].filter((week) => week.some((one) => one?.free != null))
    return (
      <table class="free-month">
        <caption class="visually-hidden">{formatMonth(data.month)}</caption>
        <thead>
          <tr>
            {weekdays.map((name) => (
              <th scope="col">
                <span aria-hidden="true">{name[0]}</span>
                <span class="visually-hidden">{name}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {coming.map((week) => (
            <tr>
              {week.map((one) =>
                one === null ? (
                  <td />
                ) : one.free === null ? (
                  <td class="free-past">{dayOfMonth(one.day)}</td>
                ) : (
                  <td class={isAsked(data, one.day) ? 'free-asked' : undefined}>
                    <a
                      class={`day-${freeLevel(one.free, data.total)}`}
                      href={data.dayHref(one.day)}
                      title={freeText(one.free, data.total)}
                      aria-label={`${formatDay(one.day)}, ${freeText(one.free, data.total)}${isAsked(data, one.day) ? ', choisi' : ''}`}
                      aria-current={one.day === data.today ? 'date' : undefined}
                    >
                      {dayOfMonth(one.day)}
                      <svg viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
                        <rect class="gauge" width="100" height="3" />
                        <rect
                          class="gauge-free"
                          width={data.total > 0 ? (100 * one.free) / data.total : 0}
                          height="3"
                        />
                      </svg>
                    </a>
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    )
  }
}

/** The month as one bar per day; a line marks the quantity asked for. */
function DayBars(handle: Handle<{ data: FreeDays }>) {
  return () => {
    const { data } = handle.props
    const height = 56
    const scale = data.total > 0 ? height / data.total : 0
    const line = data.asked && data.asked.quantity <= data.total ? data.asked.quantity : null
    return (
      <ol class="free-bars">
        {data.days.map(({ day, free }) => (
          <li
            class={isAsked(data, day) ? 'free-asked' : undefined}
            title={free === null ? undefined : `${formatDay(day)} : ${freeText(free, data.total)}`}
          >
            <svg viewBox={`0 0 10 ${height}`} preserveAspectRatio="none" aria-hidden="true">
              {free === null ? null : (
                <rect
                  class={`bar-${freeLevel(free, data.total)}`}
                  y={height - Math.max(2, free * scale)}
                  width="9"
                  height={Math.max(2, free * scale)}
                />
              )}
              {line ? (
                <line
                  class="bar-asked"
                  x2="10"
                  y1={height - line * scale + 0.5}
                  y2={height - line * scale + 0.5}
                />
              ) : null}
            </svg>
            <span aria-hidden="true">{dayOfMonth(day) % 7 === 1 ? dayOfMonth(day) : ''}</span>
            <span class="visually-hidden">
              {formatDay(day)}
              {free === null ? ', passé' : ` : ${freeText(free, data.total)}`}
            </span>
          </li>
        ))}
      </ol>
    )
  }
}

/** How many, from when to when: what is free over these days, then the way to ask or to note it. */
function AskForm(handle: Handle<{ data: FreeDays; askHref: string | null }>) {
  return () => {
    const { data, askHref } = handle.props
    const { form, asked } = data
    const enough = asked !== null && asked.free >= asked.quantity
    const invalid = form.error ? ('true' as const) : undefined
    const describedBy = form.error ? 'field-du-error' : undefined
    return (
      <form
        method="get"
        action={`${routes.items.show.href({ itemId: data.itemId })}#disponibilite`}
        class="free-ask"
      >
        {data.view === 'barres' ? <input type="hidden" name="vue" value="barres" /> : null}
        {data.back ? <input type="hidden" name="retour" value={data.back} /> : null}
        <div class="free-when">
          {data.total > 1 ? (
            <div class="field free-count">
              <label for="field-combien">Combien</label>
              <input
                id="field-combien"
                type="number"
                name="combien"
                min={1}
                max={data.total}
                value={form.quantity}
                required
              />
            </div>
          ) : null}
          <div class="field">
            <label for="field-du">Du</label>
            <input
              id="field-du"
              type="date"
              name="du"
              min={data.today}
              value={form.first}
              required
              aria-invalid={invalid}
              aria-describedby={describedBy}
            />
          </div>
          <div class="field">
            <label for="field-au">Au</label>
            <input id="field-au" type="date" name="au" min={data.today} value={form.last} />
          </div>
        </div>
        {form.error ? (
          <p class="error" id="field-du-error">
            {form.error}
          </p>
        ) : null}
        <div class="free-result">
          {asked ? (
            <p role="status" class={enough ? undefined : 'free-none'}>
              {freeText(asked.free, data.total)}
            </p>
          ) : null}
          <button type="submit" class="secondary small">
            Vérifier
          </button>
          {enough && data.noteHref ? (
            <a class="button small" href={data.noteHref}>
              Noter une sortie
            </a>
          ) : enough && askHref ? (
            <a class="button small" href={askHref}>
              Demander
            </a>
          ) : null}
        </div>
      </form>
    )
  }
}

/**
 * « Disponibilité » (US-1.4.4, US-1.4.5): an item's free days as a month or as bars, and a check of
 * chosen dates. Numbers only: never whom or what the equipment is out for.
 */
export function FreeDaysSection(
  handle: Handle<{
    data: FreeDays
    /** Where the message to the owner is, for whoever may write to them. */
    askHref?: string | null
  }>,
) {
  return () => {
    const { data, askHref = null } = handle.props
    const views: [FreeDaysView, string][] = [
      ['mois', 'Mois'],
      ['barres', 'Barres'],
    ]
    return (
      <section id="disponibilite" class="free-days" aria-labelledby="disponibilite-titre">
        <div class="free-head">
          <h2 id="disponibilite-titre">Disponibilité</h2>
          {data.agendaHref ? (
            <a class="text-action" href={data.agendaHref}>
              <Icon name="calendar" size={14} />
              Agenda
            </a>
          ) : null}
        </div>
        <div class="free-head">
          <nav class="free-period" aria-label="Mois affiché">
            {data.previousHref ? (
              <IconLink icon="previous" label="Mois précédent" href={data.previousHref} />
            ) : null}
            <strong>{formatMonth(data.month)}</strong>
            {data.nextHref ? (
              <IconLink icon="next" label="Mois suivant" href={data.nextHref} />
            ) : null}
          </nav>
          <nav class="view-switch" aria-label="Affichage de la disponibilité">
            {views.map(([view, label]) => (
              <a href={data.viewHref(view)} aria-current={data.view === view ? 'page' : undefined}>
                {label}
              </a>
            ))}
          </nav>
        </div>
        {data.view === 'barres' ? <DayBars data={data} /> : <MonthTable data={data} />}
        <AskForm data={data} askHref={askHref} />
      </section>
    )
  }
}
