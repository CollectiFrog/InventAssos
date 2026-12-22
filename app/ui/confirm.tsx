import type { Handle, RemixNode } from 'remix/component'

import { CsrfField } from './form.tsx'
import { Icon } from './icons.tsx'

/**
 * A destructive action in two steps, without script: a first tap opens what will be lost and the
 * real button (WCAG 3.3.4). `icon` shows the bin alone, for a row of icon actions.
 */
export function Confirm(
  handle: Handle<{
    label: string
    icon?: boolean
    /** What will be lost. */
    children?: RemixNode
    action: string
    csrfToken: string
    submit: string
  }>,
) {
  return () => {
    const { label, icon, children, action, csrfToken, submit } = handle.props
    return (
      <details class="confirm">
        {icon ? (
          <summary class="button danger-icon icon-button" title={label}>
            <Icon name="remove" />
            <span class="visually-hidden">{label}</span>
          </summary>
        ) : (
          <summary>{label}</summary>
        )}
        <form method="post" action={action} class="confirm-body">
          <CsrfField token={csrfToken} />
          <p>{children}</p>
          <button type="submit" class="danger">
            {submit}
          </button>
        </form>
      </details>
    )
  }
}
