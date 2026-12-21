// French labels for values stored in English in the database.

import type { ReportReason, ReportTarget } from '../data/reports.ts'
import type { ArchiveReason, ItemCondition } from '../data/tables.ts'

/** How an item's condition reads in the interface. */
export const conditionLabels: Record<ItemCondition, string> = {
  new: 'Neuf',
  good: 'Bon état',
  worn: 'Usé',
  repair: 'À réparer',
  broken: 'Hors service',
}

/** Why an item was archived, as shown in the interface. */
export const archiveReasonLabels: Record<ArchiveReason, string> = {
  sold: 'Vendu',
  lost: 'Perdu',
  broken: 'Cassé',
  other: 'Autre raison',
  moderated: 'Retiré par la modération',
}

/** Who sees a person's own equipment (US-1.3.3), as Mon compte offers it. */
export const personalVisibilityLabels = {
  private: 'Moi seulement',
  collectifs: 'Les membres de mes collectifs',
  public: 'Tous les membres de la plateforme (sans le lieu)',
} as const

/** Who sees a collectif's equipment (US-1.3.1, US-1.3.2). */
export const collectifSharingLabels = {
  members: 'Les membres du collectif seulement',
  partners: 'Les membres et les collectifs partenaires choisis',
  public: 'Tous les membres de la plateforme',
} as const

/** A catalogue model's state (US-1.2.3). */
export const modelStatusLabels = {
  proposed: 'Proposé',
  validated: 'Validé',
  merged: 'Fusionné',
} as const

/** What a report is about (US-1.0.8). */
export const reportTargetLabels: Record<ReportTarget, string> = {
  item: 'L’objet',
  photo: 'La photo',
  other: 'Une page',
}

/** Why something is reported, as the form offers it. */
export const reportReasonLabels: Record<ReportReason, string> = {
  image: 'On me reconnaît sur la photo',
  personal_data: 'Des données personnelles y figurent',
  illegal: 'Contenu illégal ou injurieux',
  other: 'Autre raison',
}

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

/** "1 234,50 €". */
export function formatEuros(value: number | string): string {
  return euros.format(Number(value))
}
