import type { Handle, RemixNode } from 'remix/component'

/** Field errors keyed by field name, as returned by `parseForm`. */
export type FieldErrors = Partial<Record<string, string>>

/**
 * What a control needs when its value is refused: the error under it, `<id>-error`, read with it. The
 * page opens on it; with several, the browser takes the first (ADR 0047).
 */
export function refused(id: string, error: string | undefined) {
  return error
    ? { 'aria-invalid': 'true' as const, 'aria-describedby': `${id}-error`, autoFocus: true }
    : {}
}

/** Hidden CSRF token; every POST form must include it (csrf middleware). */
export function CsrfField(handle: Handle<{ token: string }>) {
  return () => <input type="hidden" name="_csrf" value={handle.props.token} />
}

/** The classes of a field: refused, and whether it is to fill in, which the CSS marks « * ». */
function fieldClass(error: string | undefined, needed: boolean): string {
  return ['field', error ? 'field-invalid' : '', needed ? 'field-needed' : 'field-optional']
    .filter(Boolean)
    .join(' ')
}

/** Props of a labelled text input. */
export interface TextFieldProps {
  name: string
  label: string
  value?: string | null
  error?: string
  /** Under the field; only one the maintainer approved (ADR 0047). An error takes its place. */
  hint?: string
  type?: 'text' | 'email' | 'tel' | 'number' | 'search' | 'password'
  required?: boolean
  /** Required only when its section is used: the server checks it. */
  requiredIfUsed?: boolean
  autoComplete?: string
  maxLength?: number
  placeholder?: string
  /** The page opens on it. */
  autoFocus?: boolean
  /** A link at the end of the label's line, outside the label (« Mot de passe oublié ? »). */
  aside?: RemixNode
  /** The ID of a `<datalist>` whose values the browser suggests (no script). */
  list?: string
}

/** A labelled input with its error message, linked for screen readers. */
export function TextField(handle: Handle<TextFieldProps>) {
  return () => {
    const p = handle.props
    const id = `field-${p.name}`
    const label = <label for={id}>{p.label}</label>

    return (
      <div class={fieldClass(p.error, Boolean(p.required || p.requiredIfUsed))}>
        {p.aside ? (
          <div class="label-row">
            {label}
            {p.aside}
          </div>
        ) : (
          label
        )}
        <input
          id={id}
          name={p.name}
          // The JSX types narrow attributes per input type; this component accepts the text-like ones.
          type={(p.type ?? 'text') as 'text'}
          value={p.value ?? ''}
          required={p.required}
          autoComplete={p.autoComplete}
          maxLength={p.maxLength}
          placeholder={p.placeholder}
          list={p.list}
          {...(p.autoFocus ? { autoFocus: true } : {})}
          aria-describedby={p.hint ? `${id}-hint` : undefined}
          {...refused(id, p.error)}
        />
        {p.error ? (
          <p class="error" id={`${id}-error`}>
            {p.error}
          </p>
        ) : p.hint ? (
          <p class="hint" id={`${id}-hint`}>
            {p.hint}
          </p>
        ) : null}
      </div>
    )
  }
}

/** Props of a labelled multi-line text input. */
export interface TextAreaProps {
  name: string
  label: string
  value?: string | null
  error?: string
  required?: boolean
  maxLength?: number
  /** Lines shown; 4 by default. */
  rows?: number
}

/** A labelled textarea with its error message. */
export function TextArea(handle: Handle<TextAreaProps>) {
  return () => {
    const p = handle.props
    const id = `field-${p.name}`

    return (
      <div class={fieldClass(p.error, Boolean(p.required))}>
        <label for={id}>{p.label}</label>
        <textarea
          id={id}
          name={p.name}
          rows={p.rows ?? 4}
          required={p.required}
          maxLength={p.maxLength}
          {...refused(id, p.error)}
          value={p.value ?? ''}
        />
        {p.error ? (
          <p class="error" id={`${id}-error`}>
            {p.error}
          </p>
        ) : null}
      </div>
    )
  }
}

/** Whether a form came back with errors: `Layout` then says so in the page's title. */
export function hasErrors(errors: FieldErrors | undefined): boolean {
  return Object.values(errors ?? {}).some(Boolean)
}

/** One choice of a select. */
export interface SelectOption {
  value: string
  label: string
}

/** Props of a labelled select. */
export interface SelectFieldProps {
  name: string
  label: string
  options: SelectOption[]
  value?: string | null
  error?: string
  required?: boolean
  /** Label of an empty first option, for optional selects. */
  emptyLabel?: string
}

/** A labelled select with its error message. */
export function SelectField(handle: Handle<SelectFieldProps>) {
  return () => {
    const p = handle.props
    const id = `field-${p.name}`
    return (
      <div class={fieldClass(p.error, Boolean(p.required))}>
        <label for={id}>{p.label}</label>
        <select
          id={id}
          name={p.name}
          required={p.required}
          {...refused(id, p.error)}
          defaultValue={p.value ?? undefined}
        >
          {p.emptyLabel !== undefined ? <option value="">{p.emptyLabel}</option> : null}
          {p.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {p.error ? (
          <p class="error" id={`${id}-error`}>
            {p.error}
          </p>
        ) : null}
      </div>
    )
  }
}
