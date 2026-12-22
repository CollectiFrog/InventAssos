-- The search reads words, not a block of text (V1.5, ADR 0046). This is how both sides are written:
-- « Câble  XLR-10m » becomes « cable xlr 10m ». « | » keeps apart the fields joined into one text.
create function search_fold(value text) returns text
language sql immutable parallel safe
as $$
  select trim(regexp_replace(regexp_replace(
    translate(
      replace(replace(lower(normalize(coalesce(value, ''), NFC)), 'œ', 'oe'), 'æ', 'ae'),
      'àâäáãåçéèêëíìîïñóòôöõúùûüýÿ×',
      'aaaaaaceeeeiiiinooooouuuuyyx'
    ),
    '[^a-z0-9|]+', ' ', 'g'), ' *[|] *', ' | ', 'g'))
$$;

-- `item_units_item_idx` only holds the pieces in use, so counting an item's pieces, archived or not,
-- read the whole table for each item: 5.6 s for a list of 10,000 items, 0.1 s with this index.
create index item_units_all_idx on item_units (item_id);
