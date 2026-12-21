---
title: Item page and pieces page (study)
description: "Why the item page and its pieces page feel badly laid out on a computer, what tools do, and two options for each."
sidebar:
  order: 3
---

Study requested on 2026-12-20 after the maintainer added a photo to an item: on a computer, "the
photo is far too big, and the information blocks are badly laid out"; on the pieces page, "four
sections to move, record a condition, label or remove pieces is hard to understand; the table at
the top is good". Status: **chosen on 2026-12-21: option 1 for the item page, with changes, and a menu per row (A) to
manage pieces** (see "Chosen version"); not built yet. The look will be adjusted to the shared
Collecti'FROG UX the maintainer is preparing. The visual version, with screenshots of
today and mock-ups of each option, is the claude.ai page
<https://claude.ai/artifact/QwWtJ5SRCGzdnfoGY4rXCb>.

## What the pages do today

Checked in `app/actions/items/item-page.tsx`, `app/actions/items/pieces/controller.tsx`,
`app/data/units.ts` and `public/styles.css` (`.item-photo`, `.detail`, `.facts`), and on screenshots
of an item with 12 pieces: 6 in a Rennes location (2 of them labelled), 4 in a Chartres location,
2 in a kit, 1 of those to repair.

### Item page (`/materiel/:itemId`)

- The photo is the 1600 px variant in a `figure` up to 40rem wide, at its own ratio: a phone photo
  (portrait) is about 850 px high on a 1440 × 900 screen. The facts start under the fold.
- The side panel holds three lines (owner, location, pieces) and is about 230 px high; the space
  between the photo and the panel stays empty.
- The facts are one long two-column list (reference, category, brand, model, condition, value,
  then the model's specs).
- The pieces are behind a link in the side panel, « Exemplaires : 12 · où ils sont ».

### Pieces page (`/materiel/:itemId/exemplaires`)

- A table of groups (place, condition, kit, bulk count, labels), then **four full forms one under
  the other**, each about 360 px high: move, record a condition, label, remove. The page is about
  1,800 px high on a computer, 2,500 px on a phone.
- Each form starts with the same « which group » select, labelled three different ways (Depuis,
  Exemplaires, Exemplaire pris dans). The table already shows the groups, but you can't select one
  there.
- The forms only offer bulk pieces outside kits. A labelled piece (PAR-01) cannot be moved,
  reported or removed from this page or from its QR page (`app/actions/pieces/piece-page.tsx` has
  no form). Kit pieces move with their kit (US-0.11.3), but the page doesn't say so.
- On a phone the table does not collapse into cards, unlike the item lists (`.item-table`): each
  place name wraps over four or five lines.

### Code and specs disagree

1. **US-0.11.2** says "the item page shows each group (place, condition, kit) and the labelled
   pieces". The item page shows only a total and a link; the groups are on the pieces page.
2. **The item page states one location and one condition for all the pieces.** `stockJoin`
   (`app/data/units.ts`) takes the **most frequent** location and condition of the pieces
   (`mode()`). With 8 pieces in Rennes and 4 in Chartres the page says « rangé à Rennes »; with one
   piece to repair it says « État : Bon état ». Both are true of most pieces, but the page doesn't
   say "most".
3. **US-0.11.3** says moving pieces "replaces 'move an item'". The item page still has
   « Déplacer » (`moveItem`), which moves every piece outside kits. It is a useful "move everything"
   shortcut, but there are now two ways to move pieces, on two pages.

Lines 1 and 2 are confirmed on the screenshots; line 3 is read from the code (`moveItem` calls
`movePieces`).

## References

- **Bulk actions on a table.** Select rows, then act, with a contextual bar that lists only the
  actions valid for the selection; destructive actions alone in red
  ([NN/g](https://www.nngroup.com/videos/bulk-actions-design-guidelines/),
  [Elastic EUI](https://eui.elastic.co/docs/patterns/tables/table-selection/),
  [eBay Playbook](https://playbook.ebay.com/design-system/patterns/bulk-editing)). Showing the bar
  only once something is selected needs JavaScript; this app has none (ADR 0015).
- **Row actions.** Frequent actions as row buttons, the rest in a « … » menu
  ([UX World](https://medium.com/uxdworld/best-practices-for-providing-actions-in-data-tables-d629c6e73ab8)).
- **One thing per page / per row.** GOV.UK-style summary lists give each row its own « Modifier »
  and « Retirer » link, which opens a small page about that row only, and ask to confirm a removal
  ([GOV.UK summary list](https://design-system.service.gov.uk/components/summary-list/),
  [DWP add another thing](https://design-system.dwp.gov.uk/patterns/add-another-thing/how-it-works),
  [MOJ add to a list](https://design-patterns.service.justice.gov.uk/patterns/add-to-a-list)). It
  works without JavaScript, which fits ADR 0015.
- **Detail pages with a picture** (asset managers, shops): the picture is a thumbnail of fixed
  size next to the key facts, and opens large on demand; the side column holds "who and where".

## Options

### Item page

- **1. Photo beside the facts (recommended).** The photo in a square frame of 15rem (240 px), the
  whole photo visible (`object-fit: contain`), « Agrandir » opens the large variant; the facts two
  pairs per line beside it, then the description. Under them, the **pieces table** (place, condition,
  kit, number, labels) with « Gérer les exemplaires » and the QR labels. The side panel says who
  owns it, **every place with its count**, and the conditions (« 11 en bon état · 1 à réparer »).
  The page head drops « Déplacer » (it moves to the pieces page) and gives the summary
  « 12 exemplaires · 1 à réparer · à Collecti'Frog ».
- **2. Photo in the side panel.** Same content, but the photo heads the side panel at its width
  (~21rem) and the main column is text only. Calmer for items without a photo; the photo is a little
  larger, and further from the name.

Both fix the three problems (photo size, empty side panel, pieces hidden) and spec lines 1 and 2.
On a phone both become one column: photo (4:3), facts, pieces, then who and where.

### Pieces page

- **A. One action per row (recommended).** The table stays on top and becomes the way in. Labelled
  pieces get their own row, under their group. Each row ends with a « … » menu that lists only what
  applies: a bulk group offers Déplacer, Changer l'état, Étiqueter un exemplaire, then Retirer (in
  red); a labelled piece, the same without Étiqueter; a kit row links to its kit. Choosing an action
  reloads the page with the form **opened under that row** (`?groupe=…&action=deplacer`), with no
  group select left: « Combien (sur 4) », « Vers », « Déplacer 2 exemplaires », « Annuler ». No
  JavaScript: the menu is a `<details>`, like the filters. On a phone the table becomes cards
  (as `.item-table`).
- **B. One task at a time.** The table stays as it is; under it, « Que voulez-vous faire ? » is a
  segmented control (Déplacer · Changer l'état · Étiqueter · Retirer, as links `?action=`) and only
  that task's form shows, laid out on one line. Smallest change: it removes three of the four forms,
  but you still pick the group in a select.

A makes labelled pieces manageable, which needs new data functions in `app/data/units.ts` (move,
report and retire one piece by ID) and their permission tests. B is a template change only.

## Chosen version

Option 1, changed by the maintainer's review on 2026-12-21:

- **The photo is the link** to the large variant: no « Agrandir » link. Adding or changing the
  photo moves into the edit form (« Modifier »), which becomes the one place to change the item.
- **The icon actions (edit, archive, delete) share the « Retour » row**, on the right: the
  breadcrumb row on a computer; on a phone it saves a line above the photo.
- **No summary line under the title** (« 12 exemplaires · 1 à réparer · à Collecti'Frog ») and no
  « × 12 » in it: the pieces list and the panel already say it.
- **No side panel for those who manage the item**: « Appartient à » is the first fact; places and
  conditions are in the pieces list.
- **Pieces are managed on the item page**, in a full-width list with option A's row menus (the
  form opens under its row, `?groupe=…&action=…`). The pieces page (`/materiel/:itemId/exemplaires`)
  and « Gérer les exemplaires » go; « Étiquettes QR » heads the list (icon only on a phone).
- On a phone: one column; the photo 4:3, then facts, owner, and each piece row as a short card
  under its place (what it is, then « condition · × count », the « … » menu on the right).

## Duplicates removed

Found in `app/actions/items/item-page.tsx`, all five accepted on 2026-12-21:

1. « Appartient à » repeated the breadcrumb when a collectif owns the item: it becomes the first
   fact, and those who manage the item get no side panel; the sheet takes the full width.
2. The contact showed twice for someone who doesn't manage the item (Appeler · SMS · Écrire under
   the title, then the phone and the « Écrire à … » form in the panel): only the panel stays.
3. The place repeated on every row: the pieces list is grouped by place (place and count as a
   `rowgroup` heading, then bulk, labelled pieces and kit pieces).
4. The Lot column was nearly always « — »: the kit is a tag in the row, linking to the kit.
5. The photo page (`/materiel/:itemId/photo`) duplicated the edit form: it goes; « Signaler la
   photo » stays under the photo for those who don't manage the item.

### Seen by someone who doesn't manage the item

No icon actions, row menus or QR labels. The side panel is for contact only: « Appartient à », the
phone with SMS, then « Écrire à … ». « Signaler la photo » under the photo, « Signaler » under the
description. On a phone the contact comes before the pieces list: without the buttons under the
title, it is the shortest way to reach the owner.

## Managing pieces: use cases and three approaches

Requested on 2026-12-21: every piece must be movable, bulk, labelled or in a kit. Mock-ups of each
approach, in the chosen item page: <https://claude.ai/artifact/L5abfj8hxLKPDsDfevpMV4>.

Use cases (US-0.11.2 to US-0.11.6, and what the pieces, kit and QR pages do today):

- **Move**: part of a bulk group; one labelled piece; a whole kit; one piece out of a kit; a mix
  (2 bulk + PAR-01 + 1 kit piece) to one place after an event; everything.
- **Condition**: some bulk pieces, or one labelled piece, with a note.
- **Labels**: label a bulk piece; edit or remove a label; print QR labels for some pieces only.
- **Kits**: put pieces in a kit, or in a new one; take one out without moving it; open the kit.
- **Remove**: sold, lost, broken or entered by mistake, bulk or labelled.
- **On site**: scan a piece's QR code and say where it is now, or that it is damaged.

Today a labelled piece or a kit piece cannot be moved or removed alone from the pieces page, and the
kit page stacks five forms (add, take out, move, rename, dissolve) like the pieces page did.

- **A. A « … » menu per row (chosen)**, labelled and kit pieces included (« Déplacer tout le lot »,
  « Sortir du lot et déplacer »); the form opens under the row. Fastest for one row; a mix takes
  one action per row, and QR labels for some pieces are not possible.
- **B. Tick, then act (rejected)**: a checkbox per row, « combien, sur 4 » on bulk rows, and a
  bar (Déplacer, Changer l'état, Mettre dans un lot, Étiquettes QR, Retirer) that opens a short step
  page recapping the selection and warning when a piece leaves its kit. Covers every case with the
  same buttons; one more step for a single action. CSS `:has(:checked)` shows the quantity and the
  bar without JavaScript; a live count would need some.
- **C. Task first (rejected)**: a mode switch (Voir, Déplacer, État, Lots, Étiqueter, Retirer) changes the bar
  and the row inputs; no step page, but users must switch mode first, and it is the heaviest to
  build.

B was recommended for moving a mix in one go (C does too), but their large buttons take too much room
on a phone. Accepted limits of A: a mix moves in several goes, and QR labels are all or none.

## Open questions

1. Does « Déplacer » (move all pieces outside kits) stay in the page head, or become « Tout
   déplacer » at the head of the pieces list? Recommendation: the pieces list.
2. `/materiel/:itemId/exemplaires` is linked from a piece's QR page and may be bookmarked.
   Recommendation: redirect it to the item page's pieces list.
3. Build now, or wait for the shared UX? Recommendation: now; moving any piece needs data functions
   and permission tests that don't depend on the look.
4. Does a piece's QR page get « Déplacer » and « Noter un état » for those who manage the item?
   Recommendation: yes.
5. The kit page stacks five forms. Recommendation: rework it with the shared UX.
