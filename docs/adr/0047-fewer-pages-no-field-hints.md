---
title: "0047: No home page, one way out of the inventory, no field hints"
description: One lands on Rechercher; Mon matériel is what is mine, then what I keep; archiving and deleting share a page; a field has a label, never a hint.
---

| Status   | Date       | Deciders    |
|----------|------------|-------------|
| Accepted | 2026-12-23 | maintainers |

Supersedes in part [0019](../0019-interface-conventions/) and [0022](../0022-sidebar-navigation-on-computers/)
(Accueil as an entry), [0031](../0031-icon-actions-and-fewer-frames/) (hints on hover) and
[0033](../0033-administration-in-the-navigation/) (the pending requests on the home page). Their other rules stand.

## Context

The interface audit of December 2026 left four choices to the maintainers. The home page repeated
Rechercher and Collectifs. Mon matériel listed what is stored at my places in its list, and what I own in
its agenda. Archiving and deleting were two pages, each explaining the other. Thirty-one field hints
showed on hover, so nobody could read them on a phone.

## Decision

- **No home page.** Signed in, `/` leads to Rechercher. The phone's fourth entry becomes Mon compte. The
  number of requests waiting shows on Administration. Visitors keep the landing page (ADR 0039).
- **Mon matériel** lists what is mine wherever it is, then what I keep for others, with whom it
  belongs to. The agenda stays about what is mine.
- **« Retirer de l'inventaire »** is one page. Archiving, with a reason, is the normal way out;
  deleting for good is apart, in red, confirmed, for an entry made by mistake. Who may do which does
  not change.
- **No field hint**, under a field or behind an icon. A label says enough; an error says the rest. A
  hint comes back only one at a time, with the maintainer's explicit approval. Two texts are not hints and
  stay: who receives a message and its sender's address, and who handles a report (GDPR, article 13).
- **An error shows once**, under its field; the page opens on the first one. No summary above the form.

## Alternatives

| Option                                | Pros                          | Cons                                       | Why not                          |
|---------------------------------------|-------------------------------|--------------------------------------------|----------------------------------|
| Keep the home page, lighter           | a place for news and requests | one more entry, a page crossed not used    | its parts have a better place, the recent items were not missed |
| Mon matériel: only what is mine       | simplest                      | what I keep for a collectif is only in Lieux | keeping others' equipment is common |
| Keep archiving and deleting apart     | nothing to learn again        | two pages that explain each other          | the choice is one question: why? |
| Useful hints only, shown under fields | says who sees an address      | text comes back by itself over time        | the maintainer decides each one  |

## Consequences

- Fewer pages and texts to maintain. A field that needs explaining needs a better label.
- A test fails if a hint comes back.
- Old addresses keep working: `/` redirects, `/materiel/:id/supprimer` leads to the page.
