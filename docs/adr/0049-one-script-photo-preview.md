---
title: "0049: One script, to preview the chosen photo"
description: The first client JavaScript, a static file on an item's form only, allowed by a nonce; the page works without it.
---

| Status   | Date       | Deciders    |
|----------|------------|-------------|
| Accepted | 2026-12-23 | maintainers |

Amends [0015](../0015-server-rendered-html/) on one point; its rule stands everywhere else.

## Context

The photo of an item is chosen with an icon on the photo (US-1.6.10). The browser's own file button, which
showed the file's name, is hidden. Until the sheet is saved, nothing says a photo was chosen, and
CSS cannot know it: `:user-valid` does not match a file field in Chromium.

## Decision

`public/photo-preview.js` shows the chosen photo in the frame. It is one static file of a few lines, written by hand:
no build, no dependency, no asset server.

- **Only on an item's form**: a new item, or `?modifier=fiche`. The content policy of those pages allows the script
  that bears their nonce, and `blob:` images; every other page still allows no script.
- **An addition**: without it the photo is sent and removed all the same.
- The photo stays in the browser until « Enregistrer ».

Any other script needs its own ADR.

## Alternatives

| Option                                    | Pros                  | Cons                                       | Why not                               |
|-------------------------------------------|-----------------------|--------------------------------------------|---------------------------------------|
| No preview                                | no script             | one saves without knowing what             | the maintainers want it seen          |
| The browser's file button                 | names the file        | its text repeats the label, in its words   | it is what US-1.6.10 removes          |
| `clientEntry()` of Remix and an asset server | components reused  | a build and a bundle for a few lines       | too much for one image                |
| `script-src 'self'` on every page         | simpler               | opens all pages to scripts for one         | a nonce on two pages is enough        |

## Consequences

- One more thing to test in a browser: `photo-preview.test.e2e.ts`, run by `make a11y`.
- A format the browser cannot draw (HEIC outside Safari) shows no preview; the server answers for it.
