# Grille des règles RGPD applicables à AssoMatos

- **Origine** : texte du RGPD publié par la CNIL (chapitres I à V), pages, fiches, guides et délibérations PDF de cnil.fr, pages de l'EDPB. Légifrance et les PDF de l'EDPB n'ont pas pu être lus (voir « Pages non lues »).
- **Date de lecture** : 2026-12-15 (toutes les sources ci-dessous, sauf mention contraire).
- **Périmètre** : la plateforme décrite dans `.ia/agents/expert-rgpd.md` (comptes, collectifs, inventaire avec photos, lieux de stockage, mise en contact ; plus tard prêts et réservations).
- **Nature** : **Obligation** = texte de loi ; **Reco CNIL** = doctrine CNIL, écart possible si documenté ; **Bonne pratique** = conseil sans texte. *(interprétation)* marque ce que j'en déduis pour la plateforme : à confirmer quand l'enjeu est fort.
- Format d'une règle : `Règle — Nature — Pour AssoMatos — [source]`. `§n` renvoie au paragraphe ou à la section numérotés du document.

## Sources (clé → URL lue le 2026-12-15)

| Clé            | URL                                                                                                    |
|----------------|--------------------------------------------------------------------------------------------------------|
| rgpd-1         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre1 (art. 1 à 4)                    |
| rgpd-2         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre2 (art. 5 à 11)                   |
| rgpd-3         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre3 (art. 12 à 23)                  |
| rgpd-4         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre4 (art. 24 à 43)                  |
| rgpd-5         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre5 (art. 44 à 50)                  |
| registre       | https://www.cnil.fr/fr/RGPD-le-registre-des-activites-de-traitement                                    |
| role           | https://www.cnil.fr/fr/rgpd-comment-bien-identifier-son-role (06/06/2025, résume les LD 07/2020 du CEPD) |
| cloud          | https://www.cnil.fr/fr/quelles-qualifications-pour-les-acteurs-de-linformatique-en-nuage-cloud (28/05/2026) |
| dpo            | https://www.cnil.fr/fr/designation-dpo                                                                 |
| bases          | https://www.cnil.fr/fr/les-bases-legales                                                               |
| contrat        | https://www.cnil.fr/fr/les-bases-legales/contrat                                                       |
| interet-leg    | https://www.cnil.fr/fr/les-bases-legales/interet-legitime                                              |
| consentement   | https://www.cnil.fr/fr/les-bases-legales/consentement                                                  |
| info           | https://www.cnil.fr/fr/conformite-rgpd-information-des-personnes-et-transparence                       |
| acces          | https://www.cnil.fr/fr/professionnels-comment-repondre-une-demande-de-droit-dacces                     |
| effacement     | https://www.cnil.fr/fr/le-droit-leffacement-supprimer-vos-donnees-en-ligne                             |
| portabilite    | https://www.cnil.fr/fr/le-droit-la-portabilite-obtenir-et-reutiliser-une-copie-de-vos-donnees          |
| opposition     | https://www.cnil.fr/fr/le-droit-dopposition-refuser-lutilisation-de-vos-donnees                        |
| limitation     | https://www.cnil.fr/fr/le-droit-la-limitation-du-traitement-geler-lutilisation-de-vos-donnees          |
| durees         | https://www.cnil.fr/fr/les-durees-de-conservation-des-donnees                                          |
| guide-durees   | https://cnil.fr/sites/cnil/files/atoms/files/guide_durees_de_conservation.pdf (guide pratique, juillet 2020) |
| inactifs       | https://www.cnil.fr/fr/achat-de-contenus-numeriques-quelle-duree-de-conservation-des-comptes-inactifs  |
| qr-commercial  | https://www.cnil.fr/fr/questions-reponses-sur-les-referentiels-relatifs-la-gestion-des-activites-commerciales-et-des |
| guide-asso     | https://www.cnil.fr/sites/cnil/files/atoms/files/cnil-guide_association.pdf (guide de sensibilisation, postérieur à déc. 2020) |
| journalisation | https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation        |
| guide-secu     | https://www.cnil.fr/sites/default/files/2026-05/cnil_guide_securite_personnelle.pdf (version 2024, mise à jour 2026, 25 fiches) |
| s-tracer       | https://www.cnil.fr/fr/securite-tracer-les-operations                                                  |
| s-auth         | https://www.cnil.fr/fr/securite-authentifier-les-utilisateurs                                          |
| s-sauv         | https://www.cnil.fr/fr/securite-sauvegarder                                                            |
| s-chiffrer     | https://www.cnil.fr/fr/securite-chiffrer-garantir-lintegrite-ou-signer                                 |
| s-web          | https://www.cnil.fr/fr/securite-securiser-les-sites-web                                                |
| s-incidents    | https://www.cnil.fr/fr/securite-gerer-les-incidents-et-les-violations                                  |
| mdp            | https://www.cnil.fr/fr/mots-de-passe-recommandations-pour-maitriser-sa-securite                        |
| delib-mdp      | https://cnil.fr/sites/cnil/files/atoms/files/deliberation-2022-100-du-21-juillet-2022_recommandation-aux-mots-de-passe.pdf |
| violation      | https://www.cnil.fr/fr/notifier-une-violation-de-donnees-personnelles                                  |
| donnee-perso   | https://www.cnil.fr/fr/definition/donnee-personnelle                                                   |
| image          | https://www.cnil.fr/fr/cnil-direct/question/le-droit-limage-sapplique-t-il-sur-internet               |
| retrait-image  | https://www.cnil.fr/fr/demander-le-retrait-de-votre-image-en-ligne                                     |
| photo-enfant   | https://www.cnil.fr/fr/5-arguments-pour-rappeler-que-la-mise-en-ligne-dune-photo-de-votre-enfant-nest-pas-un-acte-anodin |
| cookies-loi    | https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/que-dit-la-loi                        |
| cookies-conf   | https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/comment-mettre-mon-site-web-en-conformite |
| cookies-faq    | https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/FAQ                                   |
| cookies-ld     | https://www.cnil.fr/sites/cnil/files/atoms/files/lignes_directrices_de_la_cnil_sur_les_cookies_et_autres_traceurs.pdf (délib. 2020-091) |
| cookies-reco   | https://cnil.fr/sites/default/files/2026-01/recommandation_cookies_consolidee.pdf (délib. 2020-092 consolidée au 16/01/2026) |
| mentions-leg   | https://www.cnil.fr/fr/cnil-direct/question/les-mentions-legales-sur-un-site-web-est-ce-obligatoire    |
| sous-traitance | https://www.cnil.fr/fr/sous-traitance-exemple-de-clauses                                               |
| guide-st       | https://www.cnil.fr/sites/default/files/atoms/files/rgpd-guide_sous-traitant-cnil.pdf (édition sept. 2017) |
| st-page        | https://www.cnil.fr/fr/qualification-juridique-sous-traitance                                          |
| rt-st-6        | https://www.cnil.fr/fr/responsable-de-traitement-et-sous-traitant-6-bonnes-pratiques-pour-respecter-les-donnees |
| comm-elec      | https://www.cnil.fr/fr/communication-electronique-quelles-regles                                       |
| mineurs-1      | https://www.cnil.fr/fr/recommandation-1-encadrer-la-capacite-dagir-des-mineurs-en-ligne                |
| mineurs-4      | https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans |
| aipd           | https://www.cnil.fr/fr/ce-quil-faut-savoir-sur-lanalyse-dimpact-relative-la-protection-des-donnees-aipd |
| aipd-liste     | https://www.cnil.fr/fr/analyse-dimpact-relative-la-protection-des-donnees-publication-dune-liste-des-traitements-pour |
| aipd-oui       | https://www.cnil.fr/sites/default/files/atoms/files/liste-traitements-avec-aipd-requise-v2.pdf         |
| aipd-non       | https://www.cnil.fr/sites/cnil/files/atoms/files/liste-traitements-aipd-non-requise.pdf                |
| transferts     | https://www.cnil.fr/fr/transferer-des-donnees-hors-de-lue                                              |
| anonymisation  | https://www.cnil.fr/fr/technologies/lanonymisation-de-donnees-personnelles (19/05/2020, lu le 2026-12-16) |
| cjue-c210      | https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:62016CJ0210 (CJUE, 5 juin 2018, Wirtschaftsakademie, « page fan » ; lu le 2026-12-20) |

## 1. Responsable de traitement, DPO, registre

- **R1.1** Le responsable de traitement (RT) est la personne qui fixe le « pourquoi » et le « comment » ; c'est une question de faits, pas de contrat ; la CNIL peut requalifier — Obligation — L'association Collecti'FROG, personne morale, est RT de la plateforme, en pratique incarnée par son représentant légal ; documenter cette analyse — [rgpd-1 art. 4.7] [role] [guide-asso]
- **R1.2** Responsables conjoints : décision commune, ou décisions séparées mais complémentaires sans lesquelles le traitement n'aurait pas lieu ; accord écrit répartissant les obligations, mis à disposition des personnes, qui peuvent agir contre chacun — Obligation (art. 26) — Voir R1.11 pour les collectifs — [role] [rgpd-4]
- **R1.3** DPO obligatoire seulement pour : organisme public ; suivi régulier et systématique à grande échelle ; données sensibles ou pénales à grande échelle — Obligation (art. 37) — Pas obligatoire ici ; la CNIL conseille aux associations de confier à une personne le suivi de la conformité (« référent ») — [rgpd-4] [guide-asso]
- **R1.4** Si un DPO est désigné, il faut lui garantir compétences, moyens et indépendance, et le déclarer à la CNIL par téléservice — Obligation — Ne pas nommer « DPO » un bénévole sans ces garanties ; parler de « référent » — [dpo]
- **R1.5** Registre des activités de traitement obligatoire pour tout organisme, quelle que soit sa taille ; la dérogation < 250 salariés ne couvre pas les traitements non occasionnels — Obligation (art. 30) — Registre obligatoire : la plateforme est un traitement permanent — [registre] [rgpd-4]
- **R1.6** Une fiche par activité : RT (et responsable conjoint s'il existe), finalités, personnes, données, personnes habilitées et destinataires (sous-traitants inclus), transferts, durées (active et archive), mesures de sécurité ; forme écrite libre — Obligation — Fiches : comptes, collectifs, inventaire, mise en contact, journal, e-mails, demandes de droits, violations — [registre] [guide-asso]
- **R1.7** La CNIL propose un modèle de registre simplifié (format ODS) pour les petites structures, dont les associations — Reco CNIL — Partir de ce modèle (fichier non ouvert) — [registre]
- **R1.8** Le registre est un document interne, à présenter à la CNIL sur demande — Obligation (art. 30.4) — Le tenir à jour à chaque nouvelle fonctionnalité (prêts, réservations) — [rgpd-4]
- **R1.9** Principes : finalité déterminée, minimisation, exactitude, conservation limitée, sécurité, et capacité à démontrer la conformité — Obligation (art. 5) — Toute donnée collectée doit servir une finalité écrite au registre — [rgpd-2]
- **R1.10** Protection des données dès la conception et par défaut — Obligation (art. 25) — Par défaut, montrer le moins possible (ex. : adresse exacte au seul propriétaire, téléphone masqué) — [rgpd-4]
- **R1.11** Statut des collectifs — *(interprétation, tranchée à titre provisoire)* — Collecti'FROG fixe seule les finalités et les moyens essentiels (données collectées, durées, destinataires, règles de visibilité) et chaque personne ouvre son compte directement auprès d'elle : Collecti'FROG est RT unique de la plateforme ; les collectifs et leurs gestionnaires sont des utilisateurs et des destinataires des données utiles. Un collectif devient RT distinct de tout usage hors plateforme (export, fichier de membres réutilisé). La lecture « logiciel en ligne » (collectif RT, Collecti'FROG sous-traitant) deviendrait plausible si les collectifs importaient leurs propres fichiers ou paramétraient les données collectées ; la co-responsabilité, s'ils décidaient avec Collecti'FROG de finalités ou de moyens — LD 07/2020 du CEPD non lues ; à faire valider par un juriste — [role] [cloud]
- **R1.13** Protection par défaut : les données ne sont pas rendues accessibles à un nombre indéterminé de personnes physiques sans l'intervention de la personne concernée — Obligation (art. 25.2) — Partage hors des collectifs (V1.3) : jamais par défaut ; « tous les membres de la plateforme » seulement par un choix actif de la personne (son matériel perso) ou d'un responsable (matériel du collectif) — [rgpd-4] (relu le 2026-12-20)
- **R1.14** Paramétrer un traitement offert par une plateforme peut faire de l'utilisateur un responsable conjoint : l'administrateur d'une page fan qui choisit, par des filtres, l'audience et les catégories de personnes visées participe à la détermination des finalités et des moyens (points 36, 39) ; la simple utilisation du service ne suffit pas (point 35) ; la responsabilité conjointe n'est pas forcément équivalente (point 43). La CNIL range les destinataires parmi les moyens essentiels — Obligation (jurisprudence CJUE) + Reco CNIL — Le responsable d'un collectif qui choisit qui voit l'inventaire du collectif fait un tel paramétrage ; R1.11 tient à titre provisoire car Collecti'FROG fixe les niveaux, le contenu de la fiche et ses exclusions, et les données d'une fiche de collectif sont très peu personnelles *(interprétation)* — [cjue-c210] [role] (lus le 2026-12-20) — [juriste]
- **R1.12** Demande de communication par un tiers autorisé (police, administration) : demande écrite fondée sur un texte qui vise ce demandeur ; ne transmettre que ce que le texte prévoit, de façon sécurisée ; garder trace de la demande et de la réponse ; une demande par simple téléphone ne suffit pas — Reco CNIL — Procédure à écrire pour Collecti'FROG — [guide-asso]

## 2. Bases légales par traitement

- **R2.1** Tout traitement repose sur une des six bases légales, choisie avant de commencer — Obligation (art. 6) — Écrire la base de chaque traitement dans le registre et la politique — [rgpd-2] [bases] [guide-asso]
- **R2.2** Base « contrat » : seulement si le traitement est objectivement nécessaire au service demandé ; le mentionner dans des CGU ne suffit pas — Obligation — Vaut pour le service gratuit *(interprétation)* — [contrat]
- **R2.3** Compte utilisateur (nom, e-mail, mot de passe) : contrat — Obligation / *(interprétation)* — Données strictement nécessaires seulement ; le téléphone n'en fait pas partie — [contrat]
- **R2.4** Adhésion à un collectif (demande, validation, rôle) : contrat — *(interprétation)* — C'est le service demandé ; les gestionnaires du collectif sont destinataires des données utiles — [contrat]
- **R2.5** Inventaire (objets, propriétaire, lieu) : contrat — *(interprétation)* — Données de personnes liées aux objets limitées au nécessaire — [contrat]
- **R2.6** Mise en contact entre membres : contrat — *(interprétation)* — Le message et l'identité de l'expéditeur vont au destinataire ; pas d'autre usage — [contrat]
- **R2.7** Photos d'objets : contrat — *(interprétation)* — Une personne identifiable sur la photo relève d'un autre régime (voir §6) — [contrat] [retrait-image]
- **R2.8** Téléphone facultatif visible par d'autres membres : consentement (libre, spécifique, retirable aussi simplement qu'il a été donné, prouvable) — Obligation si cette base est retenue — Case non cochée par défaut, retrait à tout moment *(interprétation sur le choix de base)* — [consentement] [rgpd-2 art. 7]
- **R2.9** Journal des actions (sécurité, preuve) : intérêt légitime, après mise en balance avec les attentes raisonnables des personnes — Obligation (art. 6.1.f) — La sécurité du réseau et des informations est un intérêt légitime cité par la CNIL ; documenter la mise en balance — [interet-leg]
- **R2.10** E-mails transactionnels (bienvenue, alerte de compte, réinitialisation de mot de passe) : exécution du contrat, sans consentement — Reco CNIL — Aucun contenu promotionnel dedans, sinon c'est de la prospection — [comm-elec]
- **R2.11** Prospection commerciale par e-mail vers des particuliers : consentement préalable (CPCE L.34-5) — Obligation — Sans objet tant qu'il n'y a ni newsletter ni promotion — [comm-elec] [guide-asso]
- **R2.12** Un consentement n'est pas libre si le refus prive du service — Obligation — Ne jamais conditionner l'accès au compte à une option (téléphone, visibilité) — [consentement]
- **R2.14** Consentement univoque : déclaration ou acte positif clair ; ni case pré-cochée, ni inaction (absence de réponse) ; le RT doit pouvoir prouver le consentement (date, conditions de recueil) — Obligation (art. 4.11, 7.1) + Reco CNIL — Un téléphone saisi sans choix explicite de partage ne peut pas être réputé partagé : masqué jusqu'à ce que la personne active le partage ; garder la date du choix *(interprétation)* — [consentement] (relu le 2026-12-16)
- **R2.15** Base « contrat » d'un service à plusieurs éléments : la nécessité s'évalue séparément pour chacun, au regard des attentes mutuelles (y compris la façon dont le service est présenté) ; tout changement important (données, destinataires, durées) oblige à refaire l'évaluation — Reco CNIL — Partage de son matériel perso avec toute la plateforme, nom compris : défendable sur le contrat si c'est la personne qui le demande, que le service le décrit (CGU) et que le choix est réversible ; le consentement reste possible, les conditions R2.12 et R2.14 étant déjà remplies par la conception ; écrire le choix au registre *(interprétation)* — [contrat] (relu le 2026-12-20)
- **R2.13** Une association peut écrire à ses membres sur la vie de l'association (événements, lettre) s'ils en ont été informés à la collecte et peuvent s'y opposer simplement et gratuitement à chaque envoi (lien de désinscription) — Reco CNIL — Vaut pour une future lettre de Collecti'FROG à ses adhérents ; pour les autres utilisateurs, à requalifier (R2.11) *(interprétation)* — [guide-asso]

## 3. Information des personnes (art. 12 et 13)

- **R3.1** Information concise, transparente, compréhensible, aisément accessible, en termes clairs, adaptée au public — Obligation (art. 12) — Politique de confidentialité courte, en français simple, lien visible — [rgpd-3] [info] [guide-asso]
- **R3.2** Contenu obligatoire : identité et coordonnées du RT ; contact DPO ou référent ; finalités et base légale de chacune ; intérêt légitime poursuivi s'il est invoqué ; destinataires — Obligation (art. 13.1) — Nommer les destinataires : membres du collectif, gestionnaires, sous-traitants — [rgpd-3] [guide-asso]
- **R3.3** Contenu obligatoire (suite) : durées ou critères, par phase (base active, archive) ; droits ; retrait du consentement ; réclamation à la CNIL ; caractère obligatoire ou facultatif des données et conséquences d'un refus — Obligation (art. 13.2) — Indiquer quels champs sont facultatifs (téléphone) — [rgpd-3] [info] [guide-durees]
- **R3.4** Transferts hors UE et décisions automatisées : à mentionner seulement s'ils existent — Obligation (art. 13.1.f, 13.2.f) — Écrire « aucun transfert hors UE » si c'est vérifié (§16) — [rgpd-3]
- **R3.5** Moment : lors de la collecte directe (formulaire), puis à chaque changement substantiel (nouvelle finalité, nouveaux destinataires, violation) — Obligation / Reco CNIL — Au formulaire d'inscription, et avant d'ouvrir prêts et réservations — [info]
- **R3.6** Information par niveaux : l'essentiel (RT, finalité, droits) sous le formulaire, renvoi vers la mention complète ; les durées peuvent figurer au second niveau — Reco CNIL — Information distincte des CGU — [info] [guide-asso] [guide-durees]
- **R3.7** Un contact dédié aux données personnelles doit exister — Reco CNIL — Adresse ou formulaire spécifique, cité dans la politique et les mentions légales — [info] [acces] [guide-asso]

## 4. Droits des personnes

- **R4.1** Délai de réponse : un mois après réception, prolongeable de deux mois si la demande est complexe, en prévenant la personne dans le premier mois (trois mois au plus en tout) ; refus motivé avec voies de recours — Obligation (art. 12.3, 12.4) — Procédure interne pour ne pas dépasser le mois — [rgpd-3] [acces] [guide-asso]
- **R4.2** Gratuité, sauf demande manifestement infondée ou excessive — Obligation (art. 12.5) — [acces]
- **R4.3** Identité : vérification « par tout moyen » ; une demande faite depuis le compte authentifié peut suffire ; pièce d'identité seulement en cas de doute raisonnable — Reco CNIL — Ne pas exiger de pièce d'identité par défaut — [acces] [effacement]
- **R4.4** Accès : confirmer le traitement, donner les informations de l'art. 15 et une copie des données ; lister des catégories ne suffit pas — Obligation (art. 15) — Masquer les données de tiers (autres membres) dans les messages communiqués — [acces]
- **R4.5** Rectification des données inexactes ou incomplètes — Obligation (art. 16) — Profil modifiable par l'utilisateur — [rgpd-3]
- **R4.6** Effacement : quand les données ne sont plus nécessaires, retrait du consentement, opposition fondée, traitement illicite, données collectées sur un mineur — Obligation (art. 17) — Suppression de compte possible par l'utilisateur — [effacement] [rgpd-3]
- **R4.7** Limites de l'effacement : liberté d'expression, obligation légale, archives d'intérêt public, constatation ou défense de droits en justice — Obligation (art. 17.3) — Fonde ce qui peut être gardé après suppression (R5.3) — [rgpd-3] [retrait-image]
- **R4.8** Portabilité : données fournies par la personne (et issues de son activité) quand la base est contrat ou consentement, en format structuré lisible par machine (CSV, JSON), sans porter atteinte aux droits des tiers — Obligation (art. 20) — Export des données du compte et de ses objets — [portabilite] [guide-asso]
- **R4.9** Opposition : pour les traitements fondés sur l'intérêt légitime, pour un motif tenant à la situation de la personne, sauf motifs légitimes impérieux — Obligation (art. 21) — Concerne le journal des actions ; sans motif pour la prospection — [opposition] [rgpd-3]
- **R4.10** Limitation : gel des données pendant la vérification d'une contestation (exactitude, opposition) ou à la demande de la personne qui veut les garder — Obligation (art. 18) — Ex. : dépublier une photo contestée le temps d'examiner la demande — [limitation]
- **R4.11** Notifier rectification, effacement ou limitation aux destinataires, sauf effort disproportionné — Obligation (art. 19) — Ex. : gestionnaires de collectifs ayant reçu des données — [rgpd-3]
- **R4.12** Si un compte en ligne existe, permettre d'exercer ses droits depuis ce compte — Bonne pratique (CNIL) — [guide-asso]
- **R4.13** Effacement « dans les meilleurs délais et au plus tard dans un délai d'un mois », porté à trois mois seulement si la demande est complexe, en informant la personne des raisons — Obligation (art. 12.3, 17.1) — La suppression de compte en libre-service n'est pas une demande complexe : purge à un mois au plus ; seules restent les données de R5.3 et le journal jusqu'à son échéance *(interprétation)* — [effacement] [rgpd-3]
- **R4.14** Accès et portabilité depuis le compte : un export ne remplace pas la réponse complète de l'art. 15 (finalités, destinataires, durées, droits) ; il couvre aussi les messages envoyés et reçus et les journaux qui concernent la personne (connexions), données de tiers masquées ; il ne donne pas à la personne plus que ce qu'elle a le droit de voir dans le service (ex. : adresse exacte d'un lieu dont elle n'est pas propriétaire) — Obligation (art. 15, 20.4) + *(interprétation)* — [acces] [portabilite]

- **R4.15** Vérification d'identité pour une suppression depuis le compte : se réauthentifier (mot de passe, ou lien de connexion à usage unique et de courte durée envoyé à l'adresse déjà validée du compte) suffit ; pas de pièce d'identité par défaut — *(interprétation de R4.3 et R12.14)* — [acces] [effacement] [delib-mdp §35]
- **R4.16** Conditions à la suppression en libre-service (ex. : objets d'autrui dans ses lieux, dernier responsable d'un collectif) : admissibles comme étape pratique si la raison est dite, si la personne peut lever l'obstacle, et si, à défaut, l'effacement reste obtenu sous un mois par le contact données personnelles ; un refus de l'effacement lui-même doit être motivé avec les voies de recours — Obligation (art. 12.2 faciliter l'exercice, 12.3, 12.4) + *(interprétation)* — [rgpd-3] [effacement]

## 5. Durées de conservation

- **R5.1** Toute donnée a une durée fixée dès le départ, ou des critères pour la fixer ; cycle : base active, archivage intermédiaire éventuel, archivage définitif éventuel ; à la fin, suppression ou anonymisation irréversible — Obligation (art. 5.1.e) — Une durée par catégorie, écrite au registre et dans la politique — [durees] [guide-durees] [guide-asso]
- **R5.2** Archivage intermédiaire : seulement pour une obligation légale ou un contentieux possible, séparé de la base active (physiquement ou par habilitations), consultation ponctuelle et motivée par des personnes habilitées — Reco CNIL — Pas d'archivage « au cas où » — [durees] [qr-commercial] [guide-asso]
- **R5.3** Après suppression du compte, on peut garder seulement ce qu'impose une obligation légale ou ce qui sert de preuve, dans la limite de la prescription, en archive séparée — Reco CNIL — Le reste est supprimé ou anonymisé *(interprétation)* — [qr-commercial] [contrat] [effacement]
- **R5.4** Comptes inactifs : suppression après 2 ans sans action de l'utilisateur ; prévenir avant l'échéance — Reco CNIL (référentiel commercial, appliqué par analogie) — Repère retenu : 2 ans, avec e-mail d'avertissement *(interprétation)* — [qr-commercial] [inactifs]
- **R5.5** Journaux de sécurité et de traçabilité : 6 mois à 1 an glissants ; plus long seulement pour obligation légale, contentieux, contrôle interne (jusqu'à 3 ans) ou analyse post-incident, documentés ; jamais sans limite — Reco CNIL — Durée par défaut 6 à 12 mois — [journalisation] [s-tracer] [guide-secu fiche 16]
- **R5.6** Les journaux ne doivent pas prolonger la conservation des données du traitement principal ni contenir de mots de passe, d'empreintes ou d'identifiants non reconnus — Reco CNIL — Le journal ne garde que des identifiants — [journalisation] [guide-secu fiche 16] [delib-mdp §64]
- **R5.7** Messages entre membres : aucun repère chiffré dans les sources CNIL lues (guide des durées, guide sécurité, guide associations, référentiels) ; sans texte ni référentiel, le RT fixe lui-même une durée ou un critère selon la finalité et documente son analyse — Obligation (principe) + Reco CNIL (méthode) — Point tranché : c'est une décision de Collecti'FROG, à écrire au registre ; critère cohérent avec la finalité (le contact au sujet d'un objet), par exemple suppression avec le compte, ou un délai après le dernier message aligné sur R5.4 *(interprétation)* — [guide-durees §2.1] [durees]
- **R5.8** Sauvegardes : aucune durée chiffrée dans le guide sécurité 2024 (fiche 17) ni dans le guide des durées ; elles restent soumises au principe de durée limitée ; le sous-traitant applique les durées que le RT lui communique ; prévoir une purge automatique et vérifier l'effectivité des suppressions — Obligation (principe) + Reco CNIL — Rotation courte et documentée, pour que les données supprimées disparaissent des sauvegardes à son terme et ne reviennent pas en cas de restauration *(interprétation)* — [s-sauv] [guide-secu fiche 17] [guide-durees §1.7, §2.5]
- **R5.9** Les durées recommandées par la CNIL sont un repère : on peut s'en écarter en documentant le choix ; les appliquer vaut présomption de conformité — Reco CNIL — [durees]
- **R5.10** Une même donnée utilisée par deux traitements peut avoir deux durées distinctes — Reco CNIL — Ex. : l'identifiant d'un auteur dans le journal (sécurité) et dans le compte (service) — [durees] [guide-durees §2.7]
- **R5.12** Historique d'un objet : peut vivre aussi longtemps que l'objet pour sa propre finalité (traçabilité du matériel), mais ne doit pas prolonger la conservation des données d'une personne au-delà de son compte : à la purge du compte, ses traces dans l'historique (nom, et identifiant quand plus rien ne le justifie) sont supprimées ou anonymisées — *(interprétation par analogie avec R5.6 et R5.10)* — [journalisation] [guide-durees §2.7]
- **R5.13** Objets d'un compte supprimé : un objet lié à une personne nommée est une donnée personnelle (R7.2) ; les « archiver » sans finalité ni durée est contraire à R5.2 ; à la purge, ils sont supprimés, ou détachés de la personne s'ils passent légitimement à un collectif ; adresses des lieux personnels supprimées — *(interprétation)* — [durees] [donnee-perso]
- **R5.14** Anonymisation ≠ pseudonymisation : remplacer un nom par un identifiant propre à la personne est une pseudonymisation (données toujours personnelles) ; l'anonymisation est irréversible et ne permet ni d'isoler une personne, ni de relier des jeux de données, ni d'inférer — Reco CNIL (avis G29 05/2014) — « un compte supprimé » avec l'identifiant conservé = pseudonymisation : admissible pour la durée propre du journal (R5.10), pas au-delà ; dans un historique qui vit avec l'objet, l'identifiant doit disparaître à l'échéance du journal ; même libellé pour tous les comptes supprimés *(interprétation)* — [anonymisation]
- **R5.15** Identifiant de l'auteur gardé sur une donnée partagée (ex. : `created_by` d'un modèle du catalogue) : donnée personnelle pseudonymisée ; elle demande une finalité écrite au registre (ex. : modération), une mention dans la politique, et ne survit pas au compte : à la purge, le lien est effacé ; seul le journal peut garder l'identifiant jusqu'à sa propre échéance — Obligation (art. 5.1.b, 5.1.e, 13, 30) + *(interprétation de R5.12 et R5.14)* — [rgpd-2] [anonymisation] [journalisation]
- **R5.11** Anciens membres d'une association : données supprimées ou archivées 3 ans après la fin de l'adhésion — Reco CNIL — Vaut pour les adhérents de Collecti'FROG ; pour les comptes de la plateforme, R5.4 reste le repère *(interprétation)* — [guide-asso]

## 6. Photos et contenus mis en ligne

- **R6.1** Les photos portent souvent des métadonnées, dont l'heure et la géolocalisation — Reco CNIL (constat) — Le GPS d'une photo prise chez soi révèle l'adresse que la plateforme cache : retirer ces métadonnées avant diffusion *(interprétation, minimisation art. 5.1.c)* — [photo-enfant] [rgpd-2]
- **R6.2** L'image (et la voix) d'une personne identifiable est une donnée personnelle — Obligation — Une photo d'objet où figure une personne reconnaissable fait entrer cette personne dans le traitement — [retrait-image] [donnee-perso] [guide-asso]
- **R6.3** Droit à l'image (art. 9 du Code civil) : publier l'image d'une personne suppose son accord, de préférence écrit et pour un usage précis ; pour un mineur, l'accord des parents, avec une vigilance particulière — Obligation — Les CGU doivent interdire ou encadrer les photos de personnes *(interprétation)* — [image] [retrait-image] [guide-asso]
- **R6.4** Une personne peut demander au site de dépublier son image (effacement RGPD) ; à défaut de réponse sous un mois, plainte à la CNIL — Obligation — Prévoir un moyen de signaler une photo et de la retirer vite — [retrait-image] [image]
- **R6.5** Le RT reste responsable des données personnelles que les utilisateurs publient sur sa plateforme *(interprétation)* — le régime d'hébergeur de la LCEN (retrait sur signalement, conservation des données d'identification des auteurs) n'a pas pu être lu sur Légifrance — [juriste]
- **R6.7** Signalement : une personne visible sur une photo n'a pas forcément de compte ni accès à l'inventaire (réservé aux collectifs) ; un canal ouvert à tous (contact données personnelles) doit permettre de demander le retrait, avec réponse sous un mois — Obligation (art. 12.3, 17, 21) + *(interprétation)* — [retrait-image] [info]
- **R6.8** Hébergeur de contenus : un service qui stocke des contenus de ses utilisateurs peut relever de la LCEN (conservation des données d'identification des contributeurs, décret n° 2021-1362 et durées associées) et du règlement (UE) 2022/2065 sur les services numériques (mécanisme de notification, motivation des retraits) ; ces obligations peuvent imposer de garder certaines données après suppression du compte — textes non lus (Légifrance et EUR-Lex inaccessibles ; nouvel essai le 2026-12-16 : EUR-Lex vide, data.consilium.europa.eu refusé). Selon une recherche (non vérifié sur le texte), l'art. 16 du règlement 2022/2065 viserait tout hébergeur quelle que soit sa taille : mécanisme électronique de notification facile d'accès, identification du notifiant permise mais non exigée ; l'art. 17 imposerait de motiver un retrait auprès de l'auteur — [juriste]
- **R6.6** Les zones de texte libre sont une source de données non nécessaires ; les éviter ou les encadrer — Reco CNIL — Descriptions d'objets et messages : rappeler de ne pas y mettre de données personnelles inutiles *(interprétation)* — [guide-secu fiche 11]

## 7. Adresses des lieux de stockage et téléphone

- **R7.1** Une adresse postale permet d'identifier indirectement une personne : c'est une donnée personnelle ; les coordonnées d'une association ou d'une entreprise (adresse, standard, courriel générique) n'en sont pas — Obligation (définition art. 4.1) + Reco CNIL — Adresse d'un lieu chez un particulier = donnée personnelle ; local d'une association = non, mais la traiter pareil *(interprétation)* — [donnee-perso] [rgpd-1] [guide-asso]
- **R7.2** Le croisement de données peut identifier (ex. : ville + nom du propriétaire + objet) — Obligation (définition) — Même la ville seule, liée à un nom, reste une donnée personnelle — [donnee-perso] [guide-asso]
- **R7.3** Minimisation et protection par défaut : ne montrer à chacun que ce qui lui sert — Obligation (art. 5, 25) — La règle « rue visible du seul propriétaire, ville pour les autres » y répond *(interprétation)* — [rgpd-2] [rgpd-4]
- **R7.4** Téléphone : donnée personnelle, facultative, visible par d'autres membres — Obligation (information art. 13, consentement art. 7 si retenu) — Dire qui le voit ; option de le masquer à tout moment — [donnee-perso] [consentement]
- **R7.5** Un membre ne peut obtenir la liste des autres adhérents que si les statuts le prévoient et en lien direct avec l'activité — Reco CNIL — La visibilité des membres d'un collectif entre eux doit faire partie du service décrit, être annoncée et limitée au nécessaire *(interprétation)* — [guide-asso]

- **R7.6** Élargir l'audience d'une donnée montrée sur consentement ou avec un accord (téléphone, image d'une personne) : le consentement est spécifique et l'accord à l'image vaut pour un usage précis ; ouvrir la même donnée à un public plus large (collectifs partenaires, toute la plateforme) demande un nouvel accord — Obligation (art. 4.11, 7) + Obligation (art. 9 C. civ.) — Le téléphone d'une personne ou d'un collectif reste hors des fiches vues hors du collectif ; les CGU disent que l'accord d'une personne photographiée doit couvrir un éventuel partage *(interprétation)* — [consentement] [image]

## 8. Cookies et traceurs

- **R8.1** Consentement préalable à tout traceur, sauf ceux qui ont pour finalité exclusive la communication électronique ou sont strictement nécessaires au service demandé (art. 82 loi Informatique et Libertés) ; être connecté à un compte ne dispense pas du consentement — Obligation — Pas de bandeau s'il n'y a que des traceurs exemptés *(interprétation)* — [cookies-ld §46] [cookies-reco 1.2] [cookies-loi]
- **R8.2** Exemptés : traceurs d'authentification (dont sécurité de l'authentification), traceurs conservant le choix sur les cookies, équilibrage de charge — Reco CNIL — Le cookie de session est exempté — [cookies-ld §48-49]
- **R8.3** Exemptés : traceurs de personnalisation de l'interface (langue, présentation du service) quand elle est intrinsèque et attendue ; un cookie qui ne stocke que la langue préférée n'est même pas un traitement de données personnelles soumis au RGPD — Reco CNIL — Point tranché : le cookie qui ne stocke que le thème clair/sombre est exempté (même cas que la langue) s'il ne sert qu'à cela et ne porte aucun identifiant *(interprétation par analogie directe)* — [cookies-ld §49] [cookies-reco §5]
- **R8.4** Les exemptions s'interprètent strictement : un traceur exempté ne sert qu'à sa finalité exemptée ; un même traceur à double usage exige le consentement ; un traceur par finalité — Reco CNIL — Tout outil de statistiques, vidéo intégrée, bouton social ou contenu tiers futur demande consentement ou revue avant ajout — [cookies-ld §47-48, §51] [cookies-reco §6] [guide-asso]
- **R8.5** Traceurs exemptés : l'art. 82 n'impose pas d'en informer, mais la CNIL le recommande (ex. : dans la politique de confidentialité) — Reco CNIL — Lister les deux cookies, leur finalité et leur durée — [cookies-reco §5] [cookies-conf]
- **R8.6** Accepter des CGU ne vaut jamais consentement aux traceurs — Obligation — [cookies-loi]
- **R8.7** Cookies avec les attributs « HttpOnly » et « Secure » — Reco CNIL (sécurité) — [s-web] [guide-secu fiche 10]
- **R8.8** Durées : aucune durée maximale générale pour les traceurs exemptés ; les 13 mois visent la durée de vie des traceurs de mesure d'audience exemptés (non prorogée à chaque visite, données gardées 25 mois au plus) ; garder le choix de consentement ou de refus 6 mois est une bonne pratique — Reco CNIL — Point tranché : session = durée de la session d'authentification ; thème = durée limitée à fixer et à indiquer, 13 mois étant un repère par analogie *(interprétation)* — [cookies-reco §2.3, §5]

## 9. Mentions légales (LCEN)

- **R9.1** Tout site web doit permettre d'identifier son responsable (éditeur) et son hébergeur (loi pour la confiance dans l'économie numérique, 2004) — Obligation — Page « Mentions légales » — [mentions-leg]
- **R9.2** Les mentions légales sont distinctes de l'information RGPD des personnes — Reco CNIL — Deux pages ou deux sections — [mentions-leg]
- **R9.3** Détail des mentions (dénomination et siège de l'association, directeur de la publication, nom, adresse et téléphone de l'hébergeur) : texte non lu — l'article (désormais art. 1-1 de la LCEN depuis la loi SREN du 21 mai 2024, selon une recherche) n'a pas pu être lu sur Légifrance — [juriste]
- **R9.4** Hébergement par un particulier bénévole : publier son nom et ses coordonnées comme « hébergeur » pose question ; aucune source lue — [juriste]

## 10. CGU

- **R10.1** Le RGPD n'impose pas de CGU ; elles ne créent pas à elles seules de base légale (une mention dans les CGU ne rend pas un traitement nécessaire) — Obligation (lecture de l'art. 6) — [contrat]
- **R10.3** Transfert de propriété d'un objet (personne → collectif) à la suppression du compte : question de droit des biens et des contrats, pas de RGPD ; la suppression d'un compte ne vaut pas en soi transfert de propriété, et une clause de CGU ne remplace pas la volonté claire de donner ; le fait que l'objet soit rangé dans un lieu du collectif n'en fait pas le propriétaire — *(interprétation, droit civil non lu)* — Volet RGPD : information de la personne avant confirmation et détachement de ses données de l'objet transféré (R5.12, R5.13) — [juriste]
- **R10.4** « En créant un compte, vous acceptez les CGU » : neutre au regard du RGPD si cette acceptation ne sert ni de base aux traitements ni de consentement (téléphone, traceurs) et si la politique de confidentialité est présentée comme une information, non comme un texte « accepté » — Obligation (art. 6, 7) + Reco CNIL — Validité civile de ce mode d'acceptation : [juriste] — [contrat] [consentement] [cookies-loi] [info]
- **R10.2** Les CGU décrivent utilement le service (ce qui fonde la base « contrat »), les règles de contenu (photos de personnes, contenus illicites), l'âge minimum, la suspension de compte et le signalement — Bonne pratique — Garder la politique de confidentialité séparée — [contrat] [info] [mineurs-1]

## 11. Sous-traitants (art. 28)

- **R11.1** Sous-traitant = personne physique ou morale (entreprise, association…) qui traite pour le compte du RT, sur ses instructions ; s'il fixe lui-même finalités et moyens, il devient RT ; indices : niveau d'instruction, contrôle du RT, expertise propre, transparence envers les personnes — Obligation (art. 4.8, 28.10) — Qualifier : hébergeur, fournisseur d'e-mail, stockage des sauvegardes — [role] [rgpd-4] [st-page] [guide-st]
- **R11.2** Choisir des sous-traitants offrant des garanties suffisantes (compétence, fiabilité, moyens) et connaître leurs mesures de sécurité ; considérer toute la chaîne (sous-traitants ultérieurs) — Obligation (art. 28.1, 28.4) — [rgpd-4] [role] [guide-secu fiche 14]
- **R11.3** Contrat écrit (format électronique admis) : objet, durée, nature, finalité, types de données, catégories de personnes, et obligations : instructions documentées, confidentialité, sécurité, autorisation des sous-traitants ultérieurs, aide aux droits et à la sécurité, suppression ou restitution en fin de contrat, audits ; il doit dire concrètement comment, pas recopier le RGPD — Obligation (art. 28.3, 28.9) — [rgpd-4] [rt-st-6] [role] [guide-st]
- **R11.4** Fournisseurs du marché : leurs conditions types peuvent suffire si elles couvrent l'art. 28.3 ; un petit RT face à un grand prestataire reste responsable de les vérifier — Reco CNIL — Garder une copie datée des conditions acceptées *(interprétation)* — [rt-st-6] [role]
- **R11.5** Le sous-traitant notifie toute violation au RT dans les meilleurs délais ; le délai (en heures) est à fixer au contrat — Obligation (art. 33.2) + Reco CNIL (clauses) — [sous-traitance] [guide-st] [guide-secu fiche 14]
- **R11.6** Statut du bénévole qui héberge — *(interprétation, tranchée à titre provisoire)* — Critère : qui maîtrise l'infrastructure. (a) Il agit comme bénévole de l'association sur des serveurs ou comptes dont Collecti'FROG garde la maîtrise (accès, restitution) : personne agissant sous l'autorité du RT (art. 29), avec engagement de confidentialité et instructions écrites. (b) Il fournit à titre personnel sa propre machine ou son propre hébergement : sous-traitant personne physique, avec acte art. 28.3 et, pour lui, registre des traitements faits pour le compte de l'association (art. 30.2). Dans les deux cas, un écrit couvrant le contenu de l'art. 28.3 convient ; il ne réutilise pas les données pour lui-même sans autorisation écrite — LD 07/2020 du CEPD non lues ; à faire valider par un juriste — [rgpd-4] [st-page] [guide-st]

## 12. Sécurité (art. 32)

- **R12.1** Mesures techniques et organisationnelles adaptées au risque — Obligation (art. 32) — Le guide sécurité CNIL (2024, mis à jour 2026, 25 fiches) est le socle de référence — [rgpd-4] [guide-secu]
- **R12.2** Mots de passe jamais stockés en clair : fonction non réversible, réputée sûre, avec sel aléatoire d'au moins 128 bits par utilisateur et paramètres de coût (bcrypt, scrypt, Argon2, PBKDF2) ; MD5 et SHA-1 proscrits ; paramètres revus selon l'état de l'art — Reco CNIL — [delib-mdp §48-49] [mdp] [s-chiffrer]
- **R12.3** Complexité : 80 bits pour un mot de passe seul (12 caractères de 4 types, ou 14 de 3 types, ou 7 mots) ; 50 bits avec restriction d'accès (8 caractères de 3 types, ou 5 mots) — restriction : temporisation de plus d'une minute après 5 échecs et 25 essais par 24 h au plus, ou plafond (ex. 10 essais par heure), ou captcha, ou blocage après 10 échecs au plus — Reco CNIL — [delib-mdp §41-43] [guide-secu fiche 4]
- **R12.4** Pas de renouvellement périodique imposé aux utilisateurs ; il reste demandé pour les comptes administrateurs, avec une entropie plus élevée — Reco CNIL — Le guide associations parle encore de mots de passe « renouvelés régulièrement » : la délibération 2022-100, plus récente et précise, prime — [delib-mdp §54] [guide-secu fiche 4]
- **R12.5** Mot de passe attribué : temporaire et changé à la première connexion ; jamais envoyé en clair par e-mail — Reco CNIL — [delib-mdp §29, §33]
- **R12.6** Authentification multifacteur recommandée pour les opérations à risque, dont l'administration ; un code par e-mail est une vérification en deux étapes, pas forcément deux facteurs — Reco CNIL — Au moins pour les administrateurs *(interprétation)* — [guide-secu fiche 4] [mdp]
- **R12.7** Compromission de mots de passe : informer les personnes sans délai, imposer le changement à la prochaine connexion, conseiller de changer ailleurs ; évaluer s'il faut bloquer des comptes ; notifier la CNIL si l'art. 33 s'applique — Reco CNIL — [delib-mdp §59-61] [mdp]
- **R12.8** Ne pas révéler si un compte existe à la création, à la connexion ou à la réinitialisation du mot de passe — Reco CNIL — [delib-mdp §28, §56] [s-web]
- **R12.9** TLS obligatoire sur toutes les pages d'authentification ou affichant des données personnelles, versions récentes seulement ; pas d'identifiant ni de mot de passe dans une URL — Reco CNIL — [s-web] [guide-secu fiche 10] [delib-mdp §24]
- **R12.10** Journaliser créations, consultations, partages, modifications, suppressions (auteur, date, nature, référence) et l'activité d'authentification ; informer les utilisateurs ; protéger les journaux ; les analyser ; ne pas les détourner ; montrer à l'utilisateur ses dernières connexions est conseillé ; trace applicative : identifiant de l'auteur, date, heure, nature de l'opération, référence des données (l'adresse IP n'y est pas exigée) ; journaux inaccessibles aux personnes dont l'activité est journalisée (ex. : administrateurs) et protégés contre l'écrasement — Reco CNIL — Une conservation d'adresses IP pourrait venir de la LCEN (R6.8), pas de cette reco *(interprétation)* — [s-tracer] (relu le 2026-12-16) [journalisation] [guide-secu fiche 16] [delib-mdp §64]
- **R12.11** Sauvegardes fréquentes, une hors site, une hors ligne, chiffrées, au même niveau de sécurité que la production, testées régulièrement ; règle 3-2-1 conseillée — Reco CNIL — [s-sauv] [guide-secu fiche 17]
- **R12.12** Algorithmes reconnus (AES, ChaCha20, SHA-2/3) et clés protégées ; procédure de gestion des clés — Reco CNIL — [s-chiffrer]
- **R12.13** Identifiant unique par utilisateur, pas de compte partagé ; accès limité aux personnes habilitées ; habilitations revues au moins une fois par an ; comptes inutilisés et accès des personnes parties supprimés — Reco CNIL — Pas de compte « collectif » partagé ; retirer les droits d'un gestionnaire qui quitte un collectif *(interprétation)* — [s-auth] [guide-secu fiche 5] [guide-asso]
- **R12.14** Réinitialisation : lien à usage unique, valable quelques heures (24 h au plus), tout nouveau lien annule les précédents ; envoi seulement sur un canal déjà validé, jamais sur un canal tout juste modifié ; tout changement d'adresse e-mail notifié à l'ancienne et à la nouvelle — Reco CNIL — [delib-mdp §35, §55, §58]
- **R12.15** Saisie : caractères masqués par défaut ; coller autorisé (gestionnaires de mots de passe) ; taille maximale d'au moins 50 caractères si une limite existe ; mots de passe courants refusés ; politique annoncée et refus expliqué ; page de connexion sans contenu ni script tiers — Reco CNIL — [delib-mdp §26-27, §30-32, §36-37]
- **R12.16** Développement : pas de données réelles en développement ou en test, pas de secret dans le dépôt de code, tests et revue avant mise en production ; interfaces d'administration et base de données non exposées directement sur Internet — Reco CNIL — [guide-secu fiches 9 à 11]

## 13. Violations de données (art. 33 et 34)

- **R13.1** Violation = perte de disponibilité, d'intégrité ou de confidentialité, accidentelle ou illicite — Obligation (art. 4.12) — Une panne avec perte de données ou un courriel au mauvais destinataire en est une — [violation] [guide-asso]
- **R13.2** Documenter en interne toute violation (faits, effets, mesures), même non notifiée ; la CNIL vérifie ce document en contrôle — Obligation (art. 33.5) — Registre des violations tenu par l'association — [violation] [rgpd-4] [guide-asso]
- **R13.3** Notifier la CNIL dans les meilleurs délais et si possible sous 72 h après en avoir pris connaissance, sauf absence de risque ; au-delà, motiver le retard ; notification en deux temps possible — Obligation (art. 33) — Téléservice CNIL ; en cas de doute, notifier — [violation] [rgpd-4]
- **R13.4** Le sous-traitant prévient le RT dans les meilleurs délais — Obligation (art. 33.2) — Prévu au contrat (R11.5) — [rgpd-4]
- **R13.5** Informer les personnes en cas de risque élevé, en termes clairs — Obligation (art. 34) — Message à préparer à l'avance *(bonne pratique)* — [violation] [s-incidents]
- **R13.6** Procédure d'incident écrite : alerte, qui contacter, évaluation du risque selon le type de violation, la nature et le volume des données, la facilité d'identification, la gravité, les personnes vulnérables (mineurs), le nombre de personnes — Reco CNIL — [s-incidents] [guide-asso]

## 14. Mineurs

- **R14.1** Consentement d'un enfant aux services en ligne : 16 ans par défaut dans le RGPD, abaissé à 15 ans en France ; en dessous, accord conjoint du mineur et d'un titulaire de l'autorité parentale — Obligation (art. 8 RGPD, art. 45 loi I&L) — Ne vise que les traitements fondés sur le consentement (ex. : téléphone visible) — [rgpd-2] [mineurs-4]
- **R14.2** Un seul parent suffit, l'autre est présumé d'accord mais doit pouvoir s'opposer — Reco CNIL — [mineurs-4]
- **R14.3** Pas de « majorité numérique » globale : l'inscription (contrat) relève du droit commun ; la CNIL estime qu'à partir de 15 ans un mineur peut conclure seul un contrat de service en ligne si le service lui est adapté, l'information claire et les parents peuvent demander la suppression — Reco CNIL — [mineurs-1]
- **R14.4** Aucune obligation de fixer un âge minimum ; c'est un choix à faire et à écrire dans les CGU (ex. : 15 ans, ou accord parental en dessous) — *(interprétation)* — Décision de l'association — [mineurs-1]
- **R14.5** Le droit à l'effacement s'applique aux données collectées quand la personne était mineure — Obligation (art. 17.1.f) — [effacement]

## 15. Analyse d'impact (AIPD)

- **R15.1** AIPD obligatoire si risque élevé : traitement sur la liste CNIL (14 types, lue) ou au moins 2 des 9 critères (scoring, décision automatique, surveillance systématique, données sensibles, grande échelle, croisement, personnes vulnérables, usage innovant, exclusion d'un droit) — Obligation (art. 35) — Aucun des 14 types ne vise la plateforme ; « localisation à large échelle » vise la géolocalisation des personnes, pas un lieu de stockage *(interprétation)* — [aipd] [aipd-liste] [aipd-oui]
- **R15.2** La CNIL dispense d'AIPD la gestion des membres d'une association, y compris un annuaire publié, si les données ne sont pas sensibles ; une association n'en fait qu'en cas de données sensibles ou de personnes vulnérables ; en cas de doute, en faire une — Reco CNIL — AIPD non obligatoire ici *(interprétation, solide)* ; écrire cette analyse au registre — [aipd-non] [guide-asso]
- **R15.3** À refaire si la plateforme change d'échelle ou ajoute un traitement à risque — Bonne pratique — Revoir à l'ouverture des prêts et réservations — [aipd]

## 16. Transferts hors UE

- **R16.1** Transfert hors UE/EEE seulement avec décision d'adéquation, garanties appropriées (clauses types…) ou dérogation — Obligation (chapitre V) — [rgpd-5] [transferts]
- **R16.2** Vérifier qu'aucun sous-traitant (hébergeur, e-mail, sauvegardes, DNS ou CDN, polices ou scripts tiers, supervision) ne transfère ni ne donne accès depuis un pays tiers, y compris ses propres sous-traitants ; pas de nuage sans garantie sur la localisation effective — Obligation (art. 28.4, 44) *(interprétation sur la liste)* — [rgpd-4] [rgpd-5] [guide-secu fiche 14]
- **R16.3** Si un prestataire américain est retenu : adéquation des États-Unis du 10 juillet 2023 (sous conditions) — Obligation — À vérifier au cas par cas *(juriste)* — [transferts]

## À faire valider par un juriste

1. Statut des collectifs : tranché à titre provisoire (RT unique Collecti'FROG, R1.11) ; à confirmer, avec la lecture des LD 07/2020 du CEPD, et au regard de l'arrêt « page fan » depuis que les responsables choisissent qui voit l'inventaire du collectif (V1.3, R1.14).
2. Statut du bénévole hébergeur : critère et écrit proposés (R11.6) ; à confirmer ; ses coordonnées dans les mentions légales (R9.4) restent ouvertes.
3. Texte exact des mentions légales LCEN après la loi SREN de 2024 (R9.3) : non lu.
4. Obligations d'hébergeur de contenus (retrait sur signalement, conservation des données d'identification des auteurs, décret n° 2021-1362) : non lues, et applicabilité à l'association (R6.5).
5. Base légale du téléphone visible (consentement ou contrat) (R2.8) et du journal (intérêt légitime) (R2.9).
6. Âge minimum et capacité des mineurs à s'inscrire (R14.3, R14.4).
7. Durées des messages et des sauvegardes : aucun repère CNIL ; décision de l'association à documenter (R5.7, R5.8).
8. Données gardées après suppression de compte : liste précise et délai de prescription retenu (R5.3) ; obligations éventuelles d'hébergeur (LCEN, décret 2021-1362, règlement 2022/2065) qui imposeraient d'en garder davantage (R6.8).
9. Transfert de propriété des objets d'un compte supprimé à un collectif : forme de l'accord (don), clause de CGU, objets en dépôt chez un collectif (R10.3).
10. Validité civile de l'acceptation des CGU par simple mention sous le bouton d'inscription (R10.4).

## Pages non lues

- Légifrance (LCEN, décret n° 2021-1362, loi Informatique et Libertés art. 45 et 82) : page de contrôle anti-robot (« Just a moment… »), texte inaccessible.
- edpb.europa.eu : hôte refusé par le réseau de la session (HTTP 403) ; les lignes directrices 07/2020 (responsable / sous-traitant, PDF français v2.0 : https://edpb.europa.eu/system/files/2022-02/eppb_guidelines_202007_controllerprocessor_final_fr.pdf) et 05/2020 (consentement) restent non lues ; seule la synthèse CNIL [role] a été lue. Il faut autoriser cet hôte pour les lire.
- Le 2026-12-20 : edpb.europa.eu (lignes directrices 2/2019 sur l'art. 6.1.b) et curia.europa.eu toujours refusés (HTTP 403) ; EUR-Lex lisible pour un arrêt CJUE (HTML).
- Modèle de registre CNIL (ODS) : non ouvert.
- eur-lex.europa.eu (règlement 2022/2065, HTML) : page vide le 2026-12-15 ; entreprendre.service-public.gouv.fr (mentions légales) : hôte refusé.
- economie.gouv.fr et associations.gouv.fr (mentions légales) : hôtes refusés par le réseau de la session.
- PDF CNIL lus le 2026-12-15 (lecteur PDF disponible) : guide associations, guide sécurité 2024 (mise à jour 2026), délibération 2022-100, recommandation cookies consolidée et lignes directrices cookies, guide du sous-traitant, listes AIPD requise et non requise, guide des durées de conservation.
