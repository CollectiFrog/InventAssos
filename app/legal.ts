// Who publishes and hosts AssoMatos (US-1.0.1), as Collecti'Frog's own legal notice says it on
// collecti-frog.fr (read on 2026-12-16). Changes when the association's details change.

/** The publisher: the association that runs the platform and is its data controller. */
export const publisher = {
  name: "Collecti'Frog",
  form: 'Association loi 1901',
  address: '56 avenue du Général de Gaulle, 35131 Chartres-de-Bretagne',
  rna: 'W353025361',
  journalOfficiel: 'Publication au Journal officiel : 12 août 2025, annonce n° 768',
  email: 'contact@collecti-frog.fr',
  // The association has no line of its own: a member's mobile, given for this (2026-12-20).
  phone: '06 62 59 32 04',
  director: 'Romain Henry (président)',
  website: 'https://collecti-frog.fr',
} as const

/** The host: a volunteer of the association, privately, as on collecti-frog.fr. */
export const host = {
  name: 'Tristan Perrault',
  address: '56 avenue du Général de Gaulle, 35131 Chartres-de-Bretagne',
  phone: '06 62 59 32 04',
} as const

/** Where people write about their personal data, members or not (GDPR art. 13). */
export const privacyContact = publisher.email

/** Date the privacy policy and the terms were last changed, shown on both pages. */
export const legalUpdatedOn = '22 décembre 2026'

/** Youngest age allowed to sign up (US-1.0.2, decided on 2026-12-16). */
export const minimumAge = 15

/**
 * An important change of the policy or the terms, announced on the home page after sign-in until
 * `until` (the policy promises it). Null when there is none.
 */
export const legalNews: { text: string; until: string } | null = {
  text: 'Nouveau : vous pouvez partager votre matériel avec d’autres collectifs ou toute la plateforme. Rien ne change sans votre choix.',
  until: '2027-02-28',
}
