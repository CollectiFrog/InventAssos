---
title: UI guidelines
description: "The Linear-style design system: principles, tokens, screens, components, and what is still open."
sidebar:
  order: 1
---

AssoMatos is a shared equipment inventory for associations (stage, sound, light, events). Users
mostly **scan lists, filter, open an item and contact its owner**: the interface must be fast,
dense and calm. Direction: **Linear-style, in a light and a dark theme**
([ADR 0032](../../adr/0032-linear-style-design-system/)). Restraint is the point: no blurred
gradient blobs, no glowing hero, no purple everywhere.

Pages, URLs and templates stay those of [UI](../../architecture/ui/); this page says how they look.
Copy stays in French. Live reference: **`/dev/ui`** on any non-production instance
(`?theme=light|dark`).

## References

Screenshots and links: [`.ia/sources/ui/`](https://github.com/CollectiFrog/InventAssos/tree/dev/.ia/sources/ui)
(screenshots are local only, never committed). What we take:

| Reference            | Take                                                                   |
|----------------------|------------------------------------------------------------------------|
| Linear               | surface layering, density, 1 px borders, one accent, both themes       |
| Vercel Geist         | semantic token names, borders as 1 px rings, accessible greys          |
| Plane (AGPL: look)   | filters as chips, display options, empty states                        |
| Resend               | a restrained light theme                                               |
| Raycast              | one bold accent used sparingly                                         |
| Supabase, Stripe     | tables lead; a status is a small tinted badge with a word              |

Never copy code or assets from these products.

## Principles

1. **Content first, chrome last.** Greys carry the structure; colour only carries meaning.
2. **One accent** (Collecti'FROG purple): primary action, focus, selection, links. Nothing else.
3. **Depth through surfaces, not shadows.** canvas → panel → surface → raised, each one step
   lighter (dark) or whiter (light), separated by 1 px low-contrast borders.
4. **Dense but readable.** 13 px UI text, 36 px rows with a mouse, 44 px wherever a finger taps, even
   when what is seen is smaller (ADR 0045).
5. **Tables first.** The inventory is a list; lists are the main screens.
6. **Keyboard reachable.** Every control is a real link, button or field, with a visible focus.
7. **Same structure in both themes.** Only colour tokens change.

## Tokens

All values live in **`public/tokens.css`**; components never hard-code a colour, size, radius or
duration. Each colour is `light-dark(light, dark)`.

### Colour

| Token                                    | Light                  | Dark                     | Use                              |
|------------------------------------------|------------------------|--------------------------|----------------------------------|
| `--bg-canvas`                            | `#fcfcfd`              | `#08090a`                | app background                   |
| `--bg-panel`                             | `#f7f7f8`              | `#0f1011`                | sidebar, side panels, filters    |
| `--bg-surface`                           | `#ffffff`              | `#151618`                | cards, inputs                    |
| `--bg-raised`                            | `#ffffff`              | `#1c1d20`                | menus, popovers                  |
| `--bg-hover` / `--bg-selected`           | black 3.5 % / 6 %      | white 4 % / 7 %          | row hover, current nav entry     |
| `--border-subtle` / `--border` / `-strong` | black 6 / 9 / 15 %   | white 6 / 9 / 14 %       | separators, cards, hover         |
| `--border-control`                       | `#8b8d92`              | `#64666c`                | form controls (3:1, WCAG 1.4.11) |
| `--text-primary` / `-secondary` / `-tertiary` | `#1a1b1e` / `#4b4f57` / `#65696f` | `#f7f8f8` / `#b4b6bc` / `#8a8f98` | text levels, all ≥ 4.5:1 |
| `--accent` (fill)                        | `#595082`              | `#6b62a6`                | primary button, selection        |
| `--accent-text`                          | `#595082`              | `#aaa2dc`                | links, accent text               |
| `--accent-tonal` (+ `-hover`)            | `#ebeaf0`              | `#1c1a2b`                | secondary pills                  |
| `--danger-tonal` (+ `-hover`)            | `#f6e5e4`              | `#2e1210`                | danger pills                     |
| `--focus-ring`                           | `#595082`              | `#8b82c8`                | 2 px ring, 2 px offset           |
| `--danger` / `--danger-text`             | `#b42318`              | `#c5372e` / `#f47067`    | destructive actions, errors      |

`--accent-subtle` is the accent mixed at 12 % into the canvas (selected backgrounds, notices).

### Equipment states

Always **icon + word + colour**, on a 12 % tint (`StatusBadge`, `app/ui/status-badge.tsx`).

| State (label)               | Token                | Hue   | Shown today                                  |
|-----------------------------|----------------------|-------|----------------------------------------------|
| Disponible                  | `--status-available` | green | no: without loans the app cannot know        |
| Prêté                       | `--status-lent`      | amber | from loans (V1.4)                            |
| En réparation / Hors service | `--status-broken`   | red   | yes, from the condition « À réparer » / « HS » |
| Réservé                     | `--status-reserved`  | blue  | from bookings (later)                         |
| Archivé                     | `--status-archived`  | grey  | yes                                          |

### Type, spacing, sizes

- **Inter** variable, self-hosted, optical sizes on (Inter Display for headings),
  `cv11`/`ss01`, `tabular-nums` in tables. Mono: the system monospace stack.
- Scale: `--text-xs` 12/16, `--text-sm` **13/20 default UI**, `--text-md` 14/22 forms and running
  text, `--text-lg` 16/24 section titles, `--text-xl` 20/28 page titles, `--text-2xl` 24/32 item
  title, `--text-3xl` 32/40 sign-in only, `--text-display` (fluid, 28 to 64 px) the landing page's
  title only. Weights 400 / 500 / 600; headings −0.015 em.
- Spacing on a 4 px base (`--space-1` … `--space-16`). Radii: 4 (badges), 6 (buttons, inputs),
  8 (cards, menus), 12 (sign-in card, dialogs).
- Controls 28 / **32** / 36 px with a mouse, buttons **30 px**; `--control` and `--button` become
  **44 px** with a coarse pointer. Rows 36 px (44 px on touch).
- **Phones** (below 720 px, `public/phone.css`): buttons, chips and segments look **32 px** and are
  tapped at 44, through an `::after` that reaches `--tap` (6 px) around; keep 12 px between two of
  them. Fields 40 px, list rows 44 px (two lines), agenda rows 32 px
  ([ADR 0045](../../adr/0045-compact-phone-and-action-menu/)).
- **Actions**: a `.text-action` (a word in the accent colour) for a second action beside a heading;
  « ⋯ » (`ActionMenu`) for the others, the red one last.

### Availability

A number per day, coloured (`FreeCell`, `app/ui/availability.tsx`): **blue** all free, **amber** part
of it, **red** none. The number always says the same, so colour is never alone; amber and red are
semibold. Text uses the status colours; fills use `--free-all`, `--free-some`, `--free-none`. No
sentence beside a number that repeats it.

In a search with dates (`FreeStrip`), two weeks as a thin line: thick when some are free, a hair when
none, grey when the owner does not show it. Screen readers get the numbers.

On an item's page (`FreeDaysSection`), a month (a 3 px gauge under each day, struck through when none is
left) or one bar per day; the chosen days sit on `--accent-tonal`, a dashed line marks the quantity
asked for. Sizes are SVG attributes: the CSP refuses `style=`.

### Fields and buttons

- **Fields are underlined**: no box, no fill, one 1 px baseline in `--border-control` (3:1, WCAG
  1.4.11), darker on hover, accent and 2 px thick on focus, red when invalid, dashed when disabled.
  The label sits above in 12 px `--text-tertiary`, weight 500. A group of filters keeps a
  `--bg-panel` surface behind its fields, so a lone line never floats.
- **Buttons are pills**: primary filled with `--accent`; secondary tonal (`--accent-tonal`, text
  `--accent-text`); danger tonal red (`--danger-tonal`, `--danger-text`); ghost for quiet actions;
  icon buttons are circles. No frame on any button. Segmented controls, chips and the theme switch
  are pills too.
- Icons: **Lucide** shapes, 16 px, stroke 1.5, `currentColor` (`app/ui/icons.tsx`).
- Elevation: none in dark (surfaces and borders do it); a soft shadow in light for raised layers.
- Motion: 120 ms hover and press, 180 ms overlays, opacity and transform only; off with
  `prefers-reduced-motion`. The landing scene loops in `--duration-scene` (20 s).

## Screens

- **Shell**: sidebar 240 px on `--bg-panel` (rail below 1100 px, bottom tab bar below 720 px),
  current entry as a grey fill; theme switch at the foot of the sidebar. Top bar on phones only:
  brand and account ([ADR 0037](../../adr/0037-no-top-bar-on-computers/)).
- **Logo**: Collecti'FROG's frog (`public/logo.svg`), the `.logo` class paints it as a mask over
  `--accent-text`, so it follows the theme; before « AssoMatos » in the sidebar and the top bar,
  alone on the rail. The favicon is the frog in white on a `#595082` square.
- **Lists** (Rechercher, a collectif's equipment): Nom · Catégorie · Appartient à · Ville · Qté,
  36 px rows, hairline separators, sortable headers; active filters as removable chips; Liste /
  Grille as a segmented control. On a phone, one compact row per item: the name and « × quantité », then « catégorie ·
  propriétaire · ville ». Grid cards (`.item-card`) start with the small photo cropped
  to 4:3 on `--bg-panel`, or the equipment icon in `--text-tertiary` when there is none; below
  720 px the photo becomes a 64 px square beside the text.
- **Item page**: « ⋯ » on the « Retour » row, title 24 px (20 on a phone); the photo whole in a 240 px
  square (128 px beside the facts on a phone), itself the link to the large one; facts as label/value pairs, several to a line;
  a side panel on `--bg-panel` to reach the owner, for others only. The pieces list is grouped by
  place; labels and kits are `.tag`s; on a phone, two lines per row
  ([study](../item-and-pieces-pages-study/)).
- **Forms**: one column of 560 px of underlined fields, labels above, errors under them, sticky
  footer with the submit pill and « Annuler ».
- **An item's form**: the item page's own layout, each label on the left of its field, buttons beside the title;
  on a phone, labels above, the name beside the photo then two fields to a line, buttons above the tab bar. The photo's actions are icon
  buttons in its corner, on `--bg-surface`
  ([ADR 0048](../../adr/0048-item-page-is-its-form/)).
- **Sign-in, sign-up**: a centred card on the canvas; the only place with a (faint) gradient.
- **Landing page** (visitors, ADR 0039): no shell, one screen; an isometric scene drawn with a dark
  line and one colour per place (`--place-1` to `--place-4`, grey `--place-0` outside the
  collectif), the text on its empty side.
- Every list keeps its empty state (a sentence and the next action) and « Tout effacer » for filters.

## Accessibility

WCAG 2.1 AA in **both** themes: the axe check runs on the key pages at three widths and in the dark
theme; contrast values above were checked when chosen. Focus ring 2 px on every control. States
never by colour alone. `lang="fr"`, a label on every field.

## Not built yet

These parts of the brief need client JavaScript or data the app does not have; they wait for a
decision:

- **⌘K command palette**, `/` to search, ↑/↓ and Enter in lists, the **peek panel** and toasts:
  need client JavaScript, so an ADR superseding [0015](../../adr/0015-server-rendered-html/).
  Today search is the Rechercher page (and the home page's field) and an item opens its own page.
- **Copy the phone** button: needs the clipboard API (JavaScript); the number stays a `tel:` link.
- **Thumbnails** in lists: photos come with V0.11.
- Sidebar entries stay Rechercher, Mon matériel, Collectifs (UI, ADR 0047); item pages
  stay at `/materiel/:id` (URLs are a contract).

## Open questions

- A soft or neumorphic light theme: possible later by changing tokens only.
