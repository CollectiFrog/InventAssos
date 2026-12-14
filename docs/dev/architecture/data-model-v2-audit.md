---
title: Data model v2 proposal (audit)
description: What the proposed v2 schema brings, what it breaks, and an eight-step migration from today's schema.
sidebar:
  order: 5
---

Study requested on 2026-12-12. Input: the proposed schema, kept verbatim in
[`.ia/sources/data-model-v2-proposal.sql`](https://github.com/CollectiFrog/InventAssos/blob/dev/.ia/sources/data-model-v2-proposal.sql).
Status: **superseded as a plan** by the [target data model](../data-model-target/), which keeps
the v2 as the target architecture and completes it (ADR 0040, proposed). The findings below still
hold. No migration and no application code were changed.

## Conclusion

The v2 has three ideas worth keeping: **lots** (an item's quantity split by location and condition),
the **peak-load computation** for bookings, and the **dated condition report**. As a script, it
cannot be applied: it converts from a table that does not exist (`ancien_materiel`), drops 7 of the
13 production tables, and fails on 9 scenarios replayed on PostgreSQL 16. The plan below grafts its
ideas onto today's schema in eight steps, expand before contract (ADR 0013).

## Method

- Today's schema read from `db/migrations/0001` to `0020`, `docs/dev/architecture/data-model.md`
  and the ADRs it cites.
- The v2 script loaded **as is** on PostgreSQL 16 (it loads without error), then scenarios T1 to T11
  replayed on it. `deplacer_lot` was taken from the script's comment block.
- Steps 2 and 4 to 8 below applied on a copy of today's schema (migrations 0001 to 0020) with
  sample data; proof queries of step 2 return 0.
- Not checked: production data (no access). Step 1 gives the two queries that size the conversion.

## Concept map

| Today                                                           | v2                              | Proposed                                       |
|-----------------------------------------------------------------|---------------------------------|------------------------------------------------|
| `users`                                                         | `personne`                      | `users`, unchanged                             |
| `collectifs`                                                    | `collectif`                     | `collectifs`, unchanged                        |
| `collectif_members`                                             | `membre` (no status)            | `collectif_members`, unchanged                 |
| `locations`                                                     | `lieu` (city optional)          | `locations`, unchanged                         |
| `items`                                                         | `objet`                         | `items` without stock columns (step 5)         |
| `items.quantity, location_id, condition, serial_number`         | `lot`                           | `item_lots`                                    |
| `categories`                                                    | enum `categorie`                | `categories`, unchanged                        |
| `owner_collectif_id ⊕ owner_user_id`                            | supertype `acteur`              | kept (question 2)                              |
| —                                                               | `modele`                        | `models`, optional (step 8)                    |
| —                                                               | `partage`, `visibilite`         | `item_shares`, `default_visibility` (V1.1)     |
| —                                                               | `reservation`, `reservation_ligne` | `bookings`, `booking_lines` (V1.3–V1.4)     |
| —                                                               | `constat`                       | `condition_reports` (step 4)                   |
| `sessions`, `sign_in_tokens`, `rate_limits`, `audit_log`        | absent                          | unchanged                                      |
| `imports`, `import_templates`, `item_deletion_requests`         | absent                          | unchanged (the import plan writes lots)        |

## Tests replayed on the v2

| Test | Scenario                                                        | Result                                                           |
|------|-----------------------------------------------------------------|------------------------------------------------------------------|
| T1   | move a whole lot of 2 to another location                       | check violation: the row reaches quantity 0 before its delete    |
| T2   | empty a lot that has a condition report                         | reports: 1 before, 0 after (cascade)                             |
| T3   | two identical lots without location                             | both accepted                                                    |
| T4   | accepted loans of 4 and 3, not overlapping, 9 in stock          | committed: 4 (correct)                                           |
| T5   | accept 6 more during the loan of 4                              | refused at COMMIT (correct)                                      |
| T6   | the 9 units become `a_reparer` during an accepted loan of 4     | available: −4, no error                                          |
| T7   | cancel an accepted booking                                      | check violation: the decision must be erased                     |
| T8   | one request on two collectifs' equipment                        | in both owners' queues, one decision                             |
| T9   | convert an item with a serial number and quantity 3             | check violation: the migration stops                             |
| T10  | delete a location holding 9 units                               | accepted: one lot without location                               |
| T11  | two concurrent acceptances of 6 out of 9                        | READ COMMITTED and SERIALIZABLE: one refused; REPEATABLE READ: 12 committed for 9 |

## Findings

**Constaté** = replayed or read in code; **déduit** = reasoning without a test.

### Blocking

| Id | Finding                                                                                                                                                                                     | Fix                                                                     |
|----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|
| B1 | Written for another schema: converts from `ancien_materiel` and drops `objet.quantite`, neither exists; French names against the language rule of `AGENTS.md`.                               | Migrations `0021+` on the existing tables.                              |
| B2 | 7 tables and about 20 columns disappear: account status and roles, collectif validation, membership status, item archiving, imports, audit log, sessions.                                  | The new model only adds.                                                |
| B3 | The conversion fails at startup (T9): `check (numero_serie is null or quantite = 1)` rejects items that have a serial number and a quantity above 1; conditions are English and nullable today. | Serial number to `notes` when quantity > 1; keep `new…broken`; count first. |
| B4 | Stock columns dropped in the same release as the backfill: rolling the image back would break (ADR 0013).                                                                                  | Expand in release N, contract in N+1.                                   |

### SQL bugs

| Id | Finding                                                                                                                                                                  | Fix                                                                          |
|----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|
| S1 | `deplacer_lot` fails on a whole move (T1); quantities ≤ 0 are not refused.                                                                                               | Delete when everything moves, otherwise subtract; refuse < 1.                |
| S2 | `constat.lot_id … on delete cascade` wipes the history when a lot is emptied or merged (T2).                                                                             | Report points to the item, copies the location, `lot_id` set null.           |
| S3 | `NULL` locations are distinct in the unique index: duplicate lots, `ON CONFLICT` never matches (T3).                                                                     | Location required; else `NULLS NOT DISTINCT` (PostgreSQL 15+, we run 17).    |
| S4 | The overbooking guard only watches bookings: a lot sent to repair leaves availability at −4 silently (T6).                                                               | A conflicts view and a warning when a lot changes; never block a repair.     |
| S5 | The guard holds in READ COMMITTED (the app's default) and SERIALIZABLE, not in REPEATABLE READ (T11). Locks are taken in no order: deadlock risk (déduit).               | Lock items ordered by id; state the READ COMMITTED dependency; a concurrent test. |
| S6 | Cancelling an accepted booking requires erasing the decision (T7).                                                                                                       | Separate `cancelled_by`, `cancelled_at`.                                     |
| S7 | One request may span two owners with a single decision (T8).                                                                                                             | One owner per booking (question 5).                                          |
| S8 | `btree_gist` installed for an exclusion constraint that does not exist.                                                                                                  | Do not install it.                                                           |

### Gaps with the rules

| Id | Finding                                                                                                                         | Fix                                                        |
|----|---------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|
| E1 | Deleting a location orphans its stock (T10); today `location_id` is required and `RESTRICT` (ADR 0009, US-0.4.1).               | `item_lots.location_id not null … on delete restrict`.     |
| E2 | Categories become an enum; admins manage them in a table since V0.7 (US-0.7.10, migration 0011).                                | Keep `categories`.                                         |
| E3 | `objets_visibles()` misses two `canSeeItem` rules (`app/permissions.ts`): "stored in a location I keep" and staff.               | Extend `canSeeItem` and its SQL scope in V1.1.             |
| E4 | City optional: `redactLocation` shows the city only to others, so it must exist.                                                | `city` stays required.                                     |
| E5 | `reservation.demandeur_id … on delete restrict` with no soft delete blocks account deletion (ADR 0010, V1.0) (déduit).          | `requested_by … on delete set null`.                       |
| E6 | Enums instead of `text` + `check`; references compared with `lower()` instead of `inv_fold`, without migration 0015's control-character check; `citext` added. | Follow the existing conventions.                           |
| E7 | No user story for lots, models or bookings; the roadmap leaves V1.3 and V1.4 "to define after first use".                       | Write the lot stories before step 2.                       |

### Worth keeping

| Id | Idea                                                                                                              | Where                     |
|----|-------------------------------------------------------------------------------------------------------------------|---------------------------|
| G1 | Lots: quantity by location and condition, a natural extension of ADR 0009.                                        | steps 2 to 5              |
| G2 | Peak load evaluated at each loan start (T4); next-availability candidates are loan ends.                          | step 7                    |
| G3 | Deferred constraint trigger (T5), dated report with author, multi-line request, expiring shares, model catalogue. | steps 4, 6, 7, 8          |

## Migration plan

```mermaid
flowchart LR
  s0["v0.10.3<br/>stock in items"] --> s1["1 · ADR, stories,<br/>data counts"]
  s1 --> s2["2 · 0021_item_lots<br/>expand"]
  s2 --> s3["3 · code on lots<br/>dual write"]
  s3 --> s4["4 · 0022_condition_reports"]
  s4 --> s5["5 · 0023_items_drop_stock<br/>contract, N+1"]
  s5 --> s6["6 · 0024_sharing<br/>V1.1"]
  s6 --> s7["7 · 0025_bookings<br/>V1.3–V1.4"]
  s7 --> s8["8 · 0026_models<br/>optional"]
```

| Step | Release        | Change                                                                                                                       | Proof                                                       | Rollback                                              |
|------|----------------|------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|-------------------------------------------------------|
| 1    | before v0.12   | ADR "stock by lot" refining 0009; lot stories; count items with serial and quantity > 1, and items without condition         | both counts known                                           | —                                                     |
| 2    | N (v0.12)      | `item_lots` created and filled, one lot per item; stock columns of `items` kept                                               | `items_without_lot = 0`, `qty_mismatch = 0`                 | drop `item_lots`, lossless                            |
| 3    | N (v0.12)      | data module, `canSeeItem` ("one of its lots is in a location I keep"), CSV import and export per lot; dual write of `items.quantity` (sum) and `items.location_id` (largest lot); fixed `move_lot` | `make check`, permissions matrix rows, whole-move test     | image N−1 reads the kept columns                      |
| 4    | N (v0.12)      | `condition_reports`, item-linked, `lot_id` set null                                                                           | moving a whole lot keeps its reports                        | drop table                                            |
| 5    | N+1 (v0.13)    | drop `items.quantity, location_id, condition, serial_number` after a backup (maintainer's call)                              | step 2 queries return 0 just before                         | `down.sql` rebuilds from lots, lossy for split items  |
| 6    | V1.1           | `default_visibility` on collectifs and users, `items.visibility`, `item_shares`                                               | one matrix row per new rule                                 | drop table and columns                                |
| 7    | V1.3–V1.4      | `items.lendable`, `items.notice_period`, `bookings` (one owner), `booking_lines`, availability functions, ordered-lock guard  | T4, T5, T11 equivalents; conflicts view after a repair      | drop tables and columns                               |
| 8    | after use      | `models`, `items.model_id`; free-text brand and model kept                                                                    | a CSV import without models works as before                 | drop column and table                                 |

Step 2, as tested:

```sql
create table item_lots (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items (id) on delete cascade,
  location_id uuid not null references locations (id) on delete restrict,
  condition text,
  quantity integer not null default 1,
  serial_number text,
  notes text,
  updated_at timestamptz not null default now(),
  constraint item_lots_quantity_ck check (quantity >= 1),
  constraint item_lots_condition_ck
    check (condition in ('new', 'good', 'worn', 'repair', 'broken')),
  constraint item_lots_serial_ck check (serial_number is null or quantity = 1)
);
create unique index item_lots_group_uq on item_lots (item_id, location_id, condition)
  nulls not distinct where serial_number is null;
create unique index item_lots_serial_uq on item_lots (item_id, serial_number)
  where serial_number is not null;
create index item_lots_location_idx on item_lots (location_id);

insert into item_lots (item_id, location_id, condition, quantity, serial_number, notes)
select id, location_id, condition, quantity,
       case when quantity = 1 then serial_number end,
       case when quantity > 1 and serial_number is not null
            then 'N° de série : ' || serial_number end
from items;
```

Steps 4 to 8 were applied the same way; their SQL is written with each migration once its
question is answered.

## Questions

1. **Step by step on today's schema, or rewrite to the v2?** Everything depends on it. Recommendation:
   step by step; the v2 is a specification, not a script.
2. **Introduce the `acteur` supertype?** It changes every foreign key, every per-owner unique index
   and `canSeeItem`; today's `num_nonnulls` pattern works. Recommendation: not now.
3. **Lots before or after V1.0?** They change the item page, CSV import and export, and a
   visibility rule. Recommendation: before, v0.12 (steps 1 to 4) and v0.13 (step 5), after V0.11.
4. **Does a condition change split the lot?** Recommendation: yes, split plus a report; per-unit
   tracking stays possible with a lot of 1 and a serial number.
5. **One owner per booking?** Recommendation: yes; the borrower's basket splits per owner on send.

Decided by default unless objected: English names, `text` + `check`, location required on a lot,
`categories` kept, references compared with `inv_fold`.
