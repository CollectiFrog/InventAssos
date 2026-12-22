---
title: Search audit
description: What the equipment search finds and misses, measured on 41 queries, and what to change first.
---

Measured on 2026-12-22 on v1.4.0. Status: **the three lots are accepted**
for V1.5 (2026-12-22, US-1.5.1 to US-1.5.6, [ADR 0046](../../adr/0046-word-search-in-postgresql/)).

## Finding

The search looks for the **typed text as one block** inside an item's name, reference, brand, model
and description. One exact word works. Two words, a plural or a typo find nothing.

On 41 queries written as a member would type them, over the 37 items of the demo inventory:

| Step                                                  | Queries answered in full | Right item first |
|-------------------------------------------------------|--------------------------|------------------|
| v1.4.0                                                | 10 / 41                  | not ranked       |
| + words in any order, plurals, sizes, more fields     | 29 / 41                  | 30               |
| + typos (`pg_trgm`, already installed)                | 34 / 41                  | 35               |
| + synonyms of the trade                               | 41 / 41                  | 40               |

Limits: the same person wrote the queries and the synonyms, on a small invented inventory. The order
of the steps is reliable, « 41 / 41 » is not a promise. Synonyms also added about ten looser results
over the 41 queries (« haut-parleur » also brings the mixing table), hence a separate group below.

## What was observed

| Typed                             | v1.4.0                                              | Why                                       |
|-----------------------------------|-----------------------------------------------------|-------------------------------------------|
| « enceintes », « lyres »          | nothing                                             | plural                                    |
| « lyre spot », « micro shure »    | nothing                                             | the words are not side by side            |
| « alto  ts212 » (two spaces)      | nothing                                             | same                                      |
| « barnum 3x6 », « cable 10m »     | nothing                                             | stored « 3 x 6 m », « 10 m »              |
| « barnun », « percolatteur »      | nothing                                             | no tolerance                              |
| « structure », « enceinte rennes »| nothing                                             | category, owner and city are not searched |
| « kit sono », « caisse micros »   | nothing                                             | lots are not searched                     |
| « son »                           | Perceuse à percussion, Lyre… (« per**son**nes » in the description)     | matches inside a word                     |
| « cable »                         | also « Prati**cable** »                             | same                                      |

Also, by reading the code or by running it:

- Results are always sorted by name: with a word typed, nothing says which one fits best.
- An empty result is a dead end: one button, « Tout afficher ».
- **Bug.** The counts of the category and city menus leave out shared items (`countVisibleItems`
  uses `visibleIn` only, the listing also uses `sharedIn`). Someone in no collectif sees 27 items and
  « Lumière (0) ». The counts also ignore the words and filters already chosen.
- `œ` folds to `o`, not `oe`; `×` is not `x`.
- No filter on the condition, nor on « enough free » when dates are given.

### Speed

`stockJoin` runs once per item before the page is cut, and its `retired_at is null or i.archived_at is
not null` cannot use the partial index `item_units_item_idx`: PostgreSQL reads every piece for every
item. Median times, one piece per added item, PostgreSQL 16:

| One page without a word, as an admin | v1.4.0  | With an index on `item_units (item_id)` |
|--------------------------------------|---------|-----------------------------------------|
| about 1,000 to 1,800 items           | 183 ms  | 27 ms                                   |
| about 10,000 items                   | 5,600 ms| 93 ms                                   |

The page runs this join again for the counts and the cities. Not felt on a small inventory; it grows
with the square of its size.

## Proposal

### Lot 1: understand what is typed

Each word must match, in any order: start of a word first, then inside a word, then a typo
(`strict_word_similarity`, five letters or more). Plurals, small words (« de », « à »), « 3x6 » and
« sm 58 » are normalised on both sides. Fields: those of today, plus category, brand range, owner and
city; lots, pieces' labels and serial numbers for insiders only. Sorted by relevance when words are
typed, by name otherwise; the columns still sort. With the index and the counts fixed.

### Lot 2: speak the trade

Synonyms as groups of words (« rallonge, enrouleur, touret »): a starting list, edited by moderators
in Administration › Catalogue. What only matches a synonym comes after, under « Proches de votre
recherche ».

### Lot 3: help choose

An empty result proposes the nearest items and the filter to remove. Counts follow the search.
Filters on the condition and, with dates, « assez de libres » for a quantity, off by default: dates
alone still hide nothing (US-1.4.6). Matching lots and collectifs above the items.

### Left out for now

| Idea                            | Why not now                                                               |
|---------------------------------|---------------------------------------------------------------------------|
| Suggestions while typing        | needs client JavaScript: ADR 0015 to supersede                            |
| « Near me »                     | needs coordinates of the cities, and a decision on the person's location  |
| An AI model or a search engine  | one more service to host and to declare; lots 1 and 2 cover the queries   |
| Logging searches without result | free text may name people: GDPR review first                              |

## Rules that must hold

Visibility stays in SQL, before ranking. A label, a serial number, a lot or a place never makes an item
appear, or rank higher, for someone who only sees its card.
