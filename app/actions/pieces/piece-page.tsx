import type { Handle } from 'remix/component'

import type { ScannedPiece } from '../../data/piece-codes.ts'
import { formatPieceCode } from '../../qr/qr.ts'
import { routes } from '../../routes.ts'
import { archiveReasonLabels, conditionLabels } from '../../ui/labels.ts'
import { Layout, type Viewer } from '../../ui/layout.tsx'
import { type PieceChoices, PieceForm, type PieceFormState } from '../items/pieces/piece-form.tsx'
import { actionLabel, type PieceAction, type PieceRow } from '../items/pieces/rows.ts'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' })

/** Props of a scanned piece's page. */
export interface PiecePageProps {
  viewer: Viewer
  piece: ScannedPiece
  item: { id: string; name: string; ref: string | null }
  row: PieceRow
  /** What the viewer may do with it: nothing for those who only see the item. */
  actions: PieceAction[]
  /** The form asked for. */
  open?: PieceFormState & { action: PieceAction; choices: PieceChoices }
  notice?: string
}

/**
 * What a QR label leads to (US-1.1.3): which piece this is, where it belongs, its state; and, for
 * those who manage it, saying on the spot where it is now or that it is damaged.
 */
export function PiecePage(handle: Handle<PiecePageProps>) {
  return () => {
    const { viewer, piece, item, row, actions, open, notice } = handle.props
    const here = routes.pieces.show.href({ code: piece.code })
    const itemHref = routes.items.show.href({ itemId: item.id })
    const reason = piece.retireReason as keyof typeof archiveReasonLabels | null
    return (
      <Layout title={piece.label ?? item.name} viewer={viewer} back={itemHref}>
        <p class="status">Exemplaire de</p>
        <h1>
          <a href={itemHref}>{item.name}</a>
        </h1>
        {notice ? (
          <p class="notice notice-success" role="status">
            {notice}
          </p>
        ) : null}
        {piece.retiredAt ? (
          <p class="notice">
            Retiré le {dateFormat.format(piece.retiredAt)}
            {reason && archiveReasonLabels[reason]
              ? ` : ${archiveReasonLabels[reason].toLowerCase()}`
              : ''}
            . Il ne fait plus partie de l’inventaire.
          </p>
        ) : null}
        <dl class="facts">
          <dt>Étiquette</dt>
          <dd>{piece.label ?? 'sans étiquette'}</dd>
          <dt>Code</dt>
          <dd class="piece-code">{formatPieceCode(piece.code)}</dd>
          {item.ref ? (
            <>
              <dt>Référence de l’objet</dt>
              <dd>{item.ref}</dd>
            </>
          ) : null}
          {piece.serialNumber ? (
            <>
              <dt>N° de série</dt>
              <dd>{piece.serialNumber}</dd>
            </>
          ) : null}
          <dt>Rangé à</dt>
          <dd>
            <a href={routes.locations.show.href({ locationId: piece.location.id })}>
              {piece.location.name}
            </a>
            {piece.location.city ? ` · ${piece.location.city}` : ''}
          </dd>
          <dt>État</dt>
          <dd>{piece.condition ? conditionLabels[piece.condition] : 'non précisé'}</dd>
          {piece.kit ? (
            <>
              <dt>Lot</dt>
              <dd>
                <a href={routes.kits.show.href({ kitId: piece.kit.id })}>{piece.kit.label}</a>
              </dd>
            </>
          ) : null}
        </dl>
        {open ? (
          <PieceForm
            row={row}
            action={open.action}
            choices={open.choices}
            errors={open.errors}
            values={open.values}
            postTo={routes.pieces.act.href({ code: piece.code })}
            cancelHref={here}
          />
        ) : actions.length > 0 ? (
          <p class="actions">
            {actions.map((action) => (
              <a class="button secondary" href={`${here}?action=${action}#exemplaire`}>
                {actionLabel(action, row)}
              </a>
            ))}
          </p>
        ) : null}
        <p>
          <a href={itemHref}>Voir l’objet</a>
        </p>
      </Layout>
    )
  }
}
