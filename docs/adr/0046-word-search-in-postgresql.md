---
title: "0046: The search reads words, in PostgreSQL"
description: Words in any order, typos through pg_trgm, a score per field and synonyms kept by moderators; no search engine, no model.
---

| Status   | Date       | Deciders    |
|----------|------------|-------------|
| Accepted | 2026-12-22 | maintainers |

## Context

The search compared the typed text, as one block, to an item's own fields. On 41 trial searches, 10
gave what was meant ([audit](../../dev/product/search-audit/)): two words, a plural or a typo found
nothing, and results came by name. Visibility (ADR 0021, 0043) must hold inside the search: someone
who gets an item's card must not learn its place, its lots or its pieces by trying words.

## Decision

- **Words.** `search_fold()` writes both sides the same way. Each word must be found: whole, at the
  start of a word, inside one, or in a size written without spaces. Small words are left out.
- **Typos**, from five letters: one letter wrong, or `strict_word_similarity` (`pg_trgm`, already
  installed) for longer words. Only for a word that no visible item holds, and said to be near: a right
  spelling never brings lookalikes.
- **Order.** A word is worth more in the name than in the model, then the category, city, owner or
  lot, then the description or place. The sum ranks; a column chosen by the person wins.
- **Nothing found**: the items that hold the most words, said to be near.
- **Synonyms** are groups of words that moderators edit; they widen a search but rank after.
- **Visibility first.** The query starts from the items the person may see. Someone who gets a card is
  searched on what it shows: never the reference, the description, labels, serial numbers, lots, places.
- **Computed at each search**, on the rows the person may see, in one query. No stored search column:
  half of the text comes from other tables.

## Alternatives

| Option                                  | Pros                         | Cons                                                  | Why not                                       |
|-----------------------------------------|------------------------------|-------------------------------------------------------|-----------------------------------------------|
| PostgreSQL full text (`tsvector`)       | indexed, French stemming     | no typo, no « 3x6 », product codes cut badly          | the gain is speed, not needed at this size    |
| A search engine (Meilisearch, Typesense) | typos and ranking built in   | one more service to host, secure and keep in step; visibility copied outside the database | too heavy for some thousands of items         |
| A language model                        | understands sentences        | cost, delay, a processor to declare (GDPR)            | the trial searches do not need it             |
| A stored, indexed search column         | faster on large inventories  | triggers on seven tables                              | 0.5 s at 9,000 items without it               |

## Consequences

- Booking, announced as V1.5 in earlier ADRs, moves to V1.6.
- A search costs 50 to 100 ms per 1,000 items the person may see, up to three times more when it finds
  nothing or holds many words. Past 5,000, store the folded text.
- The collectifs' directory and the catalogue use the same words, without typos or order.
