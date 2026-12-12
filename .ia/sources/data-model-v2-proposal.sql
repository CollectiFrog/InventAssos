-- Origin: schema proposal "AssoMatos v2" shared by the maintainer on 2026-12-12 (French).
-- Kept verbatim as the input of docs/dev/architecture/data-model-v2-audit.md: not applied, not a migration.

-- =====================================================================
-- AssoMatos — schéma PostgreSQL v2
--
-- Ajouts par rapport à la v1 :
--   5. LOT        : la quantité est éclatée par lieu ET par état
--                   (10 lyres = 2 à Rennes + 7 bonnes + 1 à réparer)
--   6. RESERVATION: demande -> acceptation/refus -> sortie -> retour
--   7. DISPONIBILITÉ : quantité libre sur une période, prochaine date libre,
--                   et refus automatique de la surréservation
--   8. CONSTAT    : relevé d'état daté, typiquement au retour d'un prêt
--
-- Changement de rupture : objet.quantite, objet.lieu_id et objet.etat
-- disparaissent. Un objet dit « ce que je possède » ; les lots disent
-- « combien, où, dans quel état ».
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists citext;
create extension if not exists pg_trgm;
create extension if not exists btree_gist;   -- contrainte d'exclusion sur plage + uuid

-- ---------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------
create type acteur_type     as enum ('personne', 'collectif');
create type role_membre     as enum ('membre', 'gestionnaire', 'admin');
create type categorie       as enum ('son','lumiere','video','structure','decor','electricite','cablage','autre');
create type etat_materiel   as enum ('non_precise','neuf','bon','use','a_reparer','hors_service');
create type visibilite      as enum ('prive','collectifs','public');
create type droit_partage   as enum ('voir','emprunter','editer');
create type statut_modele   as enum ('propose','valide','fusionne');
create type statut_resa     as enum ('en_attente','acceptee','refusee','annulee','en_cours','terminee');

-- ---------------------------------------------------------------------
-- 1 à 4 : socle (identique à la v1)
-- ---------------------------------------------------------------------
create table acteur (
  id                uuid        primary key default gen_random_uuid(),
  type              acteur_type not null,
  visibilite_defaut visibilite  not null default 'collectifs',
  cree_le           timestamptz not null default now(),
  unique (id, type)
);

create table personne (
  id            uuid        primary key,
  type          acteur_type not null default 'personne' check (type = 'personne'),
  email         citext      not null unique,
  nom           text        not null,
  compte_valide boolean     not null default false,
  foreign key (id, type) references acteur (id, type) on delete cascade
);

create table collectif (
  id    uuid        primary key,
  type  acteur_type not null default 'collectif' check (type = 'collectif'),
  slug  citext      not null unique,
  nom   text        not null,
  ville text,
  foreign key (id, type) references acteur (id, type) on delete cascade
);

create table membre (
  collectif_id uuid        not null references collectif (id) on delete cascade,
  personne_id  uuid        not null references personne  (id) on delete cascade,
  role         role_membre not null default 'membre',
  depuis       date        not null default current_date,
  primary key (collectif_id, personne_id)
);
create index membre_personne_idx on membre (personne_id);

create table modele (
  id                     uuid          primary key default gen_random_uuid(),
  categorie              categorie     not null,
  marque                 text,
  modele                 text          not null,
  valeur_neuf_indicative numeric(10,2),
  fiche                  jsonb         not null default '{}'::jsonb,
  statut                 statut_modele not null default 'propose',
  fusionne_vers          uuid          references modele (id),
  cree_par               uuid          references personne (id) on delete set null,
  cree_le                timestamptz   not null default now(),
  recherche              text generated always as
                           (lower(coalesce(marque, '') || ' ' || modele)) stored
);
create unique index modele_identite_uniq
  on modele (lower(coalesce(marque, '')), lower(modele));
create index modele_recherche_trgm on modele using gin (recherche gin_trgm_ops);
create index modele_categorie_idx  on modele (categorie);
create index modele_fiche_idx      on modele using gin (fiche jsonb_path_ops);

create table lieu (
  id              uuid primary key default gen_random_uuid(),
  proprietaire_id uuid not null references acteur (id) on delete cascade,
  nom             text not null,
  adresse         text,
  ville           text,
  unique (proprietaire_id, nom)
);
create index lieu_proprietaire_idx on lieu (proprietaire_id);

-- ---------------------------------------------------------------------
-- 5. OBJET : la ligne d'inventaire. Plus de quantité, plus de lieu,
--    plus d'état ici : ils vivent dans les lots.
-- ---------------------------------------------------------------------
create table objet (
  id               uuid        primary key default gen_random_uuid(),
  proprietaire_id  uuid        not null references acteur (id) on delete restrict,
  modele_id        uuid        references modele (id) on delete set null,
  nom_personnalise text        not null,
  categorie        categorie   not null,
  reference        text,
  valeur_neuf      numeric(10,2),
  description      text,
  fiche            jsonb       not null default '{}'::jsonb,
  pretable         boolean     not null default false,   -- accepte les demandes ?
  delai_prevenance interval    not null default '0 days',
  visibilite       visibilite,
  cree_le          timestamptz not null default now(),
  maj_le           timestamptz not null default now(),
  recherche        text generated always as (lower(nom_personnalise)) stored
);
create unique index objet_reference_uniq
  on objet (proprietaire_id, lower(reference)) where reference is not null;
create index objet_proprietaire_idx on objet (proprietaire_id);
create index objet_modele_idx       on objet (modele_id);
create index objet_categorie_idx    on objet (categorie);
create index objet_recherche_trgm   on objet using gin (recherche gin_trgm_ops);

-- LOT : groupe homogène = même objet, même lieu, même état.
-- 10 lyres Spark 10-X peuvent s'écrire :
--   lot A : 2 @ local Rennes,   état bon
--   lot B : 7 @ local Chartres, état bon
--   lot C : 1 @ local Chartres, état à réparer
-- Un exemplaire suivi à l'unité = un lot de quantité 1 avec son numéro de série.
create table lot (
  id           uuid          primary key default gen_random_uuid(),
  objet_id     uuid          not null references objet (id) on delete cascade,
  lieu_id      uuid          references lieu (id) on delete set null,
  etat         etat_materiel not null default 'non_precise',
  quantite     integer       not null default 1 check (quantite > 0),
  numero_serie text,
  note         text,
  maj_le       timestamptz   not null default now(),
  check (numero_serie is null or quantite = 1)
);
-- Un seul lot par (objet, lieu, état) tant qu'on ne suit pas les séries :
-- évite 5 lignes « 1 lyre à Rennes en bon état ».
create unique index lot_regroupement_uniq
  on lot (objet_id, lieu_id, etat) where numero_serie is null;
create unique index lot_serie_uniq
  on lot (objet_id, numero_serie) where numero_serie is not null;
create index lot_objet_idx on lot (objet_id);
create index lot_lieu_idx  on lot (lieu_id);

-- ---------------------------------------------------------------------
-- 6. PARTAGE (visibilité) — identique v1
-- ---------------------------------------------------------------------
create table partage (
  id              uuid          primary key default gen_random_uuid(),
  acteur_id       uuid          references acteur (id) on delete cascade,
  objet_id        uuid          references objet  (id) on delete cascade,
  beneficiaire_id uuid          not null references acteur (id) on delete cascade,
  droit           droit_partage not null default 'voir',
  expire_le       timestamptz,
  cree_le         timestamptz   not null default now(),
  check (num_nonnulls(acteur_id, objet_id) = 1)
);
create unique index partage_inventaire_uniq
  on partage (acteur_id, beneficiaire_id, droit) where acteur_id is not null;
create unique index partage_objet_uniq
  on partage (objet_id, beneficiaire_id, droit) where objet_id is not null;
create index partage_beneficiaire_idx on partage (beneficiaire_id);

-- ---------------------------------------------------------------------
-- 7. RESERVATION : une demande porte sur une période et sur une ou
--    plusieurs lignes (4 lyres + 2 enceintes = une seule demande).
--    Le demandeur est un acteur : une personne ou un collectif entier.
-- ---------------------------------------------------------------------
create table reservation (
  id             uuid        primary key default gen_random_uuid(),
  demandeur_id   uuid        not null references acteur (id) on delete restrict,
  periode        tstzrange   not null,
  motif          text,                                   -- « Gala PBN, salle X »
  statut         statut_resa not null default 'en_attente',
  demandee_le    timestamptz not null default now(),
  -- décision du propriétaire
  decidee_par    uuid        references personne (id) on delete set null,
  decidee_le     timestamptz,
  motif_decision text,
  check (not isempty(periode)),
  check (lower(periode) is not null and upper(periode) is not null),
  check (
    (statut in ('en_attente','annulee') and decidee_le is null)
    or (statut in ('acceptee','refusee','en_cours','terminee') and decidee_le is not null)
  )
);
create index reservation_periode_idx   on reservation using gist (periode);
create index reservation_demandeur_idx on reservation (demandeur_id);
create index reservation_statut_idx    on reservation (statut);

create table reservation_ligne (
  id             uuid    primary key default gen_random_uuid(),
  reservation_id uuid    not null references reservation (id) on delete cascade,
  objet_id       uuid    not null references objet (id) on delete restrict,
  quantite       integer not null check (quantite > 0),
  lieu_retrait   uuid    references lieu (id) on delete set null,
  -- suivi réel : ce qui est effectivement sorti et revenu
  sortie_le      timestamptz,
  retour_le      timestamptz,
  quantite_rendue integer check (quantite_rendue is null or quantite_rendue >= 0),
  check (retour_le is null or sortie_le is not null),
  check (quantite_rendue is null or quantite_rendue <= quantite),
  unique (reservation_id, objet_id)
);
create index resa_ligne_objet_idx on reservation_ligne (objet_id);

-- CONSTAT : l'état relevé à un instant donné, avec son auteur.
-- C'est ce qui permet de répondre à « dans quel état est ce matos
-- et qui l'a vérifié en dernier », au-delà du champ etat du lot.
create table constat (
  id             uuid          primary key default gen_random_uuid(),
  lot_id         uuid          not null references lot (id) on delete cascade,
  reservation_id uuid          references reservation (id) on delete set null,
  etat           etat_materiel not null,
  quantite       integer       not null default 1 check (quantite > 0),
  note           text,
  constate_par   uuid          references personne (id) on delete set null,
  constate_le    timestamptz   not null default now()
);
create index constat_lot_idx on constat (lot_id, constate_le desc);

-- ---------------------------------------------------------------------
-- 8. DISPONIBILITÉ
-- ---------------------------------------------------------------------

-- Stock total détenu, tous lieux et tous états confondus.
create or replace function quantite_totale(p_objet uuid)
returns integer language sql stable as $fn$
  select coalesce(sum(quantite), 0)::int from lot where objet_id = p_objet;
$fn$;

-- Stock réellement prêtable : on exclut ce qui est cassé.
create or replace function quantite_pretable(p_objet uuid)
returns integer language sql stable as $fn$
  select coalesce(sum(quantite), 0)::int
  from lot
  where objet_id = p_objet
    and etat not in ('a_reparer', 'hors_service');
$fn$;

-- Quantité ENGAGÉE sur une période.
-- Attention : ce n'est PAS la somme des réservations qui chevauchent la
-- période. Deux prêts de 4 et 3 qui ne se recouvrent pas entre eux
-- n'engagent que 4 à la fois. Il faut le PIC de chevauchement, donc
-- évaluer la charge à chaque début de réservation (la charge est une
-- fonction en escalier : son maximum est atteint sur une borne gauche).
create or replace function quantite_engagee(p_objet uuid, p_periode tstzrange)
returns integer language sql stable as $fn$
  with lignes as (
    select rl.quantite, r.periode
    from reservation_ligne rl
    join reservation r on r.id = rl.reservation_id
    where rl.objet_id = p_objet
      and r.statut in ('acceptee', 'en_cours')
      and r.periode && p_periode
  ),
  bornes as (
    select lower(p_periode) as t
    union
    select lower(periode) from lignes where lower(periode) > lower(p_periode)
  ),
  charge as (
    select b.t, coalesce(sum(l.quantite), 0) as prise
    from bornes b
    left join lignes l on l.periode @> b.t
    group by b.t
  )
  select coalesce(max(prise), 0)::int from charge;
$fn$;

create or replace function quantite_disponible(p_objet uuid, p_periode tstzrange)
returns integer language sql stable as $fn$
  select quantite_pretable(p_objet) - quantite_engagee(p_objet, p_periode);
$fn$;

-- « Quand est-ce que le matos est libre ? »
-- Première date, à partir de p_depuis, où p_quantite exemplaires sont
-- libres pendant toute la durée demandée. Les dates candidates sont les
-- fins de prêts en cours : la disponibilité ne peut remonter qu'à ce
-- moment-là.
create or replace function prochaine_disponibilite(
  p_objet    uuid,
  p_quantite integer,
  p_duree    interval,
  p_depuis   timestamptz default now()
) returns timestamptz language plpgsql stable as $fn$
declare
  v_t timestamptz;
begin
  if quantite_disponible(p_objet, tstzrange(p_depuis, p_depuis + p_duree, '[)')) >= p_quantite then
    return p_depuis;
  end if;
  for v_t in
    select distinct upper(r.periode)
    from reservation_ligne rl
    join reservation r on r.id = rl.reservation_id
    where rl.objet_id = p_objet
      and r.statut in ('acceptee', 'en_cours')
      and upper(r.periode) > p_depuis
    order by 1
  loop
    if quantite_disponible(p_objet, tstzrange(v_t, v_t + p_duree, '[)')) >= p_quantite then
      return v_t;
    end if;
  end loop;
  return null;   -- jamais libre dans l'horizon des réservations connues
end;
$fn$;

-- Garde-fou : une acceptation ne peut pas faire passer le stock en négatif.
-- Trigger de contrainte différé : il s'exécute au COMMIT, donc après
-- l'insertion des lignes, et le verrou de ligne sérialise deux
-- acceptations simultanées sur le même objet.
create or replace function verifie_dispo_reservation(p_reservation uuid)
returns void language plpgsql as $fn$
declare
  v_statut statut_resa;
  v_periode tstzrange;
  v_objet uuid;
  v_dispo integer;
  v_nom text;
begin
  select statut, periode into v_statut, v_periode
  from reservation where id = p_reservation;

  if v_statut is null or v_statut not in ('acceptee', 'en_cours') then
    return;
  end if;

  for v_objet in
    select objet_id from reservation_ligne where reservation_id = p_reservation
  loop
    perform 1 from objet where id = v_objet for update;   -- sérialisation
    v_dispo := quantite_disponible(v_objet, v_periode);
    if v_dispo < 0 then
      select nom_personnalise into v_nom from objet where id = v_objet;
      raise exception
        'Surreservation sur "%": il manque % exemplaire(s) sur la periode demandee',
        v_nom, abs(v_dispo)
        using errcode = '23514';
    end if;
  end loop;
end;
$fn$;

create or replace function trg_dispo_reservation() returns trigger
language plpgsql as $fn$
begin
  perform verifie_dispo_reservation(new.id);
  return null;
end;
$fn$;

create or replace function trg_dispo_ligne() returns trigger
language plpgsql as $fn$
begin
  perform verifie_dispo_reservation(new.reservation_id);
  return null;
end;
$fn$;

create constraint trigger reservation_dispo
  after insert or update of statut, periode on reservation
  deferrable initially deferred
  for each row execute function trg_dispo_reservation();

create constraint trigger reservation_ligne_dispo
  after insert or update of quantite, objet_id on reservation_ligne
  deferrable initially deferred
  for each row execute function trg_dispo_ligne();

-- ---------------------------------------------------------------------
-- 9. Visibilité (v1, inchangée)
-- ---------------------------------------------------------------------
create or replace function objets_visibles(p_personne uuid)
returns setof objet language sql stable as $fn$
  with mes_collectifs as (
    select collectif_id from membre where personne_id = p_personne
  )
  select o.*
  from objet o
  join acteur a on a.id = o.proprietaire_id
  where
    o.proprietaire_id = p_personne
    or o.proprietaire_id in (select collectif_id from mes_collectifs)
    or coalesce(o.visibilite, a.visibilite_defaut) = 'public'
    or (coalesce(o.visibilite, a.visibilite_defaut) = 'collectifs'
        and exists (
          select 1 from membre m
          where m.personne_id = o.proprietaire_id
            and m.collectif_id in (select collectif_id from mes_collectifs)
        ))
    or exists (
      select 1 from partage p
      where (p.objet_id = o.id or p.acteur_id = o.proprietaire_id)
        and (p.beneficiaire_id = p_personne
             or p.beneficiaire_id in (select collectif_id from mes_collectifs))
        and (p.expire_le is null or p.expire_le > now())
    );
$fn$;

-- ---------------------------------------------------------------------
-- 10. Vues d'affichage
-- ---------------------------------------------------------------------

-- Page « Mon matériel » / fiche objet : combien, où, dans quel état
create or replace view objet_etat as
select
  o.id                                   as objet_id,
  o.nom_personnalise                     as nom,
  o.categorie,
  coalesce(pe.nom, co.nom)               as proprietaire,
  l.nom                                  as lieu,
  l.ville,
  lo.etat,
  lo.quantite,
  lo.numero_serie,
  (select c.constate_le from constat c
    where c.lot_id = lo.id order by c.constate_le desc limit 1) as dernier_constat
from objet o
join acteur       a  on a.id = o.proprietaire_id
left join personne  pe on pe.id = a.id
left join collectif co on co.id = a.id
left join lot     lo on lo.objet_id = o.id
left join lieu    l  on l.id = lo.lieu_id;

-- Synthèse par objet : total, prêtable, et ce qui est dehors maintenant
create or replace view objet_synthese as
select
  o.id as objet_id,
  o.nom_personnalise as nom,
  quantite_totale(o.id)   as total,
  quantite_pretable(o.id) as pretable,
  coalesce((
    select sum(rl.quantite) from reservation_ligne rl
    join reservation r on r.id = rl.reservation_id
    where rl.objet_id = o.id and r.statut = 'en_cours'
  ), 0)::int as dehors_maintenant,
  quantite_disponible(o.id, tstzrange(now(), now() + interval '1 day', '[)')) as libre_aujourdhui
from objet o;

-- « Quand ce matériel a-t-il été loué, par qui, en quelle quantité »
create or replace view historique_prets as
select
  rl.objet_id,
  o.nom_personnalise                     as materiel,
  coalesce(pe.nom, co.nom)               as emprunteur,
  ad.type                                as emprunteur_type,
  lower(r.periode)                       as debut_prevu,
  upper(r.periode)                       as fin_prevue,
  rl.quantite,
  rl.sortie_le,
  rl.retour_le,
  rl.quantite_rendue,
  r.statut,
  r.motif,
  r.decidee_le,
  r.motif_decision
from reservation_ligne rl
join reservation r  on r.id = rl.reservation_id
join objet       o  on o.id = rl.objet_id
join acteur      ad on ad.id = r.demandeur_id
left join personne  pe on pe.id = ad.id
left join collectif co on co.id = ad.id
order by lower(r.periode) desc;

-- Demandes à traiter par un propriétaire (file d'attente du proprio)
create or replace view demandes_a_traiter as
select distinct
  r.id            as reservation_id,
  o.proprietaire_id,
  coalesce(pe.nom, co.nom) as demandeur,
  r.periode,
  r.motif,
  r.demandee_le
from reservation r
join reservation_ligne rl on rl.reservation_id = r.id
join objet o              on o.id = rl.objet_id
join acteur ad            on ad.id = r.demandeur_id
left join personne  pe on pe.id = ad.id
left join collectif co on co.id = ad.id
where r.statut = 'en_attente';

-- =====================================================================
-- 11. Bascule depuis le modèle actuel du site
-- =====================================================================
-- Le changement structurant : aujourd'hui une ligne de matériel porte
-- quantite + lieu + etat. Désormais l'objet ne les porte plus, le lot
-- les porte. La conversion est mécanique et sans perte :
--
-- insert into lot (objet_id, lieu_id, etat, quantite)
-- select m.id, m.lieu_id, coalesce(m.etat, 'non_precise'), coalesce(m.quantite, 1)
-- from   ancien_materiel m;
--
-- alter table objet drop column quantite,
--                   drop column lieu_id,
--                   drop column etat;
--
-- Ensuite, l'éclatement « 2 ici / 8 là-bas » se fait côté interface :
-- l'utilisateur scinde un lot existant, ce qui est un UPDATE de quantité
-- plus un INSERT. À encapsuler dans une fonction pour rester cohérent :
--
-- create or replace function deplacer_lot(
--   p_lot uuid, p_vers_lieu uuid, p_quantite integer
-- ) returns uuid language plpgsql as $$
-- declare v_objet uuid; v_etat etat_materiel; v_dispo integer; v_cible uuid;
-- begin
--   select objet_id, etat, quantite into v_objet, v_etat, v_dispo
--   from lot where id = p_lot for update;
--   if p_quantite > v_dispo then
--     raise exception 'Seulement % exemplaire(s) dans ce lot', v_dispo;
--   end if;
--   update lot set quantite = quantite - p_quantite, maj_le = now() where id = p_lot;
--   delete from lot where id = p_lot and quantite = 0;
--   insert into lot (objet_id, lieu_id, etat, quantite)
--   values (v_objet, p_vers_lieu, v_etat, p_quantite)
--   on conflict (objet_id, lieu_id, etat) where numero_serie is null
--     do update set quantite = lot.quantite + excluded.quantite, maj_le = now()
--   returning id into v_cible;
--   return v_cible;
-- end; $$;
--
-- Même principe pour un changement d'état (une lyre passe de 'bon' à
-- 'use') : on scinde le lot et on écrit un constat.
--
-- Points laissés volontairement à l'application :
--   - les transitions de statut autorisées (en_attente -> acceptee, etc.)
--     ne sont pas verrouillées par un trigger : à cadrer côté code, ou à
--     ajouter en table de transitions si plusieurs clients écrivent en base
--   - un retour partiel (quantite_rendue < quantite) n'ajuste pas les lots
--     automatiquement : c'est une décision humaine (perte ? casse ? oubli ?)
