import type { Handle, RemixNode } from 'remix/component'

/** Field errors keyed by field name, as returned by `parseForm`. */
export type FieldErrors = Partial<Record<string, string>>

/** Hidden CSRF token; every POST form must include it (csrf middleware). */
export function CsrfField(handle: Handle<{ token: string }>) {
  return () => <input type="hidden" name="_csrf" value={handle.props.token} />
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
  /** Required only when its section is used: no "(facultatif)", and the server checks it. */
  requiredIfUsed?: boolean
  autoComplete?: string
  maxLength?: number
  placeholder?: string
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
    const label = (
      <label for={id}>
        {p.label}
        {p.required || p.requiredIfUsed ? null : <span class="optional"> (facultatif)</span>}
      </label>
    )

    return (
      <div class={p.error ? 'field field-invalid' : 'field'}>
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
          aria-invalid={p.error ? 'true' : undefined}
          aria-describedby={p.error ? `${id}-error` : p.hint ? `${id}-hint` : undefined}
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
      <div class={p.error ? 'field field-invalid' : 'field'}>
        <label for={id}>
          {p.label}
          {p.required ? null : <span class="optional"> (facultatif)</span>}
        </label>
        <textarea
          id={id}
          name={p.name}
          rows={p.rows ?? 4}
          required={p.required}
          maxLength={p.maxLength}
          aria-invalid={p.error ? 'true' : undefined}
          aria-describedby={p.error ? `${id}-error` : undefined}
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

/** What the summary of errors calls each field; a page renames its own with `names`. */
const fieldNames: Record<string, string> = {
  address: 'Adresse',
  brand: 'Marque',
  categoryId: 'Catégorie',
  city: 'Ville',
  condition: 'État',
  confirmation: 'Confirmation',
  contactPhone: 'Téléphone de contact',
  count: 'Combien',
  description: 'Description',
  dimensions: 'Dimensions',
  email: 'Adresse e-mail',
  kitName: 'Nom du nouveau lot',
  label: 'Étiquette',
  locationId: 'Lieu',
  message: 'Message',
  model: 'Modèle',
  name: 'Nom',
  newLocationCity: 'Ville du lieu',
  newLocationName: 'Nom du lieu',
  note: 'Note',
  notes: 'Notes',
  owner: 'Appartient à',
  ownerEmail: 'E-mail du propriétaire',
  password: 'Mot de passe',
  phone: 'Téléphone',
  photo: 'Photo',
  powerW: 'Puissance',
  productLine: 'Gamme',
  quantity: 'Quantité',
  reason: 'Raison',
  ref: 'Référence',
  replacementValue: 'Valeur à neuf',
  serial: 'Numéro de série',
  serialNumber: 'Numéro de série',
  weightKg: 'Poids',
}

/**
 * The errors of a form, each a link to its field, above it. It takes the focus when the page opens,
 * so a keyboard or a screen reader starts there.
 */
export function ErrorSummary(
  handle: Handle<{ errors: FieldErrors; names?: Record<string, string> }>,
) {
  return () => {
    const names = { ...fieldNames, ...handle.props.names }
    const errors = Object.entries(handle.props.errors).filter(([, message]) => message)
    return errors.length === 0 ? null : (
      // biome-ignore lint/a11y/noAutofocus: the page comes back because of these errors.
      <div class="notice notice-error" role="alert" tabIndex={-1} autoFocus>
        <ul class="error-list">
          {errors.map(([name, message]) => (
            <li>
              <a href={`#field-${name}`}>{names[name] ? `${names[name]} : ${message}` : message}</a>
            </li>
          ))}
        </ul>
      </div>
    )
  }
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
      <div class={p.error ? 'field field-invalid' : 'field'}>
        <label for={id}>
          {p.label}
          {p.required ? null : <span class="optional"> (facultatif)</span>}
        </label>
        <select
          id={id}
          name={p.name}
          required={p.required}
          aria-invalid={p.error ? 'true' : undefined}
          aria-describedby={p.error ? `${id}-error` : undefined}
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
