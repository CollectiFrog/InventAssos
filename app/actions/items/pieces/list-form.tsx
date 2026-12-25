import type { Handle } from 'remix/component'

import { routes } from '../../../routes.ts'
import { CsrfField, SelectField, TextField } from '../../../ui/form.tsx'
import { conditionOptions, type PieceChoices, type PieceFormState } from './piece-form.tsx'
import type { ListAction } from './rows.ts'

/** Props of the form about the whole list. */
export interface ListFormProps extends PieceFormState {
  itemId: string
  action: ListAction
  choices: PieceChoices
  /** Pieces outside kits: those « Tout déplacer » moves. */
  loose: number
  /** Where most pieces are. */
  usualPlace: string | null
  /** The one place that holds them all, which is no choice to move to. */
  only: string | null
}

/** « + Exemplaires » and « Tout déplacer », above the list (US-1.6.8). */
export function ListForm(handle: Handle<ListFormProps>) {
  return () => {
    const { itemId, action, choices, loose, usualPlace, only } = handle.props
    const { errors = {}, values = {} } = handle.props
    const adds = action === 'ajouter'
    const places = adds ? choices.locations : choices.locations.filter((one) => one.value !== only)
    const usual = places.some((one) => one.value === usualPlace) ? usualPlace : undefined
    const post = adds ? routes.items.pieces : routes.items.move
    return (
      <form method="post" action={post.action.href({ itemId })} class="piece-form" id="exemplaire">
        <CsrfField token={choices.csrfToken} />
        {adds ? <input type="hidden" name="intent" value="ajouter" /> : null}
        <h3>
          {adds ? 'Ajouter des exemplaires' : 'Tout déplacer'}
          {adds ? null : <span class="status"> {loose} exemplaires hors lot</span>}
        </h3>
        {places.length === 0 ? (
          <p>{adds ? 'Vous ne gérez aucun lieu.' : 'Vous ne gérez aucun autre lieu.'}</p>
        ) : adds ? (
          <div class="piece-fields">
            <SelectField
              name="to"
              label="Lieu"
              options={places}
              value={values.to ?? usual}
              error={errors.to}
              required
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
              name="count"
              label="Nombre"
              type="number"
              value={values.count ?? '1'}
              error={errors.count}
              required
            />
          </div>
        ) : (
          <div class="piece-fields">
            <SelectField name="locationId" label="Vers" options={places} required />
          </div>
        )}
        <p class="actions">
          {places.length > 0 ? (
            <button type="submit">{adds ? 'Ajouter' : 'Déplacer'}</button>
          ) : null}
          <a class="button secondary" href={`${routes.items.show.href({ itemId })}#exemplaires`}>
            Annuler
          </a>
        </p>
      </form>
    )
  }
}
