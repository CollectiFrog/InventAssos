import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { isUuid } from '../../data/ids.ts'
import { findModel, modelName } from '../../data/models.ts'
import { canCurateModels, canSeeCatalogue } from '../../permissions.ts'
import { routes } from '../../routes.ts'
import { Layout } from '../../ui/layout.tsx'
import { forbidden, notFound, requireUser } from '../guards.tsx'
import { viewerOf } from '../viewer.ts'
import { ModelFacts } from './model-sheet.tsx'

/**
 * A model's data sheet (US-1.2.2), for every validated user: the catalogue names no one. A merged
 * model sends to the one it was merged into.
 */
export default createController(routes.models, {
  actions: {
    async show(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canSeeCatalogue(actor)) return forbidden(context)
      const id = context.params.modelId
      const model = isUuid(id) ? await findModel(context.db, id) : null
      if (model === null) return notFound(context)
      if (model.mergedInto) {
        return redirect(routes.models.show.href({ modelId: model.mergedInto }), 301)
      }
      const name = modelName(model)
      return context.render(
        <Layout title={name} viewer={viewerOf(context)}>
          <p class="status">Fiche du catalogue partagé</p>
          <h1>{name}</h1>
          <ModelFacts model={model} withStatus />
          <p class="status">
            La fiche est la même pour tous les collectifs. Une erreur ? Les modérateurs la corrigent
            {canCurateModels(actor) ? ' : ' : '.'}
            {canCurateModels(actor) ? (
              <a href={routes.admin.catalogue.show.href({ modelId: model.id })}>
                corriger la fiche
              </a>
            ) : null}
          </p>
        </Layout>,
      )
    },
  },
})
