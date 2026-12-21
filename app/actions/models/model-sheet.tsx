import type { Handle } from 'remix/component'

import type { CatalogueModel } from '../../data/models.ts'
import { formatEuros, modelStatusLabels } from '../../ui/labels.ts'

const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })

/** A model's data sheet as facts (US-1.2.2), on its page and on its items' pages. */
export function ModelFacts(handle: Handle<{ model: CatalogueModel; withStatus?: boolean }>) {
  return () => {
    const { model, withStatus } = handle.props
    const { specs } = model
    return (
      <dl class="facts">
        {model.brand ? (
          <>
            <dt>Marque</dt>
            <dd>{model.brand}</dd>
          </>
        ) : null}
        {model.productLine ? (
          <>
            <dt>Gamme</dt>
            <dd>{model.productLine}</dd>
          </>
        ) : null}
        <dt>Modèle</dt>
        <dd>{model.model}</dd>
        <dt>Catégorie</dt>
        <dd>{model.categoryName}</dd>
        {model.replacementValue !== null ? (
          <>
            <dt>Valeur à neuf</dt>
            <dd>{formatEuros(model.replacementValue)}</dd>
          </>
        ) : null}
        {specs.powerW !== null ? (
          <>
            <dt>Puissance</dt>
            <dd>{number.format(specs.powerW)} W</dd>
          </>
        ) : null}
        {specs.weightKg !== null ? (
          <>
            <dt>Poids</dt>
            <dd>{number.format(specs.weightKg)} kg</dd>
          </>
        ) : null}
        {specs.dimensions ? (
          <>
            <dt>Dimensions</dt>
            <dd>{specs.dimensions}</dd>
          </>
        ) : null}
        {specs.note ? (
          <>
            <dt>Note</dt>
            <dd class="prose">{specs.note}</dd>
          </>
        ) : null}
        {withStatus ? (
          <>
            <dt>Fiche</dt>
            <dd>
              {model.status === 'validated'
                ? 'validée par la modération'
                : modelStatusLabels[model.status].toLowerCase()}
            </dd>
          </>
        ) : null}
      </dl>
    )
  }
}
