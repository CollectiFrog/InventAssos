import type { Handle } from 'remix/component'

import { maxLabels, type PieceLabel } from '../../data/piece-codes.ts'
import { drawQr, formatPieceCode } from '../../qr/qr.ts'
import { Layout, type Viewer } from '../../ui/layout.tsx'

/** Props of a QR label sheet. */
export interface LabelsPageProps {
  viewer: Viewer
  /** « Projecteur », « Local C »: what the sheet is for. */
  title: string
  back: string
  labels: PieceLabel[]
  /** Each label's QR target: the app's address of the piece. */
  urlOf: (code: string) => string
  onlyNew: boolean
  /** The same sheet with all pieces, or with the new ones only. */
  allHref: string
  newHref: string
}

/** One label: QR code, item, piece label or reference, code (US-1.1.2). */
function Label(handle: Handle<{ label: PieceLabel; url: string }>) {
  return () => {
    const { label, url } = handle.props
    const qr = drawQr(url)
    return (
      <li class="piece-label">
        <svg
          class="piece-qr"
          viewBox={`0 0 ${qr.size} ${qr.size}`}
          role="img"
          aria-label={`Code QR de ${label.itemName}`}
          shape-rendering="crispEdges"
        >
          <path d={qr.path} />
        </svg>
        <span class="piece-label-text">
          <strong>{label.itemName}</strong>
          {(label.label ?? label.itemRef) ? <span>{label.label ?? label.itemRef}</span> : null}
          <span class="piece-code">{formatPieceCode(label.code)}</span>
        </span>
      </li>
    )
  }
}

/**
 * A sheet of QR labels to print (US-1.1.2): A4, 3 × 7 labels of 63.5 × 38.1 mm (Avery L7160 and
 * its equivalents). The browser prints it; the page needs no script.
 */
export function LabelsPage(handle: Handle<LabelsPageProps>) {
  return () => {
    const { viewer, title, back, labels, urlOf, onlyNew, allHref, newHref } = handle.props
    const shown = labels.slice(0, maxLabels)
    const printedBefore = shown.filter((label) => label.printed).length
    return (
      <Layout title={`Étiquettes QR · ${title}`} viewer={viewer} back={back}>
        <div class="labels-intro">
          <h1>Étiquettes QR · {title}</h1>
          <p>
            Un code par exemplaire. Imprimez cette page (Ctrl + P, ou Partager › Imprimer sur un
            téléphone) sur une planche A4 de 21 étiquettes de 63,5 × 38,1 mm, à 100 %, sans marges
            ajoutées. Collez chaque étiquette sur l’exemplaire qui porte son nom ou son code.
          </p>
          <p>
            Un exemplaire dont l’étiquette a été imprimée n’est plus supprimé quand vous baissez une
            quantité : il est retiré, et son code reste valable.
          </p>
          <p class="actions">
            {onlyNew ? (
              <a href={allHref}>Toutes les étiquettes</a>
            ) : (
              <a href={newHref}>Seulement les exemplaires jamais imprimés</a>
            )}
          </p>
          {shown.length === 0 ? (
            <p>{onlyNew ? 'Toutes les étiquettes ont déjà été imprimées.' : 'Aucun exemplaire.'}</p>
          ) : (
            <p class="status">
              {shown.length} étiquette{shown.length > 1 ? 's' : ''}
              {printedBefore > 0
                ? `, dont ${printedBefore} déjà imprimée${printedBefore > 1 ? 's' : ''}`
                : ''}
              .
              {labels.length > maxLabels
                ? ` Les ${maxLabels} premières seulement : imprimez-les, puis revenez avec « Seulement les exemplaires jamais imprimés ».`
                : ''}
            </p>
          )}
        </div>
        {shown.length > 0 ? (
          <ul class="label-sheet" aria-label="Étiquettes à imprimer">
            {shown.map((label) => (
              <Label key={label.id} label={label} url={urlOf(label.code)} />
            ))}
          </ul>
        ) : null}
      </Layout>
    )
  }
}
