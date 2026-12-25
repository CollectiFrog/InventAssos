import type { Handle } from 'remix/component'

import type { HistoryEntry } from '../../data/audit-log.ts'
import { archiveReasonLabels, conditionLabels } from '../../ui/labels.ts'

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Paris',
})

const fieldLabels: Record<string, string> = {
  name: 'nom',
  category_id: 'catégorie',
  quantity: 'quantité',
  brand: 'marque',
  model: 'modèle',
  serial_number: 'numéro de série',
  ref: 'référence',
  condition: 'état',
  replacement_value: 'valeur à neuf',
  // Entries logged before migration 0020 name the former column.
  estimated_value: 'valeur estimée',
  description: 'description',
  stock: 'répartition des exemplaires',
}

function place(name: string | null | undefined): string {
  return name ? `« ${name} »` : 'un lieu supprimé'
}

/** « 1 exemplaire déplacé », « 3 exemplaires déplacés ». */
function pieces(count: unknown, participle: string): string {
  const s = Number(count) > 1 ? 's' : ''
  return `${Number(count)} exemplaire${s} ${participle}${s}`
}

/** French sentence for one history line. */
export function describe(entry: HistoryEntry): string {
  const p = entry.payload
  switch (entry.action) {
    case 'item.created':
      return p.importId
        ? `Ajouté par un import dans ${place(entry.locationNames.locationId)}`
        : `Ajouté dans ${place(entry.locationNames.locationId)}`
    case 'item.updated': {
      const fields = String(p.fields ?? '')
        .split(',')
        .filter(Boolean)
        .map((field) => fieldLabels[field] ?? field)
      return `Modifié (${fields.join(', ')})`
    }
    case 'item.moved':
      return `Déplacé de ${place(entry.locationNames.fromLocationId)} vers ${place(entry.locationNames.toLocationId)}`
    case 'item.archived': {
      const reason = archiveReasonLabels[p.reason as keyof typeof archiveReasonLabels]
      return `Archivé${reason ? ` (${reason.toLowerCase()})` : ''}`
    }
    case 'item.pieces_added':
      return `${pieces(p.count, 'ajouté')} à ${place(entry.locationNames.toLocationId)}`
    case 'item.pieces_moved':
      return `${pieces(p.count, 'déplacé')} de ${place(entry.locationNames.fromLocationId)} vers ${place(entry.locationNames.toLocationId)}`
    case 'item.piece_labelled':
      return 'Un exemplaire étiqueté'
    case 'item.piece_unlabelled':
      return 'Étiquette d’un exemplaire retirée'
    case 'item.pieces_removed': {
      const reason = archiveReasonLabels[p.reason as keyof typeof archiveReasonLabels]
      return `${pieces(p.count, 'retiré')}${reason ? ` (${reason.toLowerCase()})` : ''}`
    }
    case 'condition.reported': {
      const condition = conditionLabels[p.condition as keyof typeof conditionLabels]
      return `${pieces(p.count, 'noté')} « ${condition ?? 'état non précisé'} »`
    }
    case 'photo.added':
      return 'Photo ajoutée'
    case 'photo.replaced':
      return 'Photo remplacée'
    case 'photo.removed':
      return 'Photo retirée'
    default:
      return entry.action
  }
}

/** The history of an item, oldest first (US-0.5.6). */
export function ItemHistory(handle: Handle<{ entries: HistoryEntry[] }>) {
  return () => (
    <section>
      <h2>Historique</h2>
      {handle.props.entries.length === 0 ? (
        <p>Aucun événement enregistré.</p>
      ) : (
        <ol class="history">
          {handle.props.entries.map((entry, index) => (
            <li key={String(index)}>
              <time datetime={entry.at.toISOString()}>{dateFormat.format(entry.at)}</time> —{' '}
              {describe(entry)}
              <span class="status"> par {entry.actorName ?? 'un compte supprimé'}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
