import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { listCategories } from '../../../data/categories.ts'
import { isUuid } from '../../../data/ids.ts'
import {
  type CatalogueModel,
  findModel,
  listMergeTargets,
  listModels,
  type ModelChanges,
  mergeModel,
  modelIdentityTaken,
  modelName,
  updateModel,
} from '../../../data/models.ts'
import { listSynonyms, lockSynonyms, saveSynonyms } from '../../../data/synonyms.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canCurateModels, canEditSynonyms } from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import type { FieldErrors } from '../../../ui/form.tsx'
import { formValue, hasControlCharacter } from '../../../validation.ts'
import { forbidden, notFound, requireUser } from '../../guards.tsx'
import { viewerOf } from '../../viewer.ts'
import { CataloguePage, ModelEditPage, modelFormValues } from './catalogue-pages.tsx'
import { parseSynonyms, SynonymsPage, writeSynonyms } from './synonyms-page.tsx'

const fieldNames = [
  'brand',
  'productLine',
  'model',
  'categoryId',
  'replacementValue',
  'powerW',
  'weightKg',
  'dimensions',
  'note',
] as const

/** A non-negative decimal as typed in French (« 1 234,50 »); null when blank, undefined when wrong. */
function decimal(value: string): number | null | undefined {
  const cleaned = value.replace(/\s/g, '').replace(',', '.')
  if (cleaned === '') return null
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(cleaned)) return undefined
  return Number(cleaned)
}

/** The form's changes, or one French message per wrong field. */
function parseModel(
  values: Record<string, string>,
  categoryIds: Set<string>,
): { changes: ModelChanges } | { errors: FieldErrors } {
  const errors: FieldErrors = {}
  const line = (name: string, required = false) => {
    const value = values[name]?.trim() ?? ''
    if (required && value === '') errors[name] = 'Ce champ est obligatoire.'
    else if (value.length > 120) errors[name] = '120 caractères au maximum.'
    else if (hasControlCharacter(value)) errors[name] = 'Une seule ligne, sans retour à la ligne.'
    return value === '' ? null : value
  }
  const brand = line('brand')
  const model = line('model', true)
  const productLine = line('productLine')
  const dimensions = line('dimensions')
  const note = values.note?.trim() ?? ''
  if (note.length > 1000) errors.note = '1 000 caractères au maximum.'
  if (!categoryIds.has(values.categoryId ?? '')) errors.categoryId = 'Choisissez une catégorie.'
  const numbers = {
    replacementValue: decimal(values.replacementValue ?? ''),
    powerW: decimal(values.powerW ?? ''),
    weightKg: decimal(values.weightKg ?? ''),
  }
  for (const [name, value] of Object.entries(numbers)) {
    if (value === undefined) errors[name] = 'Un nombre positif, par exemple 12,5.'
  }
  if (Object.keys(errors).length > 0 || model === null) return { errors }
  return {
    changes: {
      categoryId: String(values.categoryId),
      brand,
      productLine,
      model,
      replacementValue: numbers.replacementValue ?? null,
      specs: {
        powerW: numbers.powerW ?? null,
        weightKg: numbers.weightKg ?? null,
        dimensions,
        note: note === '' ? null : note,
      },
    },
  }
}

/** Loads a model the actor may curate, or the answer to send instead. */
async function load(context: AppContext, modelId: string) {
  const actor = requireUser(context)
  if (actor instanceof Response) return actor
  if (!canCurateModels(actor)) return forbidden(context)
  const model = isUuid(modelId) ? await findModel(context.db, modelId) : null
  if (model === null || model.status === 'merged') return notFound(context)
  return { actor, model }
}

/** Whether two texts are the same, whatever the line ends a browser sends. */
function sameText(one: string, other: string): boolean {
  return one.replace(/\r\n?/g, '\n').trim() === other.trim()
}

async function renderEdit(
  context: AppContext,
  model: CatalogueModel,
  form?: { values: Record<string, string>; errors: FieldErrors },
) {
  return context.render(
    <ModelEditPage
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      model={model}
      categories={(await listCategories(context.db)).map((c) => ({ value: c.id, label: c.name }))}
      mergeTargets={await listMergeTargets(context.db, model)}
      values={form?.values ?? modelFormValues(model)}
      errors={form?.errors ?? {}}
    />,
    { status: form ? 400 : 200 },
  )
}

/** Administration › Catalogue (US-1.2.3, US-1.2.4): admins and moderators curate the models. */
export default createController(routes.admin.catalogue, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canCurateModels(actor)) return forbidden(context)
      const query = context.url.searchParams.get('q') ?? ''
      return context.render(
        <CataloguePage
          viewer={viewerOf(context)}
          models={await listModels(context.db, query.slice(0, 120))}
          query={query}
        />,
      )
    },

    async synonyms(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canEditSynonyms(actor)) return forbidden(context)
      const text = writeSynonyms(await listSynonyms(context.db))
      return context.render(
        <SynonymsPage
          viewer={viewerOf(context)}
          csrfToken={getCsrfToken(context)}
          text={text}
          before={text}
        />,
      )
    },

    async saveSynonyms(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canEditSynonyms(actor)) return forbidden(context)
      const { db, formData, session } = context
      const text = formValue(formData, 'groupes')
      const before = formValue(formData, 'avant')
      const refuse = (error: string, before: string) =>
        context.render(
          <SynonymsPage
            viewer={viewerOf(context)}
            csrfToken={getCsrfToken(context)}
            text={text}
            before={before}
            error={error}
          />,
          { status: 400 },
        )
      const parsed = parseSynonyms(text)
      if ('error' in parsed) return refuse(parsed.error, before)
      const changed = await db.transaction(async (tx) => {
        // Someone else saved meanwhile: this list would undo theirs.
        await lockSynonyms(tx)
        const current = writeSynonyms(await listSynonyms(tx))
        if (!sameText(before, current)) return current
        await saveSynonyms(tx, parsed.groups)
        await logAction(tx, {
          actorId: actor.id,
          action: 'synonyms.changed',
          entity: 'platform',
          entityId: 'synonyms',
          payload: { count: parsed.groups.length },
        })
        return null
      })
      if (changed !== null) {
        return refuse(
          'La liste a changé entre-temps. Vérifiez la vôtre, puis enregistrez à nouveau.',
          changed,
        )
      }
      session.flash('notice', 'Synonymes enregistrés.')
      return redirect(routes.admin.catalogue.synonyms.href(), 303)
    },

    async show(context) {
      const loaded = await load(context, context.params.modelId)
      if (loaded instanceof Response) return loaded
      return renderEdit(context, loaded.model)
    },

    async save(context) {
      const loaded = await load(context, context.params.modelId)
      if (loaded instanceof Response) return loaded
      const { actor, model } = loaded
      const { db, formData, session } = context
      const values = Object.fromEntries(fieldNames.map((name) => [name, formValue(formData, name)]))
      const categoryIds = new Set((await listCategories(db)).map((c) => c.id))
      const parsed = parseModel(values, categoryIds)
      if ('errors' in parsed) return renderEdit(context, model, { values, errors: parsed.errors })
      const { changes } = parsed
      if (await modelIdentityTaken(db, model.id, changes.brand, changes.model)) {
        return renderEdit(context, model, {
          values,
          errors: {
            model: 'Un autre modèle porte déjà cette marque et ce nom : fusionnez plutôt les deux.',
          },
        })
      }
      await db.transaction(async (tx) => {
        await updateModel(tx, model.id, changes, actor.id)
        await logAction(tx, {
          actorId: actor.id,
          action: 'model.validated',
          entity: 'model',
          entityId: model.id,
        })
      })
      session.flash('notice', `Fiche « ${modelName(changes)} » enregistrée et validée.`)
      return redirect(routes.admin.catalogue.show.href({ modelId: model.id }), 303)
    },

    async merge(context) {
      const loaded = await load(context, context.params.modelId)
      if (loaded instanceof Response) return loaded
      const { actor, model } = loaded
      const { db, formData, session } = context
      const intoId = formValue(formData, 'into')
      const into = isUuid(intoId) ? await findModel(db, intoId) : null
      if (into === null || into.status === 'merged' || into.id === model.id) {
        session.flash('refusal', 'Choisissez le modèle dans lequel fusionner.')
        return redirect(routes.admin.catalogue.show.href({ modelId: model.id }), 303)
      }
      const moved = await db.transaction(async (tx) => {
        const count = await mergeModel(tx, model.id, into.id, actor.id)
        await logAction(tx, {
          actorId: actor.id,
          action: 'model.merged',
          entity: 'model',
          entityId: model.id,
          payload: { into: into.id, items: count },
        })
        return count
      })
      session.flash(
        'notice',
        `« ${modelName(model)} » fusionné dans « ${modelName(into)} » : ${moved} objet${moved > 1 ? 's' : ''} rattaché${moved > 1 ? 's' : ''}.`,
      )
      return redirect(routes.admin.catalogue.show.href({ modelId: into.id }), 303)
    },
  },
})
