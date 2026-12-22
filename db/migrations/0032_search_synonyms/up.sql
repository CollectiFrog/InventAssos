-- Words that mean the same for the search (US-1.5.3), kept by admins and moderators. One row is one
-- line of their page: « rallonge, enrouleur » works both ways, « sono : enceinte, caisson » only
-- from its first word.
create table search_synonyms (
  position integer primary key,
  terms text[] not null,
  one_way boolean not null default false,
  constraint search_synonyms_terms_ck check (cardinality(terms) between 2 and 20)
);

insert into search_synonyms (position, one_way, terms)
select row_number() over (), one_way, terms from (values
  (true, array['sono', 'enceinte', 'caisson', 'ampli', 'table de mixage', 'console son']),
  (true, array['éclairage', 'projecteur', 'PAR', 'lyre', 'spot', 'guirlande', 'console lumière']),
  (true, array['projecteur', 'PAR', 'lyre', 'spot', 'blinder', 'découpe']),
  (false, array['enceinte', 'haut-parleur', 'baffle', 'HP']),
  (false, array['caisson', 'subwoofer', 'sub']),
  (false, array['ampli', 'amplificateur']),
  (false, array['table de mixage', 'console son', 'mixette']),
  (false, array['retour de scène', 'wedge', 'bain de pieds']),
  (false, array['micro', 'microphone']),
  (false, array['boîtier de direct', 'boîte de direct', 'DI']),
  (false, array['platine', 'tourne-disque']),
  (false, array['câble', 'cordon']),
  (false, array['rallonge', 'prolongateur', 'enrouleur', 'touret']),
  (false, array['multiprise', 'bloc prises', 'pieuvre']),
  (false, array['groupe électrogène', 'générateur']),
  (false, array['machine à fumée', 'machine à brouillard', 'hazer']),
  (false, array['vidéoprojecteur', 'beamer', 'projo']),
  (false, array['projecteur', 'projo']),
  (false, array['écran', 'toile de projection']),
  (false, array['tente', 'barnum', 'tonnelle', 'chapiteau', 'vitabri']),
  (false, array['scène', 'estrade', 'podium', 'praticable']),
  (false, array['pont', 'truss', 'structure alu']),
  (false, array['pied', 'trépied']),
  (false, array['rideau', 'pendrillon']),
  (false, array['chaise', 'siège', 'banc']),
  (false, array['percolateur', 'cafetière', 'machine à café']),
  (false, array['frigo', 'réfrigérateur', 'frigidaire']),
  (false, array['tireuse', 'pompe à bière']),
  (false, array['diable', 'chariot']),
  (false, array['échelle', 'escabeau']),
  (false, array['talkie-walkie', 'radio']),
  (false, array['gaffer', 'scotch', 'adhésif']),
  (false, array['lampe', 'torche', 'frontale']),
  (false, array['barrière', 'vauban'])
) as list (one_way, terms);
