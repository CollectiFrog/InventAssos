import type { Handle } from 'remix/component'

import { CsrfField } from './form.tsx'
import { Icon } from './icons.tsx'

/** One entry of a « ⋯ » menu: a link, or a one-button form, confirmed in place when it destroys. */
export type MenuEntry = { label: string; danger?: boolean } & (
  | { href: string }
  | {
      action: string
      csrfToken: string
      /** A second tap, on this button, after what will be lost (WCAG 3.3.4). */
      confirm?: { submit: string; text?: string }
    }
)

/**
 * « ⋯ » (ADR 0045): what is done to a page's object or to a row, one tap away; the entry in red
 * comes last. A `<details>` whose `name` keeps one menu open at a time, no script.
 */
export function ActionMenu(
  handle: Handle<{ label: string; entries: (MenuEntry | false | null | undefined)[] }>,
) {
  return () => {
    const entries = handle.props.entries.filter((entry): entry is MenuEntry => Boolean(entry))
    if (entries.length === 0) return null
    return (
      <details name="menu" class="filter-menu row-menu">
        <summary class="filter-button" aria-label={handle.props.label}>
          <Icon name="more" />
        </summary>
        <ul class="filter-options">
          {entries.map((entry) => (
            <li class={entry.danger && entries.length > 1 ? 'menu-last' : undefined}>
              <MenuAction entry={entry} />
            </li>
          ))}
        </ul>
      </details>
    )
  }
}

function MenuAction(handle: Handle<{ entry: MenuEntry }>) {
  return () => {
    const { entry } = handle.props
    const red = entry.danger ? 'danger-link' : undefined
    if ('href' in entry) {
      return (
        <a class={red} href={entry.href}>
          {entry.label}
        </a>
      )
    }
    const form = (
      <form method="post" action={entry.action}>
        <CsrfField token={entry.csrfToken} />
        {entry.confirm?.text ? <p>{entry.confirm.text}</p> : null}
        <button type="submit" class={red}>
          {entry.confirm?.submit ?? entry.label}
        </button>
      </form>
    )
    if (!entry.confirm) return form
    return (
      <details class="menu-confirm">
        <summary class={red}>{entry.label}</summary>
        {form}
      </details>
    )
  }
}
