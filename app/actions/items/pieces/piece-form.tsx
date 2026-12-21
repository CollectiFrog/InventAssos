import type { Handle } from 'remix/component'

import type { Kit } from '../../../data/kits.ts'
import { itemConditions } from '../../../data/tables.ts'
import { type PieceRemovalReason, pieceRemovalReasons } from '../../../data/units.ts'
import {
  CsrfField,
  ErrorSummary,
  type FieldErrors,
  SelectField,
  type SelectOption,
  TextField,
} from '../../../ui/form.tsx'
import { conditionLabels } from '../../../ui/labels.ts'
import { newKitChoice } from './operations.ts'
import type { PieceAction, PieceRow } from './rows.ts'

/** Why pieces leave, as the form says it (US-0.11.6). */
const removalLabels: Record<PieceRemovalReason, string> = {
  sold: 'Vendu',
  lost: 'Perdu',
  broken: 'Hors d’usage, jeté',
  other: 'Autre raison',
  error: 'Saisi par erreur (effacé)',
}

const conditionOptions = itemConditions.map((c) => ({ value: c, label: conditionLabels[c] }))

/** The choices the forms offer to this person. */
export interface PieceChoices {
  csrfToken: string
  /** Places the actor may store pieces in. */
  locations: SelectOption[]
  /** The owner's kits; null when the actor doesn't manage them. */
  kits: Pick<Kit, 'id' | 'label' | 'locationName'>[] | null
}

/** A form as submitted, to show it again with its errors. */
export interface PieceFormState {
  errors?: FieldErrors
  values?: Record<string, string>
}

/** What the form does, and to which pieces. */
function heading(action: PieceAction, row: PieceRow): { verb: string; rest: string } {
  const what =
    row.label ??
    (row.single ? 'cet exemplaire' : row.count === 1 ? 'l’exemplaire' : 'des exemplaires en vrac')
  const kit = row.kit ? ` du lot « ${row.kit.label} »` : ''
  switch (action) {
    case 'deplacer':
      return { verb: 'Déplacer', rest: what }
    case 'deplacer-lot':
      return { verb: 'Déplacer tout le lot', rest: `« ${row.kit?.label} », avec son contenu` }
    case 'sortir':
      return { verb: 'Sortir', rest: `${what}${kit}` }
    case 'etat':
      return { verb: 'Changer l’état', rest: `: ${what}${kit}` }
    case 'etiqueter':
      return row.label === null
        ? { verb: 'Étiqueter', rest: `un exemplaire${kit}` }
        : { verb: 'Modifier l’étiquette', rest: row.label }
    case 'lot':
      return { verb: 'Mettre dans un lot', rest: `: ${what}` }
    case 'retirer':
      return { verb: 'Retirer', rest: `${what}${kit}` }
  }
}

const submitLabels: Record<PieceAction, string> = {
  deplacer: 'Déplacer',
  'deplacer-lot': 'Déplacer le lot',
  sortir: 'Sortir du lot',
  etat: 'Enregistrer le constat',
  etiqueter: 'Enregistrer',
  lot: 'Mettre dans le lot',
  retirer: 'Retirer',
}

/** Props of the form of one action on one row. */
export interface PieceFormProps extends PieceFormState {
  row: PieceRow
  action: PieceAction
  choices: PieceChoices
  /** Where the form posts, and where « Annuler » goes. */
  postTo: string
  cancelHref: string
}

/** The one form open at a time (US-0.11.3 to US-0.11.6): it never asks which pieces again. */
export function PieceForm(handle: Handle<PieceFormProps>) {
  return () => {
    const { row, action, choices, postTo, cancelHref, errors = {}, values = {} } = handle.props
    const { verb, rest } = heading(action, row)
    const elsewhere = choices.locations.filter((one) => one.value !== row.location.id)
    const counts = !row.single && row.count > 1 && !['deplacer-lot', 'etiqueter'].includes(action)
    const kits = choices.kits ?? []
    const nowhere = (action === 'deplacer' || action === 'deplacer-lot') && elsewhere.length === 0
    return (
      <form method="post" action={postTo} class="piece-form" id="exemplaire">
        <CsrfField token={choices.csrfToken} />
        <input type="hidden" name="exemplaire" value={row.key} />
        <input type="hidden" name="intent" value={action} />
        <h3>
          {verb} <span class="status">{rest}</span>
        </h3>
        {errors.form ? (
          <div class="notice notice-error" role="alert">
            {errors.form}
          </div>
        ) : (
          <ErrorSummary errors={errors} />
        )}
        {nowhere ? (
          <p>Vous ne gérez aucun autre lieu où les ranger.</p>
        ) : (
          <div class="piece-fields">
            {counts ? (
              <TextField
                name="count"
                label={`Combien, sur ${row.count}`}
                type="number"
                value={values.count ?? '1'}
                error={errors.count}
                required
              />
            ) : row.single ? null : (
              <input type="hidden" name="count" value="1" />
            )}
            {action === 'deplacer' || action === 'deplacer-lot' ? (
              <SelectField
                name="to"
                label="Vers"
                options={elsewhere}
                value={values.to}
                error={errors.to}
                required
              />
            ) : null}
            {action === 'sortir' ? (
              <SelectField
                name="to"
                label="Où le ranger"
                options={[
                  { value: row.location.id, label: `Le laisser à ${row.location.name}` },
                  ...elsewhere,
                ]}
                value={values.to ?? row.location.id}
                error={errors.to}
                required
              />
            ) : null}
            {action === 'etat' ? (
              <>
                <SelectField
                  name="condition"
                  label="Nouvel état"
                  options={conditionOptions}
                  value={values.condition ?? row.condition}
                  error={errors.condition}
                  required
                />
                <TextField
                  name="note"
                  label="Constat"
                  value={values.note}
                  error={errors.note}
                  maxLength={500}
                  hint="Ce qui a été vu : « gaine coupée », « ne s’allume plus »…"
                />
              </>
            ) : null}
            {action === 'etiqueter' ? (
              <>
                <TextField
                  name="label"
                  label="Étiquette"
                  value={values.label ?? row.label}
                  error={errors.label}
                  required={row.label === null}
                  maxLength={60}
                  hint={
                    row.label === null
                      ? 'Ce qui est écrit dessus : STRIP-07.'
                      : 'Vide : l’exemplaire retourne en vrac.'
                  }
                />
                <TextField
                  name="serial"
                  label="Numéro de série"
                  value={values.serial ?? row.serialNumber}
                  error={errors.serial}
                  maxLength={120}
                />
              </>
            ) : null}
            {action === 'lot' ? (
              <>
                <SelectField
                  name="kit"
                  label="Lot"
                  options={[
                    ...kits.map((kit) => ({
                      value: kit.id,
                      label: `${kit.label} · ${kit.locationName}`,
                    })),
                    { value: newKitChoice, label: 'Un nouveau lot, ici' },
                  ]}
                  value={values.kit}
                  error={errors.kit}
                  hint="Les exemplaires rejoignent le lieu du lot."
                  required
                />
                <TextField
                  name="kitName"
                  label="Nom du nouveau lot"
                  value={values.kitName}
                  error={errors.kitName}
                  maxLength={60}
                  hint="Seulement pour un nouveau lot : « LOT-A valise rouge »."
                />
              </>
            ) : null}
            {action === 'retirer' ? (
              <SelectField
                name="reason"
                label="Pourquoi"
                options={pieceRemovalReasons.map((r) => ({ value: r, label: removalLabels[r] }))}
                value={values.reason}
                error={errors.reason}
                required
              />
            ) : null}
          </div>
        )}
        <p class="actions">
          {nowhere ? null : (
            <button type="submit" class={action === 'retirer' ? 'danger' : undefined}>
              {submitLabels[action]}
            </button>
          )}
          <a class="button secondary" href={cancelHref}>
            Annuler
          </a>
        </p>
      </form>
    )
  }
}
