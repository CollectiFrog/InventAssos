---
title: "0048: The item page is its own form"
description: Editing turns an item's facts into fields in place; adding is the same page, empty; the pieces list alone says how many, where and in which state.
---

| Status   | Date       | Deciders    |
|----------|------------|-------------|
| Accepted | 2026-12-23 | maintainers |

Supersedes in part [0032](../0032-linear-style-design-system/) (item forms as one 560 px column with a sticky
footer). Completes [0040](../0040-target-data-model/) and [0045](../0045-compact-phone-and-action-menu/).

## Context

Editing an item opened another page: one narrow column, twelve fields, 1160 px high, half of the window
empty. It asked for a quantity and a condition that the pieces list also manages, per place, so the two could
contradict each other. Moving everything was a page for one field. The add form showed sixteen fields,
six of them for cases that are rare.

## Decision

- **Edit in place.** `?modifier=fiche` on the item page shows its facts as fields, on the same lines; nothing
  else moves. `/modifier` leads there; a refused form is the item page, answered 400.
- **The pieces list alone** says how many pieces, where and in which state. The sheet no longer holds the
  quantity nor the condition; it keeps the serial number of an item with one piece. « + Exemplaires » adds
  pieces and « Tout déplacer » moves them, both above the list (`?action=ajouter|tout-deplacer`).
- **Opening a pieces form while editing saves the sheet first** (`suite`), so nothing typed is lost.
- **Adding is the same page, empty**, with its first pieces and its photo. The fields of a new place or of another
  person show once that choice is made, in CSS (`:has()`). « Ajouter et continuer » starts the next item with
  the same place, owner and category; the e-mail of another person is typed again, never put in a URL.
- **`*` marks a field to fill in**; « (facultatif) » is gone. The submit button **looks** greyed while
  one is missing (`:invalid`), but still answers: a click leads to the missing field.

## Alternatives

| Option                                     | Pros                    | Cons                                        | Why not                                   |
|--------------------------------------------|-------------------------|---------------------------------------------|-------------------------------------------|
| A denser edit page, two columns            | small change            | still another page, and two quantities      | the page to leave was the problem         |
| A form per block, each with its button     | short forms             | many buttons, several saves                 | one sheet, one save                       |
| A button truly disabled until valid        | clear                   | needs JavaScript; says nothing of what is missing, and is skipped by the keyboard | ADR 0015 and WCAG |

## Consequences

- Two pages fewer, 355 px of form instead of 1163 on a computer.
- An old browser without `:has()` shows every field and a normal button; the server checks the rest.
- No live preview of a chosen photo: it shows once saved.
- Data modules still take a quantity and a condition with the fields: imports use them.
