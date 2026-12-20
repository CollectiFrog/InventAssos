---
title: "0043: Sharing beyond collectifs, as a card without the place"
description: Owners open their equipment to partner collectifs or the whole platform; outsiders see a card, never the place, pieces or history. Supersedes 0021.
---

| Status   | Date       | Deciders    |
|----------|------------|-------------|
| Accepted | 2026-12-21 | maintainers |

Supersedes [0021](../0021-inventory-within-collectifs/).

## Context

Since V0.7 an inventory is seen only inside its collectifs (ADR 0021). V1.3 lets owners show
their equipment to others, so that collectifs find what they lack and lend it. Decided on
2026-12-20:

- private by default: nothing changes until an owner chooses;
- three levels for a collectif: its members only, members and chosen partner collectifs, or the
  whole platform; an item may keep its own setting;
- a person chooses for their own items: themself only, their collectifs (the default), or the
  whole platform;
- outsiders see a card: name, photo, category, condition, quantity, city, owner, « Écrire »;
  never the place, its notes, the pieces or the history.

The data model already holds what this needs (ADR 0040): `actors.default_visibility`, `shares`,
and, added now, `items.visibility`.

## Decision

- **Two access levels, kept apart.** `canSeeItem` stays the only gate to every full page (item,
  pieces, place, QR code, kit, history, export) and its rule is unchanged, except that a person's
  `private` item is no longer seen by their co-members. A new `canSeeSharedItem` opens the card
  only: the item page renders a reduced page, the search lists the item without its place, the
  contact form and the report form accept it. Nothing else reads it.
- **Effective visibility** = the item's own `visibility`, else its owner's `default_visibility`.
  `public` opens the card to every active account. An owner's inventory shared with partner
  collectifs (`shares`, `access = 'see'`, whole inventory) opens it to their members, unless the
  item's own visibility is set (an item set to « collectifs » stays with its owner's people).
- **Who chooses.** For a collectif: its responsibles, or an admin; a moderator never opens a
  collectif's inventory. For a person's items: the person. Every change is logged, IDs only.
- The SQL side of each rule lives with the other: `visibleIn` and `sharedIn` in
  `app/data/items.ts`, compared with the TypeScript rules by `items.visibility.test.ts`.

## Alternatives

| Option | Pros | Cons | Why not |
|--------|------|------|---------|
| One access level, everything a member sees | simple | the place and its notes, the pieces and the history would leave the collectif | decided: a card without the place |
| Share by default | more equipment visible at once | against data protection by default (GDPR art. 25); surprises collectifs | decided: private by default |
| Per-item shares to chosen collectifs | finer control | more screens, rarely needed at first | the table allows it later; not offered yet |

## Consequences

- AGENTS.md's « inventory stays within collectifs » rule becomes this ADR's: full pages follow
  `canSeeItem`, the card follows `canSeeSharedItem`.
- The privacy policy names the new recipients: partner collectifs and platform members, for what
  the owner opened, without the place.
- Booking (V1.5) will add the `borrow` access on the same `shares`.
