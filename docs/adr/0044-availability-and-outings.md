---
title: "0044: Availability, from outings the owner notes"
description: An item shows when it is free only once its owner turns that on; its owner notes outings, stored as accepted bookings; the agenda is a view of the equipment list.
---

| Status   | Date       | Deciders    |
|----------|------------|-------------|
| Accepted | 2026-12-22 | maintainers |

## Context

V1.4 says when equipment is free. Booking (V1.5) does not exist yet, so availability cannot come
from requests. Decided from mock-ups on 2026-12-22:

- off by default: an owner turns it on item by item, and then keeps an agenda;
- the agenda is dense (one line per item, a number per day, the lots underneath) and is not a page
  of its own;
- the search stays about what exists around; dates are an option there.

The data model already holds `bookings` and `booking_kits` (ADR 0040), unused so far.

## Decision

- **An outing is a booking already accepted.** The owner notes « Bal, 10 to 12 April, red case »: a
  `bookings` row with status `accepted`, no requester, its name in `purpose`, its author in
  `decided_by`. V1.5 adds requests to the same table, so an agenda shows both with one rule.
- **Pieces outside lots go out by count**, in a new `booking_items` table (12 of the 20 cables),
  since they have no identity to choose from. Lots stay whole in `booking_kits`, whose exclusion
  constraint already refuses one lot twice on a day.
- **Free on a day** = usable pieces (not retired, to repair or out of order) − usable pieces of the
  lots out that day − loose pieces out that day, never below 0. Computed in SQL when shown, never
  stored.
- **Whole days in Europe/Paris**, both ends included: `local_days()` turns two dates into the range
  bookings store, right across clock changes. A shared last day is a conflict.
- **`items.shows_availability`**, false by default, is the owner's choice. Its people manage it and
  the outings, as they manage its lots; whoever keeps the place where the item sits does not.
- **« Lendable » limits requests only.** The trigger on `booking_kits` no longer refuses an outing
  of a lot that is not lendable: its owner may always take it out.
- **« Agenda » is a third view** of the equipment list (`?vue=agenda`), on the collectif's page and
  in Mon matériel. A table and native controls, no script (ADR 0015): `<details>` folds the lots,
  `colspan` draws the bars.
- Outings are noted and deleted, not edited. They are deleted 12 months after they end.

## Alternatives

| Option | Pros | Cons | Why not |
|--------|------|------|---------|
| Separate `outings` tables | free of booking's rules | two sources to add up from V1.5 | one agenda, one rule |
| A dedicated agenda page | room of its own | one more page to find, the same list twice | decided: a view |
| UI SDK components (Vercel Labs) | ready-made timeline spans | beta, needs client JavaScript | later, with the V2 interface overhaul |
| On for every item | richer at once | an empty agenda would say « free » for things never followed | decided: off by default |

## Consequences

- A lot expected out cannot be dissolved until its coming outings are deleted.
- Moving pieces between lots changes the past and coming days of the agenda: it always uses today's
  content of each lot, until V1.5 records what left (`booking_kit_units`).
- An outing's name is free text and may name someone: seen by the owner's people and the staff only,
  part of « Mes données », covered by the privacy policy.
