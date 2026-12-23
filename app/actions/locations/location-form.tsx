import type { Handle } from 'remix/component'

import { CsrfField, type FieldErrors, refused, TextArea, TextField } from '../../ui/form.tsx'

/** A choice in the owner select: `collectif:<id>` or `me`. */
export interface OwnerOption {
  value: string
  label: string
}

/** Values shown in the location form. */
export interface LocationFormValues {
  owner: string
  name: string
  city: string
  address: string
  notes: string
}

/** Props of the location form, shared by creation and edition. */
export interface LocationFormProps {
  action: string
  csrfToken: string
  values: LocationFormValues
  errors?: FieldErrors
  /** Only on creation: the owner never changes afterwards. */
  ownerOptions?: OwnerOption[]
  submitLabel: string
}

/** Name, city, address and notes of a storage location. */
export function LocationForm(handle: Handle<LocationFormProps>) {
  return () => {
    const { action, csrfToken, values, errors = {}, ownerOptions, submitLabel } = handle.props
    return (
      <form method="post" action={action} class="stack">
        <CsrfField token={csrfToken} />
        {ownerOptions ? (
          <div class={errors.owner ? 'field field-invalid' : 'field'}>
            <label for="field-owner">Appartient à</label>
            <select
              id="field-owner"
              name="owner"
              defaultValue={values.owner}
              {...refused('field-owner', errors.owner)}
            >
              {ownerOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.owner ? (
              <p class="error" id="field-owner-error">
                {errors.owner}
              </p>
            ) : null}
          </div>
        ) : null}
        <TextField
          name="name"
          label="Nom du lieu"
          value={values.name}
          error={errors.name}
          required
          autoComplete="off"
          maxLength={120}
        />
        <TextField
          name="city"
          label="Ville"
          value={values.city}
          error={errors.city}
          required
          maxLength={120}
        />
        <TextField
          name="address"
          label="Adresse"
          value={values.address}
          error={errors.address}
          maxLength={300}
        />
        <TextArea
          name="notes"
          label="Notes"
          value={values.notes}
          error={errors.notes}
          maxLength={2000}
        />
        <button type="submit">{submitLabel}</button>
      </form>
    )
  }
}
