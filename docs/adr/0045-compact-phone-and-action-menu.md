---
title: "0045: Compact phone screens and one « ⋯ » menu"
description: On phones, controls look 32 px and are tapped at 44; the agenda goes further; actions on an object gather in a « ⋯ » menu; no footer once signed in.
---

| Status   | Date       | Deciders    |
|----------|------------|-------------|
| Accepted | 2026-12-22 | maintainers |

Supersedes in part [0019](../0019-interface-conventions/) (every phone control 44 px tall),
[0031](../0031-icon-actions-and-fewer-frames/) (an object's actions as a row of icons) and
[0032](../0032-linear-style-design-system/) (control sizes on phones). Their other rules stand.

## Context

An audit of the phone version (December 2026) found screens half filled with controls: a collectif
showed five items at once, an item's pieces started under the first screen, a lot's page opened on
three forms, Mon compte explained itself in paragraphs. Three densities were compared on eight pages, on real data. The maintainers chose
« compact » for every page, « very compact » for the agenda, and a menu for what is done rarely.

## Decision

- **What is seen shrinks, what is tapped does not.** Under 720 px a button looks 32 px tall and its
  `::after` brings its tap area to 44 px; gaps of 12 px keep two areas from crossing. Fields are
  40 px. Text sizes do not change.
- **The top bar keeps its full size**, 61 px, the same on every page that has one.
- **The agenda is the exception**: rows of 32 px, the bar or the name filling the whole row. Above
  the 24 px of WCAG 2.5.8 (AA), under the 44 px of 2.5.5 (AAA).
- **These rules live in `public/phone.css`**, loaded under 720 px only; sizes come from
  `public/tokens.css`. Same pages, same markup: still one interface.
- **One « ⋯ » per object** (`ActionMenu`, `app/ui/action-menu.tsx`), on every width: at the end of
  the « Retour » or breadcrumb line for the page's object, at the end of the row for a member or a
  piece. Links and one-button forms; the destructive one last, in red, confirmed in place. The most
  frequent action of a page (add, move everything) stays visible.
- **A form that is rarely used is not on the page**: the menu opens it by URL (`?action=` on a lot,
  `?regler=partage` on an item), so no script is needed ([0015](../0015-server-rendered-html/)).
- **On a phone the search shows one closed « Filtrer et trier »**, whose native lists (category,
  collectif, city, sort, view) apply together. Computers keep the filter menus. The lists belong to
  the search form on every width: they also carry the current choices into a new search.
- **No footer on a phone once signed in**: the legal pages are at the end of Mon compte, one tap
  from every page. Visitors keep the footer.
- **Few words.** A setting is a name, a value, a button. An explanation goes to the user guide or the
  privacy policy; it stays on the page only when the choice cannot be understood without it, and
  then inside the choice itself (« Tous les membres (mon nom, photos, ville) »).
- **The same words everywhere**: « Appartient à » and « Lieu », for an item, a piece, a lot, a place.

## Alternatives

| Option | Pros | Cons | Why not |
|--------|------|------|---------|
| Keep 44 px visible controls | simplest rule | five rows on a screen | what the audit found |
| Very compact everywhere (28 px seen, 36 tapped) | two more rows on a screen | misses with a thumb, or with gloves in a storage room | kept for the agenda only |
| Every choice of the filters as links | one tap each | a tall panel, mostly empty | tried on screen, refused |
| Icons in the page, fewer of them | no menu to open | names stay hidden on a phone | a menu gives words |

## Consequences

- One more tap for « Modifier » and « Archiver ».
- A filter takes two taps and « Appliquer » on a phone; several filters take one page load.
- New buttons need no work: the tap area comes from `phone.css`. Two buttons closer than 12 px do.
