import type { Handle } from 'remix/component'

import type { ScannedPiece } from '../../data/piece-codes.ts'
import { formatPieceCode } from '../../qr/qr.ts'
import { routes } from '../../routes.ts'
import { archiveReasonLabels, conditionLabels } from '../../ui/labels.ts'
import { Layout, type Viewer } from '../../ui/layout.tsx'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' })

/** Props of a scanned piece's page. */
export interface PiecePageProps {
  viewer: Viewer
  piece: ScannedPiece
  item: { id: string; name: string; ref: string | null }
  /** The pieces page, for those who may change the item. */
  piecesHref?: string
}

/** What a QR label leads to (US-1.1.3): which piece this is, where it belongs, its state. */
export function PiecePage(handle: Handle<PiecePageProps>) {
  return () => {
    const { viewer, piece, item, piecesHref } = handle.props
    const itemHref = routes.items.show.href({ itemId: item.id })
    const reason = piece.retireReason as keyof typeof archiveReasonLabels | null
    return (
      <Layout title={piece.label ?? item.name} viewer={viewer} back={itemHref}>
        <p class="status">Exemplaire de</p>
        <h1>
          <a href={itemHref}>{item.name}</a>
        </h1>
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
        <p class="actions">
          <a class="button" href={itemHref}>
            Voir l’objet
          </a>
          {piecesHref ? (
            <a class="button secondary" href={piecesHref}>
              Gérer les exemplaires
            </a>
          ) : null}
        </p>
      </Layout>
    )
  }
}
