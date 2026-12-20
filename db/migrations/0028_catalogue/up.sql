-- The shared catalogue (US-1.2.1 to US-1.2.4, decided on 2026-12-20): every brand + model typed on
-- an item names a model of `models`, proposed until a moderator validates or merges it. This
-- migration seeds the catalogue with the pairs items already carry, and links those items.
insert into models (category_id, brand, model, replacement_value, created_by)
select distinct on (inv_fold(trim(coalesce(i.brand, ''))), inv_fold(trim(i.model)))
       i.category_id, nullif(trim(i.brand), ''), trim(i.model), i.replacement_value, i.created_by
from items i
where i.model is not null and trim(i.model) <> ''
order by inv_fold(trim(coalesce(i.brand, ''))), inv_fold(trim(i.model)), i.created_at
on conflict do nothing;

update items i set model_id = m.id
from models m
where i.model is not null and trim(i.model) <> ''
  and inv_fold(trim(coalesce(i.brand, ''))) = inv_fold(trim(coalesce(m.brand, '')))
  and inv_fold(trim(i.model)) = inv_fold(trim(m.model));

-- Who validated a model, and when (US-1.2.3).
alter table models add column validated_by uuid references users (id);
alter table models add column validated_at timestamptz;
alter table models add column updated_at timestamptz not null default now();
