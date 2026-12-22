import type { Handle, RemixNode } from 'remix/component'

import type { AgendaItem, Outing } from '../../data/availability.ts'
import { type Day, dayOfMonth, formatDay, formatDays, formatMonth } from '../../days.ts'
import { routes } from '../../routes.ts'
import { FreeCell } from '../../ui/availability.tsx'
import { CsrfField } from '../../ui/form.tsx'
import { Icon, IconLink } from '../../ui/icons.tsx'
import type { AgendaData } from './agenda.ts'

/** A stretch of the shown days: an outing, or nothing. */
type Segment = { days: number; outing: Outing | null; text: string }

/** One line of days as cells: each outing over its days, clipped to the days shown. */
function segmentsOf(days: Day[], lane: { outing: Outing; text: string }[]): Segment[] {
  const segments: Segment[] = []
  let next = 0
  for (const { outing, text } of lane) {
    const from = Math.max(
      0,
      days.findIndex((day) => day >= outing.first),
    )
    const until = days.findLastIndex((day) => day <= outing.last)
    if (from > next) segments.push({ days: from - next, outing: null, text: '' })
    segments.push({ days: until - from + 1, outing, text })
    next = until + 1
  }
  if (next < days.length) segments.push({ days: days.length - next, outing: null, text: '' })
  return segments
}

/** Loose pieces may be in several outings at once: as many lines as needed, none overlapping. */
function lanesOf(outings: { outing: Outing; text: string }[]) {
  const lanes: { outing: Outing; text: string }[][] = []
  for (const entry of outings) {
    const lane = lanes.find((one) => (one.at(-1)?.outing.last ?? '') < entry.outing.first)
    if (lane) lane.push(entry)
    else lanes.push([entry])
  }
  return lanes.length > 0 ? lanes : [[]]
}

/** A lot, or the pieces outside lots, under its item: a bar over the days it is out. */
function LineRow(
  handle: Handle<{ days: Day[]; name: RemixNode; lane: { outing: Outing; text: string }[] }>,
) {
  return () => {
    const { days, name, lane } = handle.props
    return (
      <tr class="agenda-line">
        <th scope="row">{name}</th>
        {segmentsOf(days, lane).map((segment) => (
          <td colSpan={segment.days}>
            {segment.outing ? (
              <a
                class="agenda-bar"
                href={`#sortie-${segment.outing.id}`}
                title={`${segment.text} · ${formatDays(segment.outing.first, segment.outing.last)}`}
              >
                {segment.text}
              </a>
            ) : null}
          </td>
        ))}
      </tr>
    )
  }
}

/** An item: how many are free each day, then its lots, hidden by the one « Lots et sorties » switch. */
function ItemRows(handle: Handle<{ data: AgendaData; item: AgendaItem }>) {
  return () => {
    const { data, item } = handle.props
    const { days, outings } = data
    const availability = data.availability.get(item.id) ?? { total: 0, free: days.map(() => 0) }
    const loose = outings.flatMap((outing) => {
      const line = outing.items.find((one) => one.id === item.id)
      return line ? [{ outing, text: `${line.quantity} · ${outing.label}` }] : []
    })
    const ofKit = (kitId: string) =>
      outings
        .filter((outing) => outing.kits.some((kit) => kit.id === kitId))
        .map((outing) => ({ outing, text: outing.label }))
    const hasLines = item.kits.length > 0 || loose.length > 0
    return (
      <tbody>
        <tr>
          <th scope="row">
            <a href={routes.items.show.href({ itemId: item.id })}>{item.name}</a>
            <span class="count">{availability.total}</span>
          </th>
          {availability.free.map((free, index) => (
            <FreeCell free={free} total={availability.total} current={days[index] === data.today} />
          ))}
        </tr>
        {item.kits.map((kit) => (
          <LineRow
            days={days}
            lane={ofKit(kit.id)}
            name={
              <>
                <a href={routes.kits.show.href({ kitId: kit.id })}>{kit.label}</a>
                <span class="count">{kit.count}</span>
              </>
            }
          />
        ))}
        {hasLines && (item.loose > 0 || loose.length > 0)
          ? lanesOf(loose).map((lane, index) => (
              <LineRow
                days={days}
                lane={lane}
                name={
                  index === 0 ? (
                    <>
                      Hors lot <span class="count">{item.loose}</span>
                    </>
                  ) : (
                    <span class="visually-hidden">Hors lot</span>
                  )
                }
              />
            ))
          : null}
      </tbody>
    )
  }
}

/** « + Sortie »: a name, two dates, then lots to tick and pieces to count. */
function OutingForm(
  handle: Handle<{ data: AgendaData; manage: NonNullable<AgendaData['manage']> }>,
) {
  return () => {
    const { data, manage } = handle.props
    const { form } = manage
    const { errors } = form
    const kits = new Map(
      data.items
        .flatMap((item) => item.kits)
        .sort((a, b) => a.label.localeCompare(b.label, 'fr', { numeric: true }))
        .map((kit) => [kit.id, kit.label]),
    )
    const loose = data.items.filter((item) => item.loose > 0)
    const field = (name: 'nom' | 'du' | 'au', label: string, input: RemixNode) => (
      <div class={errors[name] ? 'field field-invalid' : 'field'}>
        <label for={`field-${name}`}>{label}</label>
        {input}
        {errors[name] ? (
          <p class="error" id={`field-${name}-error`}>
            {errors[name]}
          </p>
        ) : null}
      </div>
    )
    const described = (name: string) => ({
      'aria-invalid': errors[name] ? ('true' as const) : undefined,
      'aria-describedby': errors[name] ? `field-${name}-error` : undefined,
    })
    return (
      <details class="agenda-panel" id="noter" open={manage.formOpen}>
        <summary>
          <Icon name="add" size={14} />
          Sortie
        </summary>
        <form method="post" action={routes.availability.add.href({ ownerId: data.ownerId })}>
          <CsrfField token={manage.csrfToken} />
          <input type="hidden" name="debut" value={data.days[0]} />
          <div class="agenda-when">
            {field(
              'nom',
              'Nom',
              <input
                id="field-nom"
                name="nom"
                value={form.label}
                maxLength={80}
                required
                title="Vu par ceux qui gèrent ce matériel. Évitez les noms de personnes."
                {...described('nom')}
              />,
            )}
            {field(
              'du',
              'Du',
              <input
                id="field-du"
                type="date"
                name="du"
                value={form.first}
                required
                {...described('du')}
              />,
            )}
            {field(
              'au',
              'Au',
              <input
                id="field-au"
                type="date"
                name="au"
                value={form.last}
                required
                {...described('au')}
              />,
            )}
          </div>
          {kits.size > 0 ? (
            <fieldset class="agenda-choices">
              <legend>Lots</legend>
              {[...kits].map(([id, label]) => (
                <label class="check">
                  <input
                    type="checkbox"
                    name="lots"
                    value={id}
                    checked={form.kitIds.includes(id)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          ) : null}
          {loose.length > 0 ? (
            <fieldset class="agenda-choices">
              <legend>Hors lot</legend>
              {loose.map((item) => (
                <label class="check">
                  <input
                    type="number"
                    name={`combien:${item.id}`}
                    min={0}
                    max={item.loose}
                    value={form.counts[item.id] ?? ''}
                    placeholder="0"
                  />
                  <span>
                    {item.name} <span class="count">{item.loose}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          ) : null}
          {errors.quoi ? (
            <p class="error" role="alert">
              {errors.quoi}
            </p>
          ) : null}
          <button type="submit">Noter</button>
        </form>
      </details>
    )
  }
}

/** Which items show their availability (US-1.4.1), all at once. */
function TrackingForm(
  handle: Handle<{ data: AgendaData; manage: NonNullable<AgendaData['manage']> }>,
) {
  return () => {
    const { data, manage } = handle.props
    const { tracking } = manage
    const count = tracking.filter((item) => item.tracked).length
    return (
      <details class="agenda-panel" open={count === 0}>
        <summary>
          Objets suivis
          <span class="count">
            {count} / {tracking.length}
          </span>
        </summary>
        <form method="post" action={routes.availability.track.href({ ownerId: data.ownerId })}>
          <CsrfField token={manage.csrfToken} />
          <fieldset class="agenda-choices">
            <legend>Afficher la disponibilité de</legend>
            {tracking.map((item) => (
              <label class="check">
                <input type="checkbox" name="suivi" value={item.id} checked={item.tracked} />
                {item.name}
              </label>
            ))}
          </fieldset>
          <button type="submit">Enregistrer</button>
        </form>
      </details>
    )
  }
}

function OutingLine(handle: Handle<{ outing: Outing }>) {
  return () => {
    const { outing } = handle.props
    return (
      <span class="outing-line">
        <strong>{outing.label}</strong> <span>{formatDays(outing.first, outing.last)}</span>{' '}
        <span class="agenda-what">
          {[
            ...outing.kits.map((kit) => kit.label),
            ...outing.items.map((item) => `${item.quantity} × ${item.name}`),
          ].join(', ')}
        </span>
      </span>
    )
  }
}

/** The outings of the days shown; opened, each can be deleted by those who manage them. */
function OutingList(handle: Handle<{ data: AgendaData }>) {
  return () => {
    const { data } = handle.props
    if (data.outings.length === 0) return null
    const { manage } = data
    return (
      <ul class="agenda-outings" aria-label="Sorties">
        {data.outings.map((outing) => (
          <li id={`sortie-${outing.id}`}>
            {manage ? (
              <details name="sortie" class="open-row">
                <summary>
                  <OutingLine outing={outing} />
                  <Icon name="chevronDown" size={14} />
                </summary>
                <form
                  method="post"
                  action={routes.availability.remove.href({
                    ownerId: data.ownerId,
                    outingId: outing.id,
                  })}
                >
                  <CsrfField token={manage.csrfToken} />
                  <input type="hidden" name="debut" value={data.days[0]} />
                  <button type="submit" class="text-action danger-link">
                    Supprimer « {outing.label} »
                  </button>
                </form>
              </details>
            ) : (
              <OutingLine outing={outing} />
            )}
          </li>
        ))}
      </ul>
    )
  }
}

/**
 * An owner's agenda (US-1.4.2): one line per item with how many are free each day, its lots and
 * what they are out for underneath. A table and native controls, no script (ADR 0015).
 */
export function AgendaView(handle: Handle<{ data: AgendaData }>) {
  return () => {
    const { data } = handle.props
    const { days, items, manage } = data
    const months: { label: string; days: number }[] = []
    for (const day of days) {
      const label = formatMonth(day)
      const current = months.at(-1)
      if (current?.label === label) current.days++
      else months.push({ label, days: 1 })
    }
    if (items.length === 0 && manage?.tracking.length === 0) {
      return <p>Aucun matériel à suivre pour l’instant.</p>
    }
    return (
      <div class="agenda">
        {items.length > 0 ? (
          <>
            <div class="agenda-tools">
              <nav class="icon-toolbar" aria-label="Période">
                <IconLink icon="previous" label="4 semaines avant" href={data.previousHref} />
                {days.includes(data.today) ? null : (
                  <a class="button secondary small" href={data.todayHref}>
                    Aujourd’hui
                  </a>
                )}
                <IconLink icon="next" label="4 semaines après" href={data.nextHref} />
              </nav>
              {items.some((item) => item.kits.length > 0) || data.outings.length > 0 ? (
                <label class="agenda-lines">
                  <input type="checkbox" checked={data.outings.length > 0} />
                  Lots et sorties
                </label>
              ) : null}
              {manage ? <OutingForm data={data} manage={manage} /> : null}
            </div>
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: scrolls sideways, so the keyboard must reach it. */}
            <section class="agenda-scroll" aria-label="Agenda" tabIndex={0}>
              <table class="agenda-table">
                <caption class="visually-hidden">
                  Exemplaires libres par jour, du {formatDays(days[0] ?? '', days.at(-1) ?? '')}
                </caption>
                <thead>
                  <tr>
                    <td />
                    {months.map((month) => (
                      <th scope="colgroup" colSpan={month.days}>
                        {month.days > 2 ? month.label : ''}
                      </th>
                    ))}
                  </tr>
                  <tr>
                    <td />
                    {days.map((day) => (
                      <th
                        scope="col"
                        title={formatDay(day)}
                        aria-current={day === data.today ? 'date' : undefined}
                      >
                        {dayOfMonth(day)}
                      </th>
                    ))}
                  </tr>
                </thead>
                {items.map((item) => (
                  <ItemRows data={data} item={item} />
                ))}
              </table>
            </section>
            <OutingList data={data} />
          </>
        ) : (
          <p>Aucun objet n’affiche sa disponibilité.</p>
        )}
        {manage ? <TrackingForm data={data} manage={manage} /> : null}
      </div>
    )
  }
}
