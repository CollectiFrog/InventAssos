-- QR codes per piece (US-1.1.1, ADR 0042): every piece gets a short code, stable for its life, that
-- its label's QR code points to (/q/<code>). Eight characters of Crockford's base 32 (no I, L, O,
-- U: nothing to misread on a worn label), 32^8 ≈ 10^12 values: a collision is negligible at an
-- association's scale, and the unique index guarantees it never goes unnoticed.
create function inv_piece_code() returns text
language sql volatile
as $$
  select string_agg(substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 8)
$$;

alter table item_units add column code text;
update item_units set code = inv_piece_code();
alter table item_units alter column code set not null;
alter table item_units alter column code set default inv_piece_code();
alter table item_units add constraint item_units_code_ck check (code ~ '^[0-9A-HJKMNP-TV-Z]{8}$');
create unique index item_units_code_uq on item_units (code);

-- When a label for this piece was first shown for printing: from then on a sticker may carry its
-- code, so the piece is never deleted to lower a quantity; it is retired, and its QR code still
-- answers (US-1.1.4).
alter table item_units add column labelled_at timestamptz;
