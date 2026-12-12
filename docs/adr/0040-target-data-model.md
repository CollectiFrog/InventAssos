---
title: "0040: Target data model: actors, lots, shares, bookings"
description: The v2 architecture (actors, items split into lots, models, shares, bookings, condition reports), completed with today's features, reached in two releases.
---

| Status   | Date       | Deciders   |
|----------|------------|------------|
| Proposed | 2026-12-12 | @tritriper |

Would refine [0009](../0009-ownership-and-locations/): an item has one owner and several locations
through its lots, and every owner is one `owner_id` to an actor.

## Context

An item carries one quantity, one location and one condition, so "2 in Rennes, 7 in Chartres, 1
to repair" cannot be written. Sharing (V1.1), availability (V1.3) and booking (V1.4) need a model
that knows where each unit is and what is promised. A v2 schema was proposed as the target
architecture; its audit ([data model v2 audit](../../dev/architecture/data-model-v2-audit/))
kept its structure and listed what it lacked from today's features and what it got wrong.

## Decision

Adopt the [target data model](../../dev/architecture/data-model-target/): the v2's twelve concepts
with English names and the repository's conventions, completed with every table and life cycle the
app has today, and with the audit's fixes.

- **Actors.** `actors` is the supertype of `users` and `collectifs` (same id); every owner,
  location keeper, requester and grantee is an `owner_id` / `*_id` to it. Replaces the
  `collectif_id ⊕ user_id` pairs.
- **Lots.** `item_lots` holds quantity, location (required, `RESTRICT`) and condition; `items` keeps
  what the owner has. Moves and condition changes go through `move_lot` and `report_condition`.
- **Bookings** have one owner; composite keys keep their lines on that owner's items. A deferred
  constraint trigger refuses overbooking at commit, whatever the isolation level.
- **Logic in the database** only where it must be atomic or serve as a filter: availability,
  the booking guard, lot operations, `visible_items` (the SQL scope of `canSeeItem`).
- Reached in two releases (expand, then contract, ADR 0013); sharing and bookings follow the
  roadmap.

## Alternatives

| Option                              | Pros                         | Cons                                                    | Why not                                   |
|-------------------------------------|------------------------------|---------------------------------------------------------|-------------------------------------------|
| Apply the v2 script as is           | written                      | drops 7 tables, fails on 9 replayed scenarios           | see the audit                             |
| Keep the `⊕` owner pairs, add lots  | fewer renamed columns        | every new owner-like table repeats the pair and indexes | bookings and shares need one actor key    |
| Lots without a location             | "not stored yet" expressible | stock that is nowhere; duplicate lots                   | ADR 0009: equipment is always somewhere   |

## Consequences

- Every query on `owner_collectif_id`, `owner_user_id`, `locations.collectif_id/user_id` and the
  item stock columns moves to `owner_id` and `item_lots` (data modules, permissions, import, export).
- CSV export and import work per lot.
- New audit actions: `lot.moved`, `condition.reported`, `share.*`, `booking.*`.
- Open points: questions at the end of the target data model page.
