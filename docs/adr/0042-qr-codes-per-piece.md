---
title: "0042: QR codes per piece, drawn on the server"
description: Every piece gets a short stable code; label sheets draw QR codes with qrcode-generator.
---

| Status   | Date       | Deciders    |
|----------|------------|-------------|
| Accepted | 2026-12-20 | maintainers |

## Context

V1.1 puts a QR code on every physical piece (decided on 2026-12-20: per piece, not per item, to
identify each one). Since V0.11 a piece is a row of `item_units` (ADR 0040), but unlabelled pieces
are interchangeable: lowering a quantity deletes some of them, any of them. A printed label must
keep pointing to its piece. Pages carry no script (CSP), and labels are printed by the browser.

## Decision

- Each piece has a `code`: eight characters of Crockford's base 32, drawn by `inv_piece_code()` in
  PostgreSQL as the column's default, unique. The QR code holds `<APP_URL>/q/<code>`.
- `item_units.labelled_at` records the first time a piece's label was shown for printing. Removals
  pick never-printed pieces first; a printed piece is retired, never deleted, so its code answers.
- QR codes are computed on the server with **qrcode-generator** (MIT, no dependency), error
  correction M, and drawn as one SVG path per code: no script, sharp at any size, dark on light in
  both themes (`--qr-ink`, `--qr-paper`).

## Alternatives

| Option | Pros | Cons | Why not |
|--------|------|------|---------|
| The piece's UUID in the URL | no new column | a 36-character URL: a denser code, hard to type from a worn label | a short code reads aloud and scans from small labels |
| A code per item | simpler | does not tell pieces apart | the decision is per piece |
| `qrcode` (npm) | popular | three dependencies (pngjs, yargs…), PNG and CLI code we would not use | heavier for the same SVG |
| Drawing in the browser | no server cost | needs a script, against the CSP | no script on pages |
| A scanner inside the site (the code holds only the ID) | scans many pieces in a row without leaving the page | needs a script and the camera, against the CSP; useless without the site open | decided on 2026-12-20: the phone's own camera opening the link is enough; reconsider for check-out and return (V1.5) |

## Consequences

- A new dependency family: QR generation, `qrcode-generator` pinned in `package.json`.
- Pieces now keep an identity once printed: the inventory may hold more retired pieces.
- Label sheets list at most 420 labels per page; a place with more prints in several passes.
- A sticker's code is not a secret: scanning still requires seeing the item.
