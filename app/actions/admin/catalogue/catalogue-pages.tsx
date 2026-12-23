import type { Handle } from 'remix/component'

import type { CatalogueModel } from '../../../data/models.ts'
import { modelName } from '../../../data/models.ts'
import { routes } from '../../../routes.ts'
import {
  CsrfField,
  ErrorSummary,
  type FieldErrors,
  hasErrors,
  SelectField,
  type SelectOption,
  TextArea,
  TextField,
} from '../../../ui/form.tsx'
import { formatEuros, modelStatusLabels } from '../../../ui/labels.ts'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { AdminTabs } from '../admin-tabs.tsx'

/** Props of Administration › Catalogue. */
export interface CataloguePageProps {
  viewer: Viewer
  models: CatalogueModel[]
  query: string
}

/** Administration › Catalogue: models to validate first, then the validated ones (US-1.2.3). */
export function CataloguePage(handle: Handle<CataloguePageProps>) {
  return () => {
    const { viewer, models, query } = handle.props
    const proposed = models.filter((model) => model.status === 'proposed').length
    return (
      <Layout title="Catalogue" viewer={viewer} section="admin">
        <h1 class="visually-hidden">Catalogue</h1>
        <AdminTabs current="catalogue" viewer={viewer} />
        <p>
          Chaque marque et modèle saisis sur un objet entrent au catalogue, « proposés ». Validez la
          fiche, corrigez-la, ou fusionnez les doublons : les objets suivent.
        </p>
        <form method="get" action={routes.admin.catalogue.index.href()} class="inline-form">
          <label for="catalogue-q">Chercher un modèle</label>
          <input id="catalogue-q" name="q" type="search" value={query} />
          <button type="submit" class="secondary">
            Chercher
          </button>
        </form>
        <p class="status">
          {models.length} modèle{models.length > 1 ? 's' : ''}
          {proposed > 0 ? `, dont ${proposed} à valider` : ''}.
        </p>
        <p>
          <a href={routes.admin.catalogue.synonyms.href()}>Synonymes de la recherche</a>
        </p>
        {models.length === 0 ? (
          <p>Aucun modèle.</p>
        ) : (
          <div class="index-results">
            <table class="data-table">
              <caption class="visually-hidden">Modèles du catalogue</caption>
              <thead>
                <tr>
                  <th scope="col">Modèle</th>
                  <th scope="col">Catégorie</th>
                  <th scope="col">Valeur à neuf</th>
                  <th scope="col">Objets</th>
                  <th scope="col">État</th>
                </tr>
              </thead>
              <tbody>
                {models.map((model) => (
                  <tr key={model.id}>
                    <td data-label="Modèle" class="cell-name">
                      <a href={routes.admin.catalogue.show.href({ modelId: model.id })}>
                        {modelName(model)}
                      </a>
                      {model.productLine ? (
                        <span class="status"> · {model.productLine}</span>
                      ) : null}
                    </td>
                    <td data-label="Catégorie">{model.categoryName}</td>
                    <td data-label="Valeur à neuf">
                      {model.replacementValue === null ? '—' : formatEuros(model.replacementValue)}
                    </td>
                    <td data-label="Objets">{model.itemCount}</td>
                    <td data-label="État">{modelStatusLabels[model.status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Layout>
    )
  }
}

/** Props of one model's page in Administration. */
export interface ModelEditPageProps {
  viewer: Viewer
  csrfToken: string
  model: CatalogueModel
  categories: SelectOption[]
  mergeTargets: { id: string; name: string }[]
  values: Record<string, string>
  errors: FieldErrors
}

/** The values a model's form starts from. */
export function modelFormValues(model: CatalogueModel): Record<string, string> {
  const text = (value: number | string | null) => (value === null ? '' : String(value))
  return {
    brand: text(model.brand),
    productLine: text(model.productLine),
    model: model.model,
    categoryId: model.categoryId,
    replacementValue: text(model.replacementValue),
    powerW: text(model.specs.powerW),
    weightKg: text(model.specs.weightKg),
    dimensions: text(model.specs.dimensions),
    note: text(model.specs.note),
  }
}

/** Correct and validate a model, or merge it into another (US-1.2.3, US-1.2.4). */
export function ModelEditPage(handle: Handle<ModelEditPageProps>) {
  return () => {
    const { viewer, csrfToken, model, categories, mergeTargets, values, errors } = handle.props
    const name = modelName(model)
    return (
      <Layout
        invalid={hasErrors(errors)}
        title={`Catalogue · ${name}`}
        viewer={viewer}
        section="admin"
        back={routes.admin.catalogue.index.href()}
      >
        <h1>{name}</h1>
        <p class="status">
          {modelStatusLabels[model.status]} · {model.itemCount} objet
          {model.itemCount > 1 ? 's' : ''} ·{' '}
          <a href={routes.models.show.href({ modelId: model.id })}>voir la fiche</a>
        </p>
        <ErrorSummary errors={errors} />
        <form
          method="post"
          action={routes.admin.catalogue.save.href({ modelId: model.id })}
          class="stack"
        >
          <CsrfField token={csrfToken} />
          <div class="field-grid">
            <TextField
              name="brand"
              label="Marque"
              value={values.brand}
              error={errors.brand}
              maxLength={120}
            />
            <TextField
              name="model"
              label="Modèle"
              value={values.model}
              error={errors.model}
              maxLength={120}
              required
            />
            <TextField
              name="productLine"
              label="Gamme"
              value={values.productLine}
              error={errors.productLine}
              maxLength={120}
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
              name="replacementValue"
              label="Valeur à neuf (€)"
              value={values.replacementValue}
              error={errors.replacementValue}
              maxLength={12}
            />
            <TextField
              name="powerW"
              label="Puissance (W)"
              value={values.powerW}
              error={errors.powerW}
              maxLength={8}
            />
            <TextField
              name="weightKg"
              label="Poids (kg)"
              value={values.weightKg}
              error={errors.weightKg}
              maxLength={8}
            />
            <TextField
              name="dimensions"
              label="Dimensions"
              value={values.dimensions}
              error={errors.dimensions}
              maxLength={120}
              placeholder="Par exemple : 60 × 40 × 35 cm"
            />
          </div>
          <TextArea
            name="note"
            label="Note"
            value={values.note}
            error={errors.note}
            maxLength={1000}
          />
          <p class="status">
            Enregistrer valide la fiche. Un nouveau nom s’applique aux objets liés.
          </p>
          <button type="submit">Enregistrer et valider</button>
        </form>
        {mergeTargets.length > 0 ? (
          <section class="panel" aria-labelledby="fusion-titre">
            <h2 id="fusion-titre">Fusionner avec un autre modèle</h2>
            <p>
              C’est un doublon ?{' '}
              {model.itemCount === 0
                ? 'Aucun objet n’y est lié'
                : model.itemCount === 1
                  ? 'Son objet passe au modèle choisi'
                  : `Ses ${model.itemCount} objets passent au modèle choisi`}
              ; ce nom reste reconnu et mène au bon modèle.
            </p>
            <form
              method="post"
              action={routes.admin.catalogue.merge.href({ modelId: model.id })}
              class="stack"
            >
              <CsrfField token={csrfToken} />
              <SelectField
                name="into"
                label="Fusionner dans"
                options={mergeTargets.map((target) => ({ value: target.id, label: target.name }))}
                emptyLabel="Choisir…"
                required
              />
              <button type="submit" class="danger">
                Fusionner
              </button>
            </form>
          </section>
        ) : null}
      </Layout>
    )
  }
}
