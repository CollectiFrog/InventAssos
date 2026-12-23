// « Retirer de l'inventaire » (US-1.6.2, ADR 0047): one page for the two ways out. Archiving keeps the
// item's page and history; deleting is for an entry made by mistake. Each has its own POST route.
import type { Handle } from 'remix/component'
import { getCsrfToken } from 'remix/middleware/csrf'

import { hasDeletionRequest } from '../../../data/deletion-requests.ts'
import { findItemDetails, type ItemDetails } from '../../../data/items.ts'
import { type ArchiveReason, ownerArchiveReasons } from '../../../data/tables.ts'
import type { CurrentUser } from '../../../middleware/current-user.ts'
import type { AppContext } from '../../../middleware/index.ts'
import {
  canChangeItem,
  canDeleteItem,
  canModerateItem,
  canRequestItemDeletion,
  canSeeItem,
  deletesAsPlatform,
  isActiveStaff,
} from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import {
  CsrfField,
  ErrorSummary,
  type FieldErrors,
  hasErrors,
  TextArea,
} from '../../../ui/form.tsx'
import { archiveReasonLabels } from '../../../ui/labels.ts'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { itemOwnerAccount } from '../../account-target.ts'
import { forbidden, notFound, requireUser } from '../../guards.tsx'
import { viewerOf } from '../../viewer.ts'

/** Longest message the platform sends the owner. */
export const maxMessage = 1000

/** What the actor may do to take an item out of the inventory. */
export interface Withdrawal {
  actor: CurrentUser
  item: ItemDetails
  /** The reasons they may archive it for: the owner's, the moderation's, both, or none. */
  reasons: ArchiveReason[]
  /** Whether they may delete it for good, and whether they do so for the platform. */
  deletes: boolean
  asPlatform: boolean
  /** A member of its collectif, who asks its responsibles instead (US-0.8.10). */
  asks: boolean
}

/** Loads the item with what the actor may do to it, or the answer to send instead. */
export async function loadWithdrawal(
  context: AppContext,
  itemId: string,
): Promise<Withdrawal | Response> {
  const actor = requireUser(context)
  if (actor instanceof Response) return actor
  const item = await findItemDetails(context.db, itemId)
  // An archived item stays reachable by whoever may delete it (US-0.8.9).
  if (item === null || !canSeeItem(actor, item)) return notFound(context)
  const owner = await itemOwnerAccount(context.db, item, context.settings.adminEmails)
  const reasons: ArchiveReason[] = item.archived_at
    ? []
    : [
        ...(canChangeItem(actor, item) ? ownerArchiveReasons : []),
        ...(canModerateItem(actor, item, owner) ? (['moderated'] as const) : []),
      ]
  const deletes = canDeleteItem(actor, item, owner)
  const asks = canRequestItemDeletion(actor, item)
  if (reasons.length === 0 && !deletes && !asks) {
    return item.archived_at && !isActiveStaff(actor) ? notFound(context) : forbidden(context)
  }
  return { actor, item, reasons, deletes, asPlatform: deletesAsPlatform(actor, item), asks }
}

interface WithdrawPageProps extends Withdrawal {
  viewer: Viewer
  csrfToken: string
  /** Its deletion was already asked for. */
  asked: boolean
  values: { reason?: string; message?: string }
  errors: FieldErrors
  /** The deletion was refused: its part stays open. */
  deleting: boolean
}

/** Why first, then deleting for good, folded and in red. One form: the message serves both. */
function WithdrawPage(handle: Handle<WithdrawPageProps>) {
  return () => {
    const { viewer, csrfToken, item, reasons, deletes, asPlatform, asks, asked } = handle.props
    const { values, errors, deleting } = handle.props
    const href = { itemId: item.id }
    const moderates = reasons.includes('moderated')
    const chosen = values.reason ?? (reasons.length === 1 ? reasons[0] : undefined)
    const archives = reasons.length > 0
    return (
      <Layout
        title={`Retirer ${item.name}`}
        invalid={hasErrors(errors)}
        viewer={viewer}
        back={routes.items.show.href(href)}
      >
        <h1>Retirer « {item.name} » de l’inventaire</h1>
        <ErrorSummary errors={errors} />
        <form
          method="post"
          action={(archives ? routes.items.archive : routes.items.remove).action.href(href)}
          class="stack"
        >
          <CsrfField token={csrfToken} />
          {archives ? (
            <fieldset class={errors.reason ? 'field field-invalid' : 'field'} id="field-reason">
              <legend>Pourquoi ?</legend>
              {reasons.map((reason) => (
                <label class="check">
                  <input
                    type="radio"
                    name="reason"
                    value={reason}
                    checked={reason === chosen}
                    required
                    aria-describedby={errors.reason ? 'field-reason-error' : undefined}
                  />
                  {archiveReasonLabels[reason]}
                </label>
              ))}
              {errors.reason ? (
                <p class="error" id="field-reason-error">
                  {errors.reason}
                </p>
              ) : null}
            </fieldset>
          ) : null}
          {moderates || asPlatform ? (
            <TextArea
              name="message"
              label="Message au propriétaire"
              value={values.message}
              error={errors.message}
              required={reasons.every((reason) => reason === 'moderated')}
              maxLength={maxMessage}
            />
          ) : null}
          {archives ? (
            <>
              <p>Sa page et son historique sont gardés.</p>
              <div class="actions">
                <button type="submit" class="danger">
                  Retirer
                </button>
                <a class="button secondary" href={routes.items.show.href(href)}>
                  Annuler
                </a>
              </div>
            </>
          ) : null}
          {deletes ? (
            <details class="confirm" open={deleting || !archives}>
              <summary>Saisi par erreur ? Supprimer définitivement</summary>
              <div class="confirm-body">
                <p>L’objet et son historique disparaissent.</p>
                {/* No reason to choose here: the server checks the message when there must be one. */}
                <button
                  type="submit"
                  class="danger"
                  formAction={routes.items.remove.action.href(href)}
                  formNoValidate
                >
                  Supprimer définitivement
                </button>
              </div>
            </details>
          ) : asked ? (
            <p class="status">Suppression déjà demandée aux responsables.</p>
          ) : asks ? (
            <details class="confirm" open={!archives}>
              <summary>Saisi par erreur ? Demander la suppression</summary>
              <div class="confirm-body">
                <p>Un responsable du collectif décidera.</p>
                <button
                  type="submit"
                  class="danger"
                  formAction={routes.items.requestDeletion.href(href)}
                  formNoValidate
                >
                  Envoyer la demande
                </button>
              </div>
            </details>
          ) : null}
        </form>
      </Layout>
    )
  }
}

/** Renders the page, or again with what was refused. */
export async function renderWithdrawal(
  context: AppContext,
  withdrawal: Withdrawal,
  refused?: { values: WithdrawPageProps['values']; errors: FieldErrors; deleting?: boolean },
): Promise<Response> {
  return context.render(
    <WithdrawPage
      {...withdrawal}
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      asked={withdrawal.asks && (await hasDeletionRequest(context.db, withdrawal.item.id))}
      values={refused?.values ?? {}}
      errors={refused?.errors ?? {}}
      deleting={refused?.deleting ?? false}
    />,
    { status: refused ? 400 : 200 },
  )
}
