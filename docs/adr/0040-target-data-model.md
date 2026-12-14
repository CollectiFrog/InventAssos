---
title: "0040: Target data model: actors, pieces, kits, shares, bookings"
description: The v2 architecture (actors, models, shares, bookings, condition reports) with one row per piece and kits that are lent, completed with today's features, reached in one release (V0.11).
---

| Status   | Date       | Deciders   |
|----------|------------|------------|
| Proposed | 2026-12-12 | @tritriper |

Would refine [0009](../0009-ownership-and-locations/): an item has one owner and several locations
through its pieces, and every owner is one `owner_id` to an actor.

## Context

An item carries one quantity, one location and one condition, so "2 in Rennes, 7 in Chartres, 1
to repair" cannot be written. Sharing (V1.1), availability (V1.3) and booking (V1.4) need a model
that knows where each unit is and what is promised. A v2 schema was proposed as the target
architecture; its audit ([data model v2 audit](../../dev/architecture/data-model-v2-audit/))
kept its structure and listed what it lacked from today's features and what it got wrong. Some equipment
needs its own reference per piece (50 LED strips, STRIP-01 to STRIP-50) and physical groups of
pieces (a case holding 8 strips), while most stays counted in bulk (200 XLR cables).

## Decision

Adopt the [target data model](../../dev/architecture/data-model-target/): the v2's twelve concepts
with English names and the repository's conventions, completed with every table and life cycle the
app has today, and with the audit's fixes.

- **Actors.** `actors` is the supertype of `users` and `collectifs` (same id); every owner,
  location keeper, requester and grantee is an `owner_id` / `*_id` to it. Replaces the
  `collectif_id ⊕ user_id` pairs.
- **Pieces.** `item_units` holds one row per physical piece, with an optional label and serial
  number, a location (required, `RESTRICT`) and a condition; `items` keeps what the owner has. Bulk
  ("vrac") is a view counting unlabelled pieces: no stored quantity anywhere.
- **Kits** ("lot" in the UI) group pieces, of one or several items; a piece in a kit sits where
  the kit sits, enforced by a composite key with `ON UPDATE CASCADE`.
- **Bookings lend kits** and have one owner; lending one piece means a kit of one. An exclusion
  constraint on `(kit_id, period)` refuses two accepted bookings of a kit that overlap, under
  concurrency, at every isolation level. A kit's content is recorded at check-out and frozen until
  return.
- **Logic in the database** only where it must be atomic or serve as a filter: availability,
  check-out, return, frozen kits, piece and kit operations, `visible_items` (the SQL scope of
  `canSeeItem`).
- **One release, V0.11.** One migration moves the whole database, and the app moves with it,
  without dual writing; the tables for photos, sharing and booking are created empty, so those
  features need no migration. Exception to ADR 0013: V0.10 cannot run on the new schema, so rolling
  back means restoring the backup taken just before, with the V0.10 image; the migration is
  rehearsed on a copy of production first.
- **Bookings** are made by any member of a collectif for it (`requester_id` is the collectif,
  `requested_by` the member).

## Alternatives

| Option                              | Pros                         | Cons                                                    | Why not                                   |
|-------------------------------------|------------------------------|---------------------------------------------------------|-------------------------------------------|
| Apply the v2 script as is           | written                      | drops 7 tables, fails on 9 replayed scenarios           | see the audit                             |
| Keep the `⊕` owner pairs, add stock | fewer renamed columns        | every new owner-like table repeats the pair and indexes | bookings and shares need one actor key    |
| Stock without a location            | "not stored yet" expressible | stock that is nowhere; duplicates                       | ADR 0009: equipment is always somewhere   |
| Stored quantities (v2 lots) + labelled units beside | fewer rows                   | two ways to count, split and merge logic, two kinds of reports | measured: one row per piece is fast enough |
| Book quantities of an item (v2 lines)                 | no kit to prepare            | peak-load computation and a custom guard at commit; content named only at check-out | kits are how equipment is lent in practice |
| Expand then contract over two releases              | V0.10 image can still run    | dual writing in the app for a whole release              | decided: one release while the model is fresh in mind; backup and rehearsal instead |

## Consequences

- Every query on `owner_collectif_id`, `owner_user_id`, `locations.collectif_id/user_id` and the
  item stock columns moves to `owner_id` and `item_units` (data modules, permissions, import, export).
- An import of "200" creates 200 rows; a quantity change picks which rows (unlabelled, not out,
  outside kits first).
- CSV export lists bulk per place and condition, and one line per labelled piece.
- New audit actions: `unit.*`, `kit.*`, `condition.reported`, `share.*`, `booking.*`.
- Open points: questions at the end of the target data model page.
