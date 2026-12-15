# Grille des règles RGPD applicables à AssoMatos

- **Origine** : texte du RGPD publié par la CNIL (chapitres I à V), pages et fiches pratiques de cnil.fr, pages de l'EDPB. Légifrance n'a pas pu être lu (voir « Pages non lues »).
- **Date de lecture** : 2026-12-15 (toutes les sources ci-dessous, sauf mention contraire).
- **Périmètre** : la plateforme décrite dans `.ia/agents/expert-rgpd.md` (comptes, collectifs, inventaire avec photos, lieux de stockage, mise en contact ; plus tard prêts et réservations).
- **Nature** : **Obligation** = texte de loi ; **Reco CNIL** = doctrine CNIL, écart possible si documenté ; **Bonne pratique** = conseil sans texte. *(interprétation)* marque ce que j'en déduis pour la plateforme : à confirmer quand l'enjeu est fort.
- Format d'une règle : `Règle — Nature — Pour AssoMatos — [source]`.

## Sources (clé → URL lue le 2026-12-15)

| Clé            | URL                                                                                                    |
|----------------|--------------------------------------------------------------------------------------------------------|
| rgpd-1         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre1 (art. 1 à 4)                    |
| rgpd-2         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre2 (art. 5 à 11)                   |
| rgpd-3         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre3 (art. 12 à 23)                  |
| rgpd-4         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre4 (art. 24 à 43)                  |
| rgpd-5         | https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre5 (art. 44 à 50)                  |
| registre       | https://www.cnil.fr/fr/RGPD-le-registre-des-activites-de-traitement                                    |
| role           | https://www.cnil.fr/fr/rgpd-comment-bien-identifier-son-role                                           |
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
| inactifs       | https://www.cnil.fr/fr/achat-de-contenus-numeriques-quelle-duree-de-conservation-des-comptes-inactifs  |
| qr-commercial  | https://www.cnil.fr/fr/questions-reponses-sur-les-referentiels-relatifs-la-gestion-des-activites-commerciales-et-des |
| journalisation | https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation        |
| s-tracer       | https://www.cnil.fr/fr/securite-tracer-les-operations                                                  |
| s-auth         | https://www.cnil.fr/fr/securite-authentifier-les-utilisateurs                                          |
| s-sauv         | https://www.cnil.fr/fr/securite-sauvegarder                                                            |
| s-chiffrer     | https://www.cnil.fr/fr/securite-chiffrer-garantir-lintegrite-ou-signer                                 |
| s-web          | https://www.cnil.fr/fr/securite-securiser-les-sites-web                                                |
| s-incidents    | https://www.cnil.fr/fr/securite-gerer-les-incidents-et-les-violations                                  |
| mdp            | https://www.cnil.fr/fr/mots-de-passe-recommandations-pour-maitriser-sa-securite                        |
| violation      | https://www.cnil.fr/fr/notifier-une-violation-de-donnees-personnelles                                  |
| donnee-perso   | https://www.cnil.fr/fr/definition/donnee-personnelle                                                   |
| image          | https://www.cnil.fr/fr/cnil-direct/question/le-droit-limage-sapplique-t-il-sur-internet               |
| retrait-image  | https://www.cnil.fr/fr/demander-le-retrait-de-votre-image-en-ligne                                     |
| photo-enfant   | https://www.cnil.fr/fr/5-arguments-pour-rappeler-que-la-mise-en-ligne-dune-photo-de-votre-enfant-nest-pas-un-acte-anodin |
| cookies-loi    | https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/que-dit-la-loi                        |
| cookies-conf   | https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/comment-mettre-mon-site-web-en-conformite |
| cookies-faq    | https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/FAQ                                   |
| mentions-leg   | https://www.cnil.fr/fr/cnil-direct/question/les-mentions-legales-sur-un-site-web-est-ce-obligatoire    |
| sous-traitance | https://www.cnil.fr/fr/sous-traitance-exemple-de-clauses                                               |
| rt-st-6        | https://www.cnil.fr/fr/responsable-de-traitement-et-sous-traitant-6-bonnes-pratiques-pour-respecter-les-donnees |
| comm-elec      | https://www.cnil.fr/fr/communication-electronique-quelles-regles                                       |
| mineurs-1      | https://www.cnil.fr/fr/recommandation-1-encadrer-la-capacite-dagir-des-mineurs-en-ligne                |
| mineurs-4      | https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans |
| aipd           | https://www.cnil.fr/fr/ce-quil-faut-savoir-sur-lanalyse-dimpact-relative-la-protection-des-donnees-aipd |
| aipd-liste     | https://www.cnil.fr/fr/analyse-dimpact-relative-la-protection-des-donnees-publication-dune-liste-des-traitements-pour |
| transferts     | https://www.cnil.fr/fr/transferer-des-donnees-hors-de-lue                                              |

## 1. Responsable de traitement, DPO, registre

- **R1.1** Le responsable de traitement (RT) est la personne qui fixe le « pourquoi » et le « comment » ; c'est une question de faits, pas de contrat — Obligation — L'association Collecti'FROG, personne morale, est RT de la plateforme ; documenter cette analyse — [rgpd-1 art. 4.7] [role]
- **R1.2** Quand plusieurs organismes fixent ensemble finalités et moyens, ils sont responsables conjoints et doivent répartir leurs obligations — Obligation (art. 26) — Statut des collectifs (simples utilisateurs ? RT de leur propre inventaire ? co-RT ?) à trancher *(interprétation, juriste)* — [role] [rgpd-4]
- **R1.3** DPO obligatoire seulement pour : organisme public ; suivi régulier et systématique à grande échelle ; données sensibles ou pénales à grande échelle — Obligation (art. 37) — Pas obligatoire ici *(interprétation)* ; désigner quand même un point de contact « données personnelles » — [rgpd-4] [info]
- **R1.4** Si un DPO est désigné, il faut lui garantir compétences, moyens et indépendance, et le déclarer à la CNIL par téléservice — Obligation — Ne pas nommer « DPO » un bénévole sans ces garanties ; parler de « référent » — [dpo]
- **R1.5** Registre des activités de traitement obligatoire pour tout organisme, quelle que soit sa taille ; la dérogation < 250 salariés ne couvre pas les traitements non occasionnels — Obligation (art. 30) — Registre obligatoire : la plateforme est un traitement permanent — [registre] [rgpd-4]
- **R1.6** Une fiche par activité : finalités, personnes, données, destinataires (sous-traitants inclus), transferts, durées, mesures de sécurité ; forme écrite libre — Obligation — Fiches : comptes, collectifs, inventaire, mise en contact, journal, e-mails, demandes de droits, violations — [registre]
- **R1.7** La CNIL propose un modèle de registre simplifié (format ODS) pour les petites structures, dont les associations — Reco CNIL — Partir de ce modèle (fichier non ouvert) — [registre]
- **R1.8** Le registre est un document interne, à présenter à la CNIL sur demande — Obligation (art. 30.4) — Le tenir à jour à chaque nouvelle fonctionnalité (prêts, réservations) — [rgpd-4]
- **R1.9** Principes : finalité déterminée, minimisation, exactitude, conservation limitée, sécurité, et capacité à démontrer la conformité — Obligation (art. 5) — Toute donnée collectée doit servir une finalité écrite au registre — [rgpd-2]
- **R1.10** Protection des données dès la conception et par défaut — Obligation (art. 25) — Par défaut, montrer le moins possible (ex. : adresse exacte au seul propriétaire, téléphone masqué) — [rgpd-4]

## 2. Bases légales par traitement

- **R2.1** Tout traitement repose sur une des six bases légales, choisie avant de commencer — Obligation (art. 6) — Écrire la base de chaque traitement dans le registre et la politique — [rgpd-2] [bases]
- **R2.2** Base « contrat » : seulement si le traitement est objectivement nécessaire au service demandé ; le mentionner dans des CGU ne suffit pas — Obligation — Vaut pour le service gratuit *(interprétation)* — [contrat]
- **R2.3** Compte utilisateur (nom, e-mail, mot de passe) : contrat — Obligation / *(interprétation)* — Données strictement nécessaires seulement ; le téléphone n'en fait pas partie — [contrat]
- **R2.4** Adhésion à un collectif (demande, validation, rôle) : contrat — *(interprétation)* — C'est le service demandé ; les gestionnaires du collectif sont destinataires des données utiles — [contrat]
- **R2.5** Inventaire (objets, propriétaire, lieu) : contrat — *(interprétation)* — Données de personnes liées aux objets limitées au nécessaire — [contrat]
- **R2.6** Mise en contact entre membres : contrat — *(interprétation)* — Le message et l'identité de l'expéditeur vont au destinataire ; pas d'autre usage — [contrat]
- **R2.7** Photos d'objets : contrat — *(interprétation)* — Une personne identifiable sur la photo relève d'un autre régime (voir §6) — [contrat] [retrait-image]
- **R2.8** Téléphone facultatif visible par d'autres membres : consentement (libre, spécifique, retirable aussi simplement qu'il a été donné, prouvable) — Obligation si cette base est retenue — Case non cochée par défaut, retrait à tout moment *(interprétation sur le choix de base)* — [consentement] [rgpd-2 art. 7]
- **R2.9** Journal des actions (sécurité, preuve) : intérêt légitime, après mise en balance avec les attentes raisonnables des personnes — Obligation (art. 6.1.f) — La sécurité du réseau et des informations est un intérêt légitime cité par la CNIL ; documenter la mise en balance — [interet-leg]
- **R2.10** E-mails transactionnels (bienvenue, alerte de compte, réinitialisation de mot de passe) : exécution du contrat, sans consentement — Reco CNIL — Aucun contenu promotionnel dedans, sinon c'est de la prospection — [comm-elec]
- **R2.11** Prospection par e-mail vers des particuliers : consentement préalable (CPCE L.34-5) — Obligation — Sans objet tant qu'il n'y a ni newsletter ni promotion ; à revoir si une lettre d'information apparaît — [comm-elec]
- **R2.12** Un consentement n'est pas libre si le refus prive du service — Obligation — Ne jamais conditionner l'accès au compte à une option (téléphone, visibilité) — [consentement]

## 3. Information des personnes (art. 12 et 13)

- **R3.1** Information concise, transparente, compréhensible, aisément accessible, en termes clairs — Obligation (art. 12) — Politique de confidentialité courte, en français simple, lien visible — [rgpd-3] [info]
- **R3.2** Contenu obligatoire : identité et coordonnées du RT ; contact DPO s'il existe ; finalités et base légale de chacune ; intérêt légitime poursuivi s'il est invoqué ; destinataires — Obligation (art. 13.1) — Nommer les destinataires : membres du collectif, gestionnaires, sous-traitants — [rgpd-3]
- **R3.3** Contenu obligatoire (suite) : durées ou critères ; droits (accès, rectification, effacement, limitation, opposition, portabilité) ; retrait du consentement ; réclamation à la CNIL ; caractère obligatoire ou facultatif des données — Obligation (art. 13.2) — Indiquer quels champs sont facultatifs (téléphone) — [rgpd-3] [info]
- **R3.4** Transferts hors UE et décisions automatisées : à mentionner seulement s'ils existent — Obligation (art. 13.1.f, 13.2.f) — Écrire « aucun transfert hors UE » si c'est vérifié (§16) — [rgpd-3]
- **R3.5** Moment : lors de la collecte directe (formulaire), puis à chaque changement substantiel (nouvelle finalité, nouveaux destinataires, violation) — Obligation / Reco CNIL — Au formulaire d'inscription, et avant d'ouvrir prêts et réservations — [info]
- **R3.6** Information par niveaux : l'essentiel sous le formulaire, renvoi vers la politique complète — Reco CNIL — Pas de bloc de 20 pages ; information distincte des CGU — [info]
- **R3.7** Un contact dédié aux données personnelles doit exister — Reco CNIL — Adresse ou formulaire spécifique, cité dans la politique et les mentions légales — [info] [acces]

## 4. Droits des personnes

- **R4.1** Délai de réponse : un mois après réception, prolongeable de deux mois si la demande est complexe, en prévenant la personne dans le premier mois ; refus motivé avec voies de recours — Obligation (art. 12.3, 12.4) — Procédure interne pour ne pas dépasser le mois — [rgpd-3] [acces]
- **R4.2** Gratuité, sauf demande manifestement infondée ou excessive — Obligation (art. 12.5) — [acces]
- **R4.3** Identité : vérification « par tout moyen » ; une demande faite depuis le compte authentifié peut suffire ; pièce d'identité seulement en cas de doute raisonnable — Reco CNIL — Ne pas exiger de pièce d'identité par défaut — [acces] [effacement]
- **R4.4** Accès : confirmer le traitement, donner les informations de l'art. 15 et une copie des données ; lister des catégories ne suffit pas — Obligation (art. 15) — Masquer les données de tiers (autres membres) dans les messages communiqués — [acces]
- **R4.5** Rectification des données inexactes ou incomplètes — Obligation (art. 16) — Profil modifiable par l'utilisateur — [rgpd-3]
- **R4.6** Effacement : quand les données ne sont plus nécessaires, retrait du consentement, opposition fondée, traitement illicite, données collectées sur un mineur — Obligation (art. 17) — Suppression de compte possible par l'utilisateur — [effacement] [rgpd-3]
- **R4.7** Limites de l'effacement : liberté d'expression, obligation légale, archives d'intérêt public, constatation ou défense de droits en justice — Obligation (art. 17.3) — Fonde ce qui peut être gardé après suppression (R5.3) — [rgpd-3] [retrait-image]
- **R4.8** Portabilité : données fournies par la personne (et issues de son activité) quand la base est contrat ou consentement, en format structuré lisible par machine (CSV, JSON) — Obligation (art. 20) — Export des données du compte et de ses objets — [portabilite]
- **R4.9** Opposition : pour les traitements fondés sur l'intérêt légitime, pour un motif tenant à la situation de la personne, sauf motifs légitimes impérieux — Obligation (art. 21) — Concerne le journal des actions ; sans motif pour la prospection — [opposition] [rgpd-3]
- **R4.10** Limitation : gel des données pendant la vérification d'une contestation (exactitude, opposition) ou à la demande de la personne qui veut les garder — Obligation (art. 18) — Ex. : dépublier une photo contestée le temps d'examiner la demande — [limitation]
- **R4.11** Notifier rectification, effacement ou limitation aux destinataires, sauf effort disproportionné — Obligation (art. 19) — Ex. : gestionnaires de collectifs ayant reçu des données — [rgpd-3]

## 5. Durées de conservation

- **R5.1** Toute donnée a une durée fixée dès le départ, ou des critères pour la fixer ; cycle : base active, archivage intermédiaire éventuel, archivage définitif éventuel — Obligation (art. 5.1.e) — Une durée par catégorie, écrite au registre et dans la politique — [durees]
- **R5.2** Archivage intermédiaire : seulement pour une obligation légale ou un contentieux possible, séparé de la base active (physiquement ou par habilitations), consultation ponctuelle et motivée — Reco CNIL — Pas d'archivage « au cas où » — [durees] [qr-commercial]
- **R5.3** Après suppression du compte, on peut garder seulement ce qu'impose une obligation légale ou ce qui sert de preuve, dans la limite de la prescription, en archive séparée — Reco CNIL — Le reste est supprimé ou anonymisé *(interprétation)* — [qr-commercial] [contrat] [effacement]
- **R5.4** Comptes inactifs : suppression après 2 ans sans action de l'utilisateur ; prévenir avant l'échéance — Reco CNIL (référentiel commercial, appliqué par analogie) — Repère retenu : 2 ans, avec e-mail d'avertissement *(interprétation)* — [qr-commercial] [inactifs]
- **R5.5** Journaux de sécurité et de traçabilité : 6 mois à 1 an glissants ; jusqu'à 3 ans si contrôle interne justifié ; plus long seulement sur analyse documentée — Reco CNIL — Durée par défaut 6 à 12 mois — [journalisation] [s-tracer]
- **R5.6** Les journaux ne doivent pas prolonger la conservation des données du traitement principal ni contenir de mots de passe ou d'empreintes — Reco CNIL — Le journal ne garde que des identifiants — [journalisation] [s-tracer]
- **R5.7** Messages entre membres : aucun repère chiffré CNIL trouvé — Bonne pratique — Durée à fixer selon la finalité (ex. : liée à la vie du compte ou de l'objet) et à documenter *(juriste)* — [durees]
- **R5.8** Sauvegardes : aucune durée chiffrée trouvée dans la fiche CNIL ; elles restent soumises au principe de durée limitée — Obligation (principe) — Rotation définie pour que les données supprimées disparaissent des sauvegardes à son terme *(interprétation)* — [s-sauv] [durees]
- **R5.9** Les durées recommandées par la CNIL sont un repère : on peut s'en écarter en documentant le choix ; les appliquer vaut présomption de conformité — Reco CNIL — [durees]
- **R5.10** Une même donnée utilisée par deux traitements peut avoir deux durées distinctes — Reco CNIL — Ex. : l'identifiant d'un auteur dans le journal (sécurité) et dans le compte (service) — [durees]

## 6. Photos et contenus mis en ligne

- **R6.1** Les photos portent souvent des métadonnées, dont l'heure et la géolocalisation — Reco CNIL (constat) — Le GPS d'une photo prise chez soi révèle l'adresse que la plateforme cache : retirer ces métadonnées avant diffusion *(interprétation, minimisation art. 5.1.c)* — [photo-enfant] [rgpd-2]
- **R6.2** L'image d'une personne identifiable est une donnée personnelle — Obligation — Une photo d'objet où figure une personne reconnaissable fait entrer cette personne dans le traitement — [retrait-image] [donnee-perso]
- **R6.3** Droit à l'image (art. 9 du Code civil) : publier l'image d'une personne suppose son accord ; pour un mineur, l'accord des parents — Obligation — Les CGU doivent interdire ou encadrer les photos de personnes *(interprétation)* — [image] [retrait-image]
- **R6.4** Une personne peut demander au site de dépublier son image (effacement RGPD) ; à défaut de réponse sous un mois, plainte à la CNIL — Obligation — Prévoir un moyen de signaler une photo et de la retirer vite — [retrait-image] [image]
- **R6.5** Le RT reste responsable des données personnelles que les utilisateurs publient sur sa plateforme *(interprétation)* — le régime d'hébergeur de la LCEN (retrait sur signalement, conservation des données d'identification des auteurs) n'a pas pu être lu sur Légifrance — [juriste]

## 7. Adresses des lieux de stockage et téléphone

- **R7.1** Une adresse postale permet d'identifier indirectement une personne : c'est une donnée personnelle ; les coordonnées d'une entreprise n'en sont en principe pas — Obligation (définition art. 4.1) — Adresse d'un lieu chez un particulier = donnée personnelle ; local d'une association = en principe non, mais la traiter pareil *(interprétation)* — [donnee-perso] [rgpd-1]
- **R7.2** Le croisement de données peut identifier (ex. : ville + nom du propriétaire + objet) — Obligation (définition) — Même la ville seule, liée à un nom, reste une donnée personnelle — [donnee-perso]
- **R7.3** Minimisation et protection par défaut : ne montrer à chacun que ce qui lui sert — Obligation (art. 5, 25) — La règle « rue visible du seul propriétaire, ville pour les autres » y répond *(interprétation)* — [rgpd-2] [rgpd-4]
- **R7.4** Téléphone : donnée personnelle, facultative, visible par d'autres membres — Obligation (information art. 13, consentement art. 7 si retenu) — Dire qui le voit ; option de le masquer à tout moment — [donnee-perso] [consentement]

## 8. Cookies et traceurs

- **R8.1** Consentement préalable à tout traceur, sauf ceux strictement nécessaires au service demandé ou à la communication (art. 82 loi Informatique et Libertés, directive ePrivacy) — Obligation — Pas de bandeau s'il n'y a que des traceurs exemptés *(interprétation)* — [cookies-loi] [cookies-conf]
- **R8.2** Exemptés : traceurs d'authentification (dont sécurité de l'authentification) — Reco CNIL (lignes directrices) — Le cookie de session est exempté — [cookies-loi] [cookies-faq]
- **R8.3** Exemptés : traceurs de personnalisation de l'interface (langue, présentation du service) quand cette personnalisation est un élément intrinsèque et attendu du service — Reco CNIL — Le cookie du thème clair/sombre choisi par l'utilisateur est exempté *(interprétation, cas non cité mot pour mot)* — [cookies-loi] [cookies-conf]
- **R8.4** Les exemptions s'interprètent strictement ; mesure d'audience exemptée seulement sous conditions (statistiques anonymes, pour le seul éditeur) — Reco CNIL — Tout outil de statistiques futur doit être revu avant ajout — [cookies-faq]
- **R8.5** Traceurs exemptés : informer reste recommandé (ex. : dans la politique) — Reco CNIL — Lister les deux cookies, leur finalité et leur durée — [cookies-conf]
- **R8.6** Accepter des CGU ne vaut jamais consentement aux traceurs — Obligation — [cookies-loi]
- **R8.7** Cookies avec les attributs « HttpOnly » et « Secure » — Reco CNIL (sécurité) — [s-web]
- **R8.8** Les traitements liés aux traceurs exemptés restent soumis au RGPD (durée, finalité) — Obligation — Durée de vie limitée ; la durée maximale de 13 mois souvent citée n'a pas été vérifiée (recommandation consolidée en PDF non lisible) — [cookies-conf]

## 9. Mentions légales (LCEN)

- **R9.1** Tout site web doit permettre d'identifier son responsable (éditeur) et son hébergeur (loi pour la confiance dans l'économie numérique, 2004) — Obligation — Page « Mentions légales » — [mentions-leg]
- **R9.2** Les mentions légales sont distinctes de l'information RGPD des personnes — Reco CNIL — Deux pages ou deux sections — [mentions-leg]
- **R9.3** Détail des mentions (dénomination et siège de l'association, directeur de la publication, nom, adresse et téléphone de l'hébergeur) : texte non lu — l'article (désormais art. 1-1 de la LCEN depuis la loi SREN du 21 mai 2024, selon une recherche) n'a pas pu être lu sur Légifrance — [juriste]
- **R9.4** Hébergement par un particulier bénévole : publier son nom et ses coordonnées comme « hébergeur » pose question ; aucune source lue — [juriste]

## 10. CGU

- **R10.1** Le RGPD n'impose pas de CGU ; elles ne créent pas à elles seules de base légale (une mention dans les CGU ne rend pas un traitement nécessaire) — Obligation (lecture de l'art. 6) — [contrat]
- **R10.2** Les CGU décrivent utilement le service (ce qui fonde la base « contrat »), les règles de contenu (photos de personnes, contenus illicites), l'âge minimum, la suspension de compte et le signalement — Bonne pratique — Garder la politique de confidentialité séparée — [contrat] [info] [mineurs-1]

## 11. Sous-traitants (art. 28)

- **R11.1** Sous-traitant = qui traite pour le compte du RT, sur ses instructions ; s'il fixe lui-même finalités et moyens, il devient RT — Obligation (art. 4.8, 28.10) — Qualifier : hébergeur, fournisseur d'e-mail, stockage des sauvegardes — [role] [rgpd-4]
- **R11.2** Choisir des sous-traitants offrant des garanties suffisantes — Obligation (art. 28.1) — [rgpd-4]
- **R11.3** Contrat écrit (format électronique admis) : objet, durée, nature, finalité, types de données, catégories de personnes, et obligations : instructions documentées, confidentialité, sécurité, autorisation des sous-traitants ultérieurs, aide aux droits et à la sécurité, suppression ou restitution en fin de contrat, audits — Obligation (art. 28.3, 28.9) — [rgpd-4] [rt-st-6]
- **R11.4** Fournisseurs du marché : leurs conditions types peuvent suffire si elles couvrent l'art. 28.3 — Reco CNIL — Garder une copie datée des conditions acceptées *(interprétation)* — [rt-st-6]
- **R11.5** Prévoir le délai de notification d'une violation par le sous-traitant — Reco CNIL (clauses types) — [sous-traitance]
- **R11.6** Toute personne agissant sous l'autorité du RT ne traite les données que sur instruction — Obligation (art. 29) — Le bénévole qui héberge : sous-traitant ou personne sous l'autorité de l'association ? Dans les deux cas, engagement écrit de confidentialité et d'instructions *(juriste)* — [rgpd-4]

## 12. Sécurité (art. 32)

- **R12.1** Mesures techniques et organisationnelles adaptées au risque — Obligation (art. 32) — Les fiches CNIL 2024 sont le socle de référence — [rgpd-4] [s-auth]
- **R12.2** Mots de passe jamais stockés en clair : fonction non réversible avec sel (bcrypt, scrypt, Argon2, PBKDF2) ; MD5 et SHA-1 proscrits — Reco CNIL (état de l'art) — [mdp] [s-chiffrer]
- **R12.3** Complexité : 80 bits d'entropie pour un mot de passe seul (12 caractères de 4 types ou 14 de 3 types, ou 7 mots) ; 50 bits avec restriction d'accès (8 caractères de 3 types + temporisation, captcha ou blocage après 10 échecs) — Reco CNIL — [mdp] [s-auth]
- **R12.4** Pas de renouvellement périodique imposé aux utilisateurs ; il reste demandé pour les comptes administrateurs — Reco CNIL — [mdp]
- **R12.5** Changement forcé à la première connexion d'un mot de passe attribué ; pas de mot de passe en clair par e-mail *(ce dernier point lu seulement en résumé de recherche)* — Reco CNIL — [s-auth]
- **R12.6** Authentification multifacteur encouragée, plus robuste ; utile pour les comptes à privilèges — Reco CNIL — Au moins pour les administrateurs *(interprétation)* — [mdp] [s-auth]
- **R12.7** En cas de compromission d'un mot de passe : notifier la CNIL sous 72 h, forcer le changement, conseiller de changer ailleurs — Reco CNIL — [mdp]
- **R12.8** Ne pas révéler si un compte existe à la création ou à la réinitialisation du mot de passe — Reco CNIL — [s-web]
- **R12.9** TLS obligatoire sur toutes les pages d'authentification ou affichant des données personnelles, versions récentes seulement ; pas d'identifiant ni de mot de passe dans une URL — Reco CNIL — [s-web]
- **R12.10** Journaliser créations, consultations, modifications, suppressions (auteur, date, nature, référence) ; protéger les journaux ; les analyser ; ne pas les détourner — Reco CNIL — [s-tracer] [journalisation]
- **R12.11** Sauvegardes fréquentes, une hors site, une hors ligne, chiffrées, testées régulièrement ; règle 3-2-1 conseillée — Reco CNIL — [s-sauv]
- **R12.12** Algorithmes reconnus (AES, ChaCha20, SHA-2/3) et clés protégées ; procédure de gestion des clés — Reco CNIL — [s-chiffrer]
- **R12.13** Identifiant unique par utilisateur, pas de compte partagé ; accès limité aux personnes habilitées — Reco CNIL — Pas de compte « collectif » partagé *(interprétation)* — [s-auth]

## 13. Violations de données (art. 33 et 34)

- **R13.1** Violation = perte de disponibilité, d'intégrité ou de confidentialité, accidentelle ou illicite — Obligation (art. 4.12) — Une panne avec perte de données en est une — [violation]
- **R13.2** Documenter en interne toute violation (faits, effets, mesures), même non notifiée — Obligation (art. 33.5) — Registre des violations tenu par l'association — [violation] [rgpd-4]
- **R13.3** Notifier la CNIL dans les meilleurs délais et si possible sous 72 h après en avoir pris connaissance, sauf absence de risque ; au-delà, motiver le retard ; notification en deux temps possible — Obligation (art. 33) — Téléservice CNIL ; en cas de doute, notifier — [violation] [rgpd-4]
- **R13.4** Le sous-traitant prévient le RT dans les meilleurs délais — Obligation (art. 33.2) — Prévu au contrat (R11.5) — [rgpd-4]
- **R13.5** Informer les personnes en cas de risque élevé, en termes clairs — Obligation (art. 34) — Message à préparer à l'avance *(bonne pratique)* — [violation] [s-incidents]
- **R13.6** Procédure d'incident écrite : alerte, qui contacter, évaluation du risque — Reco CNIL — [s-incidents]

## 14. Mineurs

- **R14.1** Consentement d'un enfant aux services en ligne : 16 ans par défaut dans le RGPD, abaissé à 15 ans en France ; en dessous, accord conjoint du mineur et d'un titulaire de l'autorité parentale — Obligation (art. 8 RGPD, art. 45 loi I&L) — Ne vise que les traitements fondés sur le consentement (ex. : téléphone visible) — [rgpd-2] [mineurs-4]
- **R14.2** Un seul parent suffit, l'autre est présumé d'accord mais doit pouvoir s'opposer — Reco CNIL — [mineurs-4]
- **R14.3** Pas de « majorité numérique » globale : l'inscription (contrat) relève du droit commun ; la CNIL estime qu'à partir de 15 ans un mineur peut conclure seul un contrat de service en ligne si le service lui est adapté, l'information claire et les parents peuvent demander la suppression — Reco CNIL — [mineurs-1]
- **R14.4** Aucune obligation de fixer un âge minimum ; c'est un choix à faire et à écrire dans les CGU (ex. : 15 ans, ou accord parental en dessous) — *(interprétation)* — Décision de l'association — [mineurs-1]
- **R14.5** Le droit à l'effacement s'applique aux données collectées quand la personne était mineure — Obligation (art. 17.1.f) — [effacement]

## 15. Analyse d'impact (AIPD)

- **R15.1** AIPD obligatoire si risque élevé : traitement sur la liste CNIL (14 types) ou au moins 2 des 9 critères (scoring, décision automatique, surveillance systématique, données sensibles, grande échelle, croisement, personnes vulnérables, usage innovant, exclusion d'un droit) — Obligation (art. 35) — [aipd] [aipd-liste]
- **R15.2** Ici, aucun critère clairement rempli (au plus « personnes vulnérables » si des mineurs sont admis) — AIPD non obligatoire *(interprétation)* — Documenter cette analyse dans le registre — [aipd]
- **R15.3** À refaire si la plateforme change d'échelle ou ajoute un traitement à risque — Bonne pratique — Revoir à l'ouverture des prêts et réservations — [aipd]

## 16. Transferts hors UE

- **R16.1** Transfert hors UE/EEE seulement avec décision d'adéquation, garanties appropriées (clauses types…) ou dérogation — Obligation (chapitre V) — [rgpd-5] [transferts]
- **R16.2** Vérifier qu'aucun sous-traitant (hébergeur, e-mail, sauvegardes, DNS ou CDN, polices ou scripts tiers, supervision) ne transfère ni ne donne accès depuis un pays tiers, y compris ses propres sous-traitants — Obligation (art. 28.4, 44) *(interprétation sur la liste)* — [rgpd-4] [rgpd-5]
- **R16.3** Si un prestataire américain est retenu : adéquation des États-Unis du 10 juillet 2023 (sous conditions) — Obligation — À vérifier au cas par cas *(juriste)* — [transferts]

## À faire valider par un juriste

1. Statut des collectifs (utilisateurs, RT distincts ou responsables conjoints) et contrat à prévoir (R1.2).
2. Statut du bénévole hébergeur (sous-traitant ou personne sous l'autorité de l'association) et forme de son engagement écrit (R11.6) ; ses coordonnées dans les mentions légales (R9.4).
3. Texte exact des mentions légales LCEN après la loi SREN de 2024 (R9.3) : non lu.
4. Obligations d'hébergeur de contenus (retrait sur signalement, conservation des données d'identification des auteurs, décret n° 2021-1362) : non lues, et applicabilité à l'association (R6.5).
5. Base légale du téléphone visible (consentement ou contrat) (R2.8) et du journal (intérêt légitime) (R2.9).
6. Âge minimum et capacité des mineurs à s'inscrire (R14.3, R14.4).
7. Durées pour les messages entre membres et les sauvegardes (R5.7, R5.8).
8. Données gardées après suppression de compte : liste précise et délai de prescription retenu (R5.3).

## Pages non lues

- Légifrance (LCEN, décret n° 2021-1362, loi Informatique et Libertés art. 45 et 82) : page de contrôle anti-robot (« Just a moment… »), texte inaccessible.
- PDF de la CNIL (guide associations, guide sécurité 2024, recommandation cookies consolidée, délibération mots de passe 2022-100, liste AIPD, guide sous-traitant, modèle de registre) : le lecteur renvoie le binaire du PDF, illisible. Les fiches HTML équivalentes ont été lues quand elles existent.
- EDPB, lignes directrices 05/2020 (consentement) et 07/2020 (responsable / sous-traitant) : seule la page de présentation est lisible, le texte est en PDF.
- economie.gouv.fr et associations.gouv.fr (mentions légales) : hôtes refusés par le réseau de la session.
