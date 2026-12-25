// An item's sheet as a form (US-1.6.7, US-1.6.9): the item page fills it in place, « Nouvel objet »
// starts it empty. How many pieces, where and in which state is the pieces list's (ADR 0048).
import type { Handle, RemixNode } from 'remix/component'

import {
  CsrfField,
  type FieldErrors,
  refused,
  SelectField,
  type SelectOption,
  TextArea,
  TextField,
} from '../../ui/form.tsx'
import { Icon } from '../../ui/icons.tsx'
import { PhotoFrame, type ShownPhoto } from './photo-frame.tsx'
import { type ItemFormValues, sheetFormId } from './schema.ts'

/** Props of the sheet. */
export interface ItemFormProps {
  csrfToken: string
  action: string
  values: ItemFormValues
  errors?: FieldErrors
  categories: SelectOption[]
  /** The shared catalogue's brands and models, suggested as one types (US-1.2.1). */
  catalogue?: { brands: string[]; models: string[] }
  /** Lets the photo's preview run under the content policy (`getCspNonce`). */
  nonce?: string
  /** Its photo, null when it has none; undefined when this server stores no photos. */
  photo?: ShownPhoto | null
  /** Whether it has one piece, whose serial number is then the item's. */
  single?: boolean
  /** Starts on the name: the item before was just added. */
  focusName?: boolean
  /** « Appartient à », for a new item. */
  owner?: RemixNode
  /** Under the sheet: a new item's pieces. */
  children?: RemixNode
}

/**
 * The photo and its two buttons, in its corner (US-1.6.10): labels of a file field and of a checkbox,
 * both visually hidden, so they work without the script that previews the photo. Nothing changes before the sheet is saved.
 */
function PhotoField(
  handle: Handle<{
    name: string
    photo: ShownPhoto | null
    removes: boolean
    error?: string
    nonce?: string
  }>,
) {
  return () => {
    const { name, photo, removes, error, nonce } = handle.props
    const change = photo ? 'Changer la photo' : 'Ajouter une photo'
    return (
      <div class="photo-field" id="photo">
        <div class="photo-box">
          <PhotoFrame photo={photo} name={name} />
          <div class="photo-tools">
            <input
              id="field-photo"
              name="photo"
              type="file"
              class="visually-hidden"
              accept="image/jpeg,image/png,image/webp"
              {...refused('field-photo', error)}
            />
            <label for="field-photo" class="button icon-button" title={change}>
              <Icon name={photo ? 'edit' : 'add'} />
              <span class="visually-hidden">{change}</span>
            </label>
            {photo ? (
              <>
                <input
                  id="field-photoRemove"
                  name="photoRemove"
                  type="checkbox"
                  value="1"
                  class="visually-hidden"
                  defaultChecked={removes}
                />
                <label for="field-photoRemove" class="button icon-button danger-icon">
                  <span class="photo-remove" title="Retirer la photo">
                    <Icon name="remove" />
                  </span>
                  <span class="photo-keep" title="Garder la photo">
                    <Icon name="undo" />
                  </span>
                  <span class="visually-hidden">Retirer la photo</span>
                </label>
              </>
            ) : null}
          </div>
        </div>
        {error ? (
          <p class="error" id="field-photo-error">
            {error}
          </p>
        ) : null}
        <script type="module" src="/photo-preview.js" nonce={nonce} />
      </div>
    )
  }
}

/** The sheet's fields, each on the line of the fact it becomes. */
export function ItemForm(handle: Handle<ItemFormProps>) {
  return () => {
    const p = handle.props
    const { values, errors = {}, catalogue, photo } = p
    return (
      <form
        method="post"
        action={p.action}
        encType="multipart/form-data"
        id={sheetFormId}
        class="item-form"
      >
        <CsrfField token={p.csrfToken} />
        <div class={photo === undefined ? 'item-sheet' : 'item-sheet with-photo'}>
          {photo === undefined ? null : (
            <PhotoField
              name={values.name}
              photo={photo}
              removes={values.photoRemove === '1'}
              error={errors.photo}
              nonce={p.nonce}
            />
          )}
          <div class="item-fields">
            <TextField
              name="name"
              // « Nom » alone makes browsers fill in the person's own (field feedback, US-0.10.18).
              label="Nom de l’objet"
              value={values.name}
              error={errors.name}
              required
              maxLength={120}
              autoComplete="off"
              autoFocus={p.focusName}
            />
            {p.owner}
            <SelectField
              name="categoryId"
              label="Catégorie"
              options={p.categories}
              value={values.categoryId}
              error={errors.categoryId}
              required
            />
            <TextField
              name="ref"
              label="Référence"
              value={values.ref}
              error={errors.ref}
              maxLength={60}
            />
            <TextField
              name="brand"
              label="Marque"
              value={values.brand}
              error={errors.brand}
              maxLength={120}
              list={catalogue ? 'catalogue-brands' : undefined}
            />
            <TextField
              name="model"
              label="Modèle"
              value={values.model}
              error={errors.model}
              maxLength={120}
              list={catalogue ? 'catalogue-models' : undefined}
            />
            {p.single ? (
              <TextField
                name="serialNumber"
                label="Numéro de série"
                value={values.serialNumber}
                error={errors.serialNumber}
                maxLength={120}
              />
            ) : null}
            <TextField
              name="replacementValue"
              label="Valeur à neuf (€)"
              value={values.replacementValue}
              error={errors.replacementValue}
              maxLength={12}
            />
            <TextArea
              name="description"
              label="Description"
              value={values.description}
              error={errors.description}
              maxLength={2000}
              rows={3}
            />
          </div>
        </div>
        {p.children}
        {catalogue ? (
          <>
            <datalist id="catalogue-brands">
              {catalogue.brands.map((brand) => (
                <option value={brand} />
              ))}
            </datalist>
            <datalist id="catalogue-models">
              {catalogue.models.map((model) => (
                <option value={model} />
              ))}
            </datalist>
          </>
        ) : null}
      </form>
    )
  }
}

/**
 * The form's buttons, beside the title, at the foot of a phone. They look greyed while a field is
 * missing (`.waits`), yet still answer: a click leads to that field.
 */
export function ItemFormButtons(
  handle: Handle<{ submit: string; again?: string; cancelHref: string }>,
) {
  return () => {
    const { submit, again, cancelHref } = handle.props
    return (
      <div class="item-buttons">
        <button type="submit" form={sheetFormId} class="waits">
          {submit}
        </button>
        {again ? (
          <button type="submit" form={sheetFormId} class="secondary waits" name="suite" value="1">
            {again}
          </button>
        ) : null}
        <a class="button secondary" href={cancelHref}>
          Annuler
        </a>
      </div>
    )
  }
}
