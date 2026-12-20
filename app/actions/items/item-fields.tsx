import type { Handle } from 'remix/component'

import { itemConditions } from '../../data/tables.ts'
import {
  type FieldErrors,
  SelectField,
  type SelectOption,
  TextArea,
  TextField,
} from '../../ui/form.tsx'
import { conditionLabels } from '../../ui/labels.ts'
import type { ItemFormValues } from './schema.ts'

const conditionOptions = itemConditions.map((value) => ({ value, label: conditionLabels[value] }))

/** The descriptive inputs of the item form (no owner, no location). */
export function ItemFields(
  handle: Handle<{
    values: ItemFormValues
    errors: FieldErrors
    categories: SelectOption[]
    /** The shared catalogue's brands and models, suggested as one types (US-1.2.1). */
    catalogue?: { brands: string[]; models: string[] }
  }>,
) {
  return () => {
    const { values, errors, categories, catalogue } = handle.props
    // Wizard template (ADR 0022): two fields per row when the form is wide enough.
    return (
      <div class="field-grid">
        <TextField
          name="name"
          label="Nom du matériel"
          value={values.name}
          error={errors.name}
          required
          maxLength={120}
          // Without it, browsers fill in the person's own name (field feedback, US-0.10.18).
          autoComplete="off"
          placeholder="Par exemple : Lyre LED 300 W"
        />
        <SelectField
          name="categoryId"
          label="Catégorie"
          options={categories}
          value={values.categoryId}
          error={errors.categoryId}
          required
        />
        <TextField
          name="quantity"
          label="Quantité"
          type="number"
          value={values.quantity}
          error={errors.quantity}
          required
          hint="Pour un lot d’objets identiques."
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
          hint="Suggéré par le catalogue partagé ; un nouveau modèle y est ajouté."
        />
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
        <TextField
          name="serialNumber"
          label="Numéro de série"
          value={values.serialNumber}
          error={errors.serialNumber}
          maxLength={120}
        />
        <TextField
          name="ref"
          label="Référence"
          value={values.ref}
          error={errors.ref}
          maxLength={60}
          hint="Votre code ou numéro d’inventaire. Il sert à réimporter un fichier sans doublon."
        />
        <SelectField
          name="condition"
          label="État"
          options={conditionOptions}
          value={values.condition}
          error={errors.condition}
          emptyLabel="Non précisé"
        />
        <TextField
          name="replacementValue"
          label="Valeur à neuf (€)"
          hint="Son prix neuf, même s’il a servi."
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
        />
      </div>
    )
  }
}
