import type { Handle } from 'remix/component'

import { routes } from '../../../routes.ts'
import {
  type FieldErrors,
  hasErrors,
  SelectField,
  type SelectOption,
  TextField,
} from '../../../ui/form.tsx'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { ItemForm, ItemFormButtons } from '../item-form.tsx'
import { conditionOptions } from '../pieces/piece-form.tsx'
import type { ItemFormValues } from '../schema.ts'

/** Props of « Nouvel objet ». */
export interface AddItemPageProps {
  viewer: Viewer
  csrfToken: string
  values: ItemFormValues & {
    owner: string
    locationId: string
    ownerEmail: string
    newLocationOwner: string
    newLocationName: string
    newLocationCity: string
  }
  errors?: FieldErrors
  categories: SelectOption[]
  /** Suggestions from the shared catalogue (US-1.2.1). */
  catalogue?: { brands: string[]; models: string[] }
  /** Existing locations, then « Un nouveau lieu ». */
  locations: SelectOption[]
  /** Who a new location may belong to: me, or a collectif I manage. */
  locationOwners: SelectOption[]
  owners: SelectOption[]
  /** For the photo's preview (`getCspNonce`). */
  nonce?: string
  /** Whether this server stores photos. */
  photos: boolean
  /** « Ajouter et continuer » just added the one before. */
  continued: boolean
}

/**
 * The item page, empty (US-1.6.9): its sheet, then its first pieces. The fields of a new place or of
 * another person show once that choice is made (`.if-new-place`, `.if-person` in styles.css).
 */
export function AddItemPage(handle: Handle<AddItemPageProps>) {
  return () => {
    const { viewer, csrfToken, values, errors = {}, categories, catalogue } = handle.props
    const { locations, locationOwners, owners, photos, continued } = handle.props
    return (
      <Layout invalid={hasErrors(errors)} title="Nouvel objet" viewer={viewer} section="mine">
        <div class="item-head">
          <h1 class="item-title">Nouvel objet</h1>
          <ItemFormButtons
            submit="Ajouter"
            again="Ajouter et continuer"
            cancelHref={routes.items.index.href()}
          />
        </div>
        <ItemForm
          csrfToken={csrfToken}
          action={routes.items.create.action.href()}
          values={values}
          errors={errors}
          categories={categories}
          catalogue={catalogue}
          photo={photos ? null : undefined}
          nonce={handle.props.nonce}
          focusName={continued}
          owner={
            <>
              <SelectField
                name="owner"
                label="Appartient à"
                options={owners}
                value={values.owner}
                error={errors.owner}
                required
              />
              <div class="if-person">
                <TextField
                  name="ownerEmail"
                  label="Son e-mail"
                  type="email"
                  value={values.ownerEmail}
                  error={errors.ownerEmail}
                  requiredIfUsed
                  maxLength={254}
                  // Empty but not blank: CSS reads `:placeholder-shown` to know it is still empty.
                  placeholder=" "
                />
              </div>
            </>
          }
        >
          <section class="new-pieces" aria-labelledby="exemplaires-titre">
            <h2 id="exemplaires-titre">Exemplaires</h2>
            <div class="piece-fields">
              <SelectField
                name="locationId"
                label="Lieu"
                options={locations}
                value={values.locationId}
                error={errors.locationId}
                required
              />
              <div class="if-new-place piece-fields">
                <TextField
                  name="newLocationName"
                  label="Nom du lieu"
                  value={values.newLocationName}
                  error={errors.newLocationName}
                  requiredIfUsed
                  autoComplete="off"
                  maxLength={120}
                  placeholder=" "
                />
                <TextField
                  name="newLocationCity"
                  label="Ville"
                  value={values.newLocationCity}
                  error={errors.newLocationCity}
                  requiredIfUsed
                  maxLength={120}
                  autoComplete="address-level2"
                  placeholder=" "
                />
                <SelectField
                  name="newLocationOwner"
                  label="Ce lieu appartient à"
                  options={locationOwners}
                  value={values.newLocationOwner}
                  error={errors.newLocationOwner}
                  required
                />
              </div>
              <SelectField
                name="condition"
                label="État"
                options={conditionOptions}
                value={values.condition}
                error={errors.condition}
                emptyLabel="Non précisé"
              />
              <TextField
                name="quantity"
                label="Nombre"
                type="number"
                value={values.quantity}
                error={errors.quantity}
                required
              />
              <TextField
                name="serialNumber"
                label="Numéro de série"
                value={values.serialNumber}
                error={errors.serialNumber}
                maxLength={120}
              />
            </div>
          </section>
        </ItemForm>
      </Layout>
    )
  }
}
