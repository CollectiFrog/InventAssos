# Questions RGPD déjà traitées

Une entrée par question, la plus récente en bas. Format :

```
## Q<n>. La question, en termes fonctionnels
- **Réponse** : la réponse courte, et ce qu'elle implique pour AssoMatos.
- **Nature** : texte clair | recommandation CNIL | interprétation | à faire valider par un juriste.
- **Sources** : URL lues (ou clés de la table de `regles.md`), et règles liées (R…).
- **Date** : AAAA-MM-JJ de la lecture des sources.
```

Une réponse qui devient fausse est corrigée sur place, avec la nouvelle date.

## Q1. Une petite association bénévole doit-elle tenir un registre des traitements ?
- **Réponse** : oui. L'obligation vise tout organisme ; la dérogation des structures de moins de 250 salariés ne couvre pas les traitements non occasionnels, et la plateforme en est un. Le modèle CNIL simplifié (ODS) suffit.
- **Nature** : texte clair (art. 30) + recommandation CNIL (modèle).
- **Sources** : https://www.cnil.fr/fr/RGPD-le-registre-des-activites-de-traitement ; https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre4 — R1.5 à R1.8.
- **Date** : 2026-12-15

## Q2. Faut-il désigner un DPO ?
- **Réponse** : non obligatoire : l'association n'est pas un organisme public et ne fait ni suivi systématique à grande échelle ni traitement de données sensibles à grande échelle. Prévoir un contact « données personnelles » ; n'appeler « DPO » que quelqu'un qui en a le statut et les moyens.
- **Nature** : texte clair (art. 37) appliqué au cas : interprétation sûre.
- **Sources** : chapitre4 du RGPD (CNIL) ; https://www.cnil.fr/fr/designation-dpo ; https://www.cnil.fr/fr/conformite-rgpd-information-des-personnes-et-transparence — R1.3, R1.4.
- **Date** : 2026-12-15

## Q3. Qui est responsable de traitement : l'association, les collectifs, le bénévole qui héberge ?
- **Réponse** : Collecti'FROG, qui décide des finalités et des moyens essentiels (données, durées, destinataires, visibilité). **Collectifs** (tranché à titre provisoire) : simples utilisateurs et destinataires, car chacun ouvre son compte directement auprès de Collecti'FROG et les collectifs ne fixent ni les données ni les durées ; un collectif devient RT distinct de ce qu'il fait des données hors de la plateforme. La qualification changerait si les collectifs importaient leurs propres fichiers ou paramétraient les données collectées (collectif RT, Collecti'FROG sous-traitant), ou décidaient avec elle de finalités ou de moyens (responsables conjoints). **Bénévole hébergeur** (tranché à titre provisoire) : tout dépend de qui maîtrise l'infrastructure. S'il administre, comme bénévole, des serveurs dont l'association garde la maîtrise, il agit sous l'autorité de l'association (art. 29). S'il fournit sa propre machine, il est sous-traitant personne physique (art. 4.8), avec un acte art. 28.3 et son propre registre (art. 30.2). Un écrit couvrant l'art. 28.3 convient dans les deux cas. Il ne réutilise jamais les données pour lui-même sans autorisation écrite.
- **Nature** : texte clair pour l'association ; interprétation pour les collectifs et le bénévole, à faire valider par un juriste (lignes directrices 07/2020 du CEPD non lues : hôte refusé).
- **Sources** : https://www.cnil.fr/fr/rgpd-comment-bien-identifier-son-role ; https://www.cnil.fr/fr/quelles-qualifications-pour-les-acteurs-de-linformatique-en-nuage-cloud ; https://www.cnil.fr/fr/qualification-juridique-sous-traitance ; https://www.cnil.fr/sites/default/files/atoms/files/rgpd-guide_sous-traitant-cnil.pdf ; chapitre4 (art. 26, 28, 29, 30) — R1.1, R1.2, R1.11, R11.1, R11.6.
- **Date** : 2026-12-15

## Q4. Quelle base légale pour le compte, l'adhésion à un collectif, l'inventaire, la mise en contact ?
- **Réponse** : l'exécution du contrat (le service demandé par l'utilisateur, même gratuit), à condition que chaque donnée soit objectivement nécessaire à ce service. Les citer dans les CGU ne suffit pas.
- **Nature** : recommandation CNIL + interprétation.
- **Sources** : https://www.cnil.fr/fr/les-bases-legales/contrat — R2.2 à R2.6.
- **Date** : 2026-12-15

## Q5. Et pour le téléphone facultatif visible par d'autres membres ?
- **Réponse** : le plus cohérent est le consentement : facultatif, case non cochée, retirable à tout moment aussi simplement, refus sans conséquence sur le service, preuve conservée. Il faut dire qui le voit.
- **Nature** : interprétation (choix de base) ; conditions du consentement : texte clair.
- **Sources** : https://www.cnil.fr/fr/les-bases-legales/consentement ; chapitre2 (art. 7) — R2.8, R2.12, R7.4.
- **Date** : 2026-12-15

## Q6. Quelle base légale pour le journal des actions ?
- **Réponse** : l'intérêt légitime (sécurité, preuve), après une mise en balance écrite avec les attentes raisonnables des membres. Il ouvre un droit d'opposition, que l'association peut refuser pour motifs légitimes impérieux. Une obligation légale d'hébergeur (LCEN) pourrait aussi jouer : texte non lu.
- **Nature** : recommandation CNIL + interprétation ; volet LCEN à faire valider par un juriste.
- **Sources** : https://www.cnil.fr/fr/les-bases-legales/interet-legitime ; https://www.cnil.fr/fr/le-droit-dopposition-refuser-lutilisation-de-vos-donnees — R2.9, R4.9.
- **Date** : 2026-12-15

## Q7. Les e-mails transactionnels demandent-ils un consentement ?
- **Réponse** : non : bienvenue, alerte de compte, réinitialisation de mot de passe, notifications du service reposent sur l'exécution du contrat. Ils ne doivent contenir aucune promotion ; une future lettre d'information serait à requalifier.
- **Nature** : recommandation CNIL.
- **Sources** : https://www.cnil.fr/fr/communication-electronique-quelles-regles — R2.10, R2.11.
- **Date** : 2026-12-15

## Q8. Que doit contenir la politique de confidentialité, et quand la montrer ?
- **Réponse** : identité et contact du RT, contact données personnelles, finalités et base légale de chacune, intérêt légitime invoqué, destinataires, durées, droits, retrait du consentement, réclamation CNIL, caractère facultatif des champs, transferts éventuels. La donner au moment de la collecte (formulaire d'inscription, par niveaux) et à chaque changement substantiel.
- **Nature** : texte clair (art. 12, 13) + recommandation CNIL (forme).
- **Sources** : chapitre3 du RGPD (CNIL) ; https://www.cnil.fr/fr/conformite-rgpd-information-des-personnes-et-transparence — R3.1 à R3.7.
- **Date** : 2026-12-15

## Q9. Dans quel délai répondre à une demande de droits, et faut-il une pièce d'identité ?
- **Réponse** : un mois, prolongeable de deux mois pour une demande complexe en prévenant dans le premier mois ; gratuit. Pas de pièce d'identité par défaut : une demande depuis le compte connecté peut suffire ; pièce seulement en cas de doute raisonnable.
- **Nature** : texte clair (art. 12) + recommandation CNIL (identité).
- **Sources** : https://www.cnil.fr/fr/professionnels-comment-repondre-une-demande-de-droit-dacces ; chapitre3 — R4.1 à R4.3.
- **Date** : 2026-12-15

## Q10. Que peut-on garder après la suppression d'un compte ?
- **Réponse** : seulement ce qu'impose une obligation légale ou ce qui sert de preuve en cas de contentieux, dans la limite de la prescription, en archive séparée et d'accès restreint ; le journal de sécurité jusqu'à sa propre échéance (6 à 12 mois). Le reste est supprimé ou anonymisé. Liste précise : à faire valider.
- **Nature** : recommandation CNIL + interprétation ; à faire valider par un juriste.
- **Sources** : https://www.cnil.fr/fr/questions-reponses-sur-les-referentiels-relatifs-la-gestion-des-activites-commerciales-et-des ; https://www.cnil.fr/fr/les-durees-de-conservation-des-donnees ; https://www.cnil.fr/fr/le-droit-leffacement-supprimer-vos-donnees-en-ligne — R4.7, R5.2, R5.3.
- **Date** : 2026-12-15

## Q11. Combien de temps garder un compte inactif ?
- **Réponse** : la CNIL juge proportionnée la suppression après 2 ans sans action de l'utilisateur, avec un avertissement avant l'échéance. Repère issu du référentiel « activités commerciales », appliqué ici par analogie.
- **Nature** : recommandation CNIL (par analogie : interprétation).
- **Sources** : https://www.cnil.fr/fr/questions-reponses-sur-les-referentiels-relatifs-la-gestion-des-activites-commerciales-et-des ; https://www.cnil.fr/fr/achat-de-contenus-numeriques-quelle-duree-de-conservation-des-comptes-inactifs — R5.4.
- **Date** : 2026-12-15

## Q12. Combien de temps garder les journaux techniques et de sécurité ?
- **Réponse** : 6 mois à 1 an glissants ; jusqu'à 3 ans seulement pour un contrôle interne justifié et documenté. Pas de mot de passe ni d'empreinte dans les journaux ; pas d'autre usage que la sécurité.
- **Nature** : recommandation CNIL.
- **Sources** : https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation ; https://www.cnil.fr/fr/securite-tracer-les-operations — R5.5, R5.6, R12.10.
- **Date** : 2026-12-15

## Q13. Existe-t-il des repères chiffrés pour les messages de contact et les sauvegardes ?
- **Réponse** : non. Aucun chiffre dans le guide CNIL des durées (2020), le guide sécurité 2024 (fiche 17), le guide associations ni les référentiels lus. Sans texte ni référentiel, c'est au RT de fixer une durée ou un critère selon la finalité et de documenter son choix : c'est donc une décision de Collecti'FROG. Messages : critère lié au contact sur un objet (par exemple suppression avec le compte, ou délai après le dernier message aligné sur les 2 ans d'inactivité). Sauvegardes : rotation courte et écrite, purge automatique, vérification que les suppressions sont effectives, aucune donnée supprimée ne revient après une restauration ; un sous-traitant applique les durées que l'association lui donne.
- **Nature** : recommandation CNIL (méthode) ; choix de durée : interprétation, à faire valider par un juriste.
- **Sources** : https://cnil.fr/sites/cnil/files/atoms/files/guide_durees_de_conservation.pdf (§1.7, §2.1, §2.5) ; https://www.cnil.fr/sites/default/files/2026-05/cnil_guide_securite_personnelle.pdf (fiche 17) ; https://www.cnil.fr/sites/cnil/files/atoms/files/cnil-guide_association.pdf — R5.7, R5.8.
- **Date** : 2026-12-15

## Q14. Les photos d'objets posent-elles un problème de données personnelles ?
- **Réponse** : deux cas. Métadonnées : une photo peut contenir la date et la position GPS, qui révèlerait l'adresse que la plateforme cache ; les retirer avant diffusion. Personnes visibles : l'image d'une personne reconnaissable est une donnée personnelle et relève du droit à l'image (accord de la personne, des parents pour un mineur) ; les CGU doivent l'encadrer et un retrait rapide doit être possible.
- **Nature** : recommandation CNIL (constat métadonnées) + texte clair (droit à l'image) + interprétation pour la plateforme.
- **Sources** : https://www.cnil.fr/fr/5-arguments-pour-rappeler-que-la-mise-en-ligne-dune-photo-de-votre-enfant-nest-pas-un-acte-anodin ; https://www.cnil.fr/fr/demander-le-retrait-de-votre-image-en-ligne ; https://www.cnil.fr/fr/cnil-direct/question/le-droit-limage-sapplique-t-il-sur-internet — R6.1 à R6.4.
- **Date** : 2026-12-15

## Q15. L'adresse d'un lieu de stockage est-elle une donnée personnelle ?
- **Réponse** : oui quand le lieu se rattache à une personne physique (domicile d'un membre) : une adresse postale identifie indirectement. Le local d'une structure n'en est en principe pas une, mais lié au nom d'un propriétaire il peut le devenir. Traiter toutes les adresses de la même façon est le plus sûr.
- **Nature** : texte clair (définition) + interprétation.
- **Sources** : https://www.cnil.fr/fr/definition/donnee-personnelle ; chapitre1 (art. 4) — R7.1 à R7.3.
- **Date** : 2026-12-15

## Q16. Un cookie de session et un cookie qui retient le thème clair/sombre exigent-ils un consentement ?
- **Réponse** : non pour les deux. Session : traceur d'authentification, exempté (lignes directrices §49). Thème : les lignes directrices exemptent la personnalisation de l'interface (« langue ou présentation d'un service ») et la recommandation précise qu'un cookie ne stockant que la langue préférée est exempté et n'est même pas un traitement soumis au RGPD ; un cookie qui ne stocke que « clair/sombre » est le même cas, à condition qu'il ne serve qu'à cela et ne porte aucun identifiant. La CNIL recommande de les mentionner dans la politique. Tout outil de statistiques, vidéo ou contenu tiers ferait revoir la question.
- **Nature** : recommandation CNIL (texte clair pour la session) ; interprétation par analogie directe pour le thème.
- **Sources** : https://www.cnil.fr/sites/cnil/files/atoms/files/lignes_directrices_de_la_cnil_sur_les_cookies_et_autres_traceurs.pdf (§46 à 51) ; https://cnil.fr/sites/default/files/2026-01/recommandation_cookies_consolidee.pdf (sections 5 et 6) ; https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/que-dit-la-loi — R8.1 à R8.8.
- **Date** : 2026-12-15

## Q17. Que doivent contenir les mentions légales d'une association, hébergée par un bénévole ?
- **Réponse** : le site doit permettre d'identifier son éditeur et son hébergeur (LCEN). Le détail (siège, directeur de la publication, coordonnées de l'hébergeur) et le cas d'un hébergeur particulier n'ont pas pu être vérifiés : Légifrance inaccessible.
- **Nature** : texte clair pour le principe ; à faire valider par un juriste pour le détail.
- **Sources** : https://www.cnil.fr/fr/cnil-direct/question/les-mentions-legales-sur-un-site-web-est-ce-obligatoire — R9.1 à R9.4.
- **Date** : 2026-12-15

## Q18. Les CGU sont-elles obligatoires ?
- **Réponse** : le RGPD ne les impose pas, et elles ne fondent pas à elles seules un traitement ni un consentement aux cookies. Elles sont utiles pour décrire le service, les règles de contenu (photos de personnes), l'âge minimum, la suspension et le signalement.
- **Nature** : texte clair (pas d'obligation lue) + bonne pratique.
- **Sources** : https://www.cnil.fr/fr/les-bases-legales/contrat ; https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/que-dit-la-loi — R10.1, R10.2.
- **Date** : 2026-12-15

## Q19. Que faut-il avoir par écrit avec l'hébergeur et le fournisseur d'e-mails ?
- **Réponse** : un contrat ou acte écrit (électronique admis) couvrant l'art. 28.3 : objet, durée, finalité, données, personnes, instructions documentées, confidentialité, sécurité, sous-traitants ultérieurs autorisés, aide aux droits et aux violations, suppression ou restitution en fin de contrat, audits. Les conditions types d'un fournisseur peuvent suffire si elles couvrent tout cela.
- **Nature** : texte clair + recommandation CNIL.
- **Sources** : chapitre4 (art. 28) ; https://www.cnil.fr/fr/responsable-de-traitement-et-sous-traitant-6-bonnes-pratiques-pour-respecter-les-donnees ; https://www.cnil.fr/fr/sous-traitance-exemple-de-clauses — R11.1 à R11.5.
- **Date** : 2026-12-15

## Q20. Quelle politique de mots de passe la CNIL attend-elle ?
- **Réponse** : stockage par fonction non réversible avec sel aléatoire d'au moins 128 bits par utilisateur et paramètres de coût (bcrypt, scrypt, Argon2, PBKDF2), jamais en clair ; 80 bits d'entropie sans autre mesure (12 caractères de 4 types, 14 de 3 types ou 7 mots), ou 50 bits avec restriction d'accès (temporisation, plafond d'essais, captcha ou blocage après 10 échecs au plus) ; coller autorisé, taille maximale d'au moins 50 caractères, mots de passe courants refusés ; pas de renouvellement périodique pour les utilisateurs (oui pour les administrateurs) ; multifacteur recommandé pour l'administration ; aucun mot de passe en clair par e-mail ni dans les journaux.
- **Nature** : recommandation CNIL (délibération 2022-100, état de l'art pour l'art. 32).
- **Sources** : https://cnil.fr/sites/cnil/files/atoms/files/deliberation-2022-100-du-21-juillet-2022_recommandation-aux-mots-de-passe.pdf ; https://www.cnil.fr/sites/default/files/2026-05/cnil_guide_securite_personnelle.pdf (fiche 4) ; https://www.cnil.fr/fr/mots-de-passe-recommandations-pour-maitriser-sa-securite — R12.2 à R12.8, R12.14, R12.15.
- **Date** : 2026-12-15

## Q21. Que faire en cas de fuite ou de perte de données ?
- **Réponse** : la consigner dans le registre interne des violations dans tous les cas ; la notifier à la CNIL sous 72 h si possible quand elle présente un risque (en deux temps si besoin, en cas de doute notifier) ; informer les membres si le risque est élevé. Une perte de disponibilité (panne sans sauvegarde) est aussi une violation.
- **Nature** : texte clair (art. 33, 34) + recommandation CNIL.
- **Sources** : https://www.cnil.fr/fr/notifier-une-violation-de-donnees-personnelles ; https://www.cnil.fr/fr/securite-gerer-les-incidents-et-les-violations — R13.1 à R13.6.
- **Date** : 2026-12-15

## Q22. Faut-il un âge minimum ou un accord parental ?
- **Réponse** : le seuil de 15 ans (France) ne vise que les traitements fondés sur le consentement : en dessous, accord conjoint du mineur et d'un parent. L'inscription relève du contrat ; la CNIL admet qu'un mineur d'au moins 15 ans contracte seul sous conditions. Aucune obligation de fixer un âge, mais c'est une décision à prendre et à écrire dans les CGU.
- **Nature** : texte clair (art. 8, art. 45 loi I&L via la CNIL) + recommandation CNIL ; choix à faire valider par un juriste.
- **Sources** : https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans ; https://www.cnil.fr/fr/recommandation-1-encadrer-la-capacite-dagir-des-mineurs-en-ligne ; chapitre2 (art. 8) — R14.1 à R14.5.
- **Date** : 2026-12-15

## Q23. Une analyse d'impact (AIPD) est-elle nécessaire ?
- **Réponse** : non en l'état. Aucun des 14 types de la liste CNIL ne vise la plateforme (« localisation à large échelle » concerne la géolocalisation des personnes, pas un lieu de stockage) ; aucun des 9 critères n'est clairement rempli (au plus « personnes vulnérables » si des mineurs sont admis) ; la CNIL dispense d'AIPD la gestion des membres d'une association, annuaire compris, sans données sensibles. Écrire cette analyse dans le registre et la refaire à l'ouverture des prêts et réservations.
- **Nature** : recommandation CNIL (listes) + interprétation pour la plateforme.
- **Sources** : https://www.cnil.fr/sites/default/files/atoms/files/liste-traitements-avec-aipd-requise-v2.pdf ; https://www.cnil.fr/sites/cnil/files/atoms/files/liste-traitements-aipd-non-requise.pdf ; https://www.cnil.fr/sites/cnil/files/atoms/files/cnil-guide_association.pdf ; https://www.cnil.fr/fr/ce-quil-faut-savoir-sur-lanalyse-dimpact-relative-la-protection-des-donnees-aipd — R15.1 à R15.3.
- **Date** : 2026-12-15

## Q24. Aucun transfert hors UE n'est prévu : que vérifier quand même ?
- **Réponse** : la localisation et les accès de chaque prestataire et de ses propres sous-traitants : hébergement, e-mail, sauvegardes, DNS ou CDN, polices et scripts tiers, supervision. Un seul accès depuis un pays tiers est un transfert à encadrer.
- **Nature** : texte clair (chapitre V, art. 28.4) + interprétation sur la liste.
- **Sources** : https://www.cnil.fr/fr/transferer-des-donnees-hors-de-lue ; chapitre5 du RGPD (CNIL) — R16.1 à R16.3.
- **Date** : 2026-12-15

## Q25. Quelle durée maximale pour les cookies de session et de thème ?
- **Réponse** : la CNIL ne fixe pas de durée maximale générale pour les traceurs exemptés. Les « 13 mois » visent la durée de vie des traceurs de mesure d'audience exemptés (non prolongée à chaque visite, données gardées 25 mois au plus) ; garder un choix de consentement ou de refus 6 mois est une bonne pratique. Pour AssoMatos : le cookie de session dure le temps de la session d'authentification ; le cookie de thème a une durée limitée, fixée et indiquée dans la politique, 13 mois étant un repère par analogie.
- **Nature** : recommandation CNIL (texte clair sur les 13 et 25 mois et les 6 mois) ; interprétation pour la session et le thème.
- **Sources** : https://cnil.fr/sites/default/files/2026-01/recommandation_cookies_consolidee.pdf (sections 2.3 et 5) — R8.8.
- **Date** : 2026-12-15

## Q26. Quelles règles pour le lien de réinitialisation du mot de passe ?
- **Réponse** : lien à usage unique, valable quelques heures et 24 h au plus, tout nouveau lien annulant les précédents ; envoyé seulement sur une adresse déjà validée, jamais sur une adresse qui vient d'être modifiée ; message neutre qui ne confirme pas l'existence du compte ; tout changement d'adresse e-mail notifié à l'ancienne et à la nouvelle adresse.
- **Nature** : recommandation CNIL.
- **Sources** : https://cnil.fr/sites/cnil/files/atoms/files/deliberation-2022-100-du-21-juillet-2022_recommandation-aux-mots-de-passe.pdf (§35, §55, §56, §58) — R12.8, R12.14.
- **Date** : 2026-12-15

## Q27. Que faire si la police ou une administration demande des données sur un membre ?
- **Réponse** : exiger une demande écrite fondée sur un texte qui autorise ce demandeur ; vérifier que la demande reste dans ce que le texte prévoit ; ne transmettre que le nécessaire, de façon sécurisée ; garder trace de la demande, du demandeur et de ce qui a été transmis. Une demande par simple téléphone ne suffit pas ; en cas de doute, interroger la CNIL. Les obligations propres d'un hébergeur de contenus (LCEN) n'ont pas été lues.
- **Nature** : recommandation CNIL ; volet LCEN à faire valider par un juriste.
- **Sources** : https://www.cnil.fr/sites/cnil/files/atoms/files/cnil-guide_association.pdf (FAQ « tiers autorisés ») — R1.12, R6.5.
- **Date** : 2026-12-15

## Q28. Les membres d'un collectif peuvent-ils voir la liste des autres membres ?
- **Réponse** : pour une association, la CNIL n'admet la communication de la liste des adhérents à un membre que si les statuts le prévoient et en lien direct avec l'activité. Sur la plateforme, cette visibilité fait partie du service (contrat) à condition d'être décrite dans l'information, annoncée avant l'adhésion et limitée à ce qui sert (nom, rôle ; pas d'e-mail ni de téléphone sans choix de la personne).
- **Nature** : recommandation CNIL + interprétation pour la plateforme.
- **Sources** : https://www.cnil.fr/sites/cnil/files/atoms/files/cnil-guide_association.pdf (FAQ) — R7.5, R2.4, R2.8.
- **Date** : 2026-12-15

## Q29. Après une demande de suppression de compte, peut-on attendre 3 mois avant de purger ?
- **Réponse** : non. L'effacement se fait dans les meilleurs délais et au plus tard sous un mois ; trois mois seulement pour une demande complexe, en expliquant pourquoi à la personne. Une suppression en libre-service n'est pas complexe. Purger à un mois au plus ; ne garder que ce qui est justifié (R5.3) et le journal jusqu'à son échéance. Les sauvegardes à rotation courte (30 jours) restent admissibles si aucune restauration ne fait revenir les données supprimées.
- **Nature** : texte clair (art. 12.3, 17) + recommandation CNIL ; sauvegardes : interprétation.
- **Sources** : https://www.cnil.fr/fr/le-droit-leffacement-supprimer-vos-donnees-en-ligne ; chapitre3 — R4.13, R5.3, R5.8.
- **Date** : 2026-12-15

## Q30. À la suppression d'un compte, les objets rangés chez un collectif passent au collectif : RGPD ou droit des biens ?
- **Réponse** : le transfert de propriété relève du droit des biens et des contrats, pas du RGPD : supprimer un compte ne transfère pas en soi la propriété, une clause de CGU ne remplace pas la volonté claire de donner, et un objet rangé chez un collectif n'appartient pas pour autant au collectif. Volet RGPD : informer avant confirmation (objets concernés, collectif bénéficiaire, caractère définitif, sort des autres objets, délais de purge, ce qui reste), et détacher de la personne l'objet transféré (historique, photos où elle figure). Les autres objets ne sont pas « archivés » sans finalité : supprimés à la purge.
- **Nature** : interprétation ; droit civil non lu, à faire valider par un juriste.
- **Sources** : https://www.cnil.fr/fr/definition/donnee-personnelle ; https://www.cnil.fr/fr/les-durees-de-conservation-des-donnees — R10.3, R5.12, R5.13, R7.2.
- **Date** : 2026-12-15

## Q31. L'historique d'un objet peut-il être gardé tant que l'objet existe ?
- **Réponse** : oui pour l'objet, mais pas pour les personnes qui y figurent : il ne doit pas prolonger la conservation de leurs données au-delà de leur compte. À la purge, leurs traces y sont supprimées ou anonymisées.
- **Nature** : interprétation (analogie avec la règle CNIL sur les journaux).
- **Sources** : https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation ; guide des durées §2.7 — R5.6, R5.10, R5.12.
- **Date** : 2026-12-15

## Q32. Que doit contenir l'export « mes données » ?
- **Réponse** : ce que la personne a fourni et produit : profil, choix de partage du téléphone, adhésions, ses lieux, ses objets et photos, ses actions, ses messages envoyés et reçus, ses connexions ; données de tiers masquées ; jamais plus que ce qu'elle voit dans le service. L'export ne remplace pas la réponse complète au droit d'accès (art. 15), à prévoir par le contact données personnelles.
- **Nature** : texte clair (art. 15, 20) + interprétation sur le contenu.
- **Sources** : https://www.cnil.fr/fr/professionnels-comment-repondre-une-demande-de-droit-dacces ; https://www.cnil.fr/fr/le-droit-la-portabilite-obtenir-et-reutiliser-une-copie-de-vos-donnees — R4.4, R4.8, R4.14.
- **Date** : 2026-12-15

## Q33. Des téléphones déjà saisis passent en « non partagé » jusqu'à ce que la personne active le partage : bon choix ?
- **Réponse** : oui, c'est le seul sûr si le partage repose sur le consentement : l'inaction ne vaut pas consentement et le RT doit pouvoir le prouver. Garder la date du choix ; dire dans la politique qui voit le numéro partagé.
- **Nature** : texte clair (art. 4.11, 7.1) + recommandation CNIL.
- **Sources** : https://www.cnil.fr/fr/les-bases-legales/consentement — R2.8, R2.14, R7.4.
- **Date** : 2026-12-16

## Q34. Pour supprimer son compte, une confirmation par mot de passe ou par lien de connexion suffit-elle ?
- **Réponse** : oui : une demande depuis le compte authentifié suffit, sans pièce d'identité. Le lien doit aller à l'adresse déjà validée du compte, à usage unique et de courte durée. Des conditions préalables (objets d'autrui, dernier responsable) sont admissibles si la raison est dite et si l'effacement reste obtenu sous un mois par le contact données personnelles.
- **Nature** : recommandation CNIL + interprétation.
- **Sources** : https://www.cnil.fr/fr/professionnels-comment-repondre-une-demande-de-droit-dacces ; https://www.cnil.fr/fr/le-droit-leffacement-supprimer-vos-donnees-en-ligne — R4.3, R4.15, R4.16, R12.14.
- **Date** : 2026-12-16

## Q35. Garder l'identifiant d'un compte supprimé dans le journal, l'historique affichant « un compte supprimé », est-ce une anonymisation ?
- **Réponse** : non, c'est une pseudonymisation : l'identifiant isole la personne, les données restent personnelles. Admissible le temps de la durée propre du journal (6 à 12 mois) ; dans un historique qui vit avec l'objet, l'identifiant doit disparaître à cette échéance. Même libellé pour tous les comptes supprimés.
- **Nature** : recommandation CNIL (définitions) + interprétation.
- **Sources** : https://www.cnil.fr/fr/technologies/lanonymisation-de-donnees-personnelles — R5.10, R5.12, R5.14.
- **Date** : 2026-12-16

## Q36. Un journal des connexions sans adresse IP (sauf pour la limitation de débit) suffit-il ?
- **Réponse** : au regard de la reco CNIL, oui : elle demande auteur, date, heure, nature et référence, 6 à 12 mois, et conseille de montrer ses dernières connexions ; elle n'exige pas l'IP. Il faut aussi protéger les journaux contre ceux qui y figurent (administrateurs), les analyser et en informer les utilisateurs. Une obligation de garder des IP pourrait venir de la LCEN (décret 2021-1362) : non lu.
- **Nature** : recommandation CNIL ; volet LCEN à faire valider par un juriste.
- **Sources** : https://www.cnil.fr/fr/securite-tracer-les-operations ; https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation — R5.5, R12.10, R6.8.
- **Date** : 2026-12-16

## Q37. Le signalement par des personnes sans compte peut-il passer par le contact données personnelles ?
- **Réponse** : pour le RGPD, oui (réponse sous un mois, photo masquée pendant l'examen). Le règlement sur les services numériques (art. 16) imposerait à tout hébergeur un mécanisme électronique de notification ouvert à tous, sans exiger l'identité du notifiant, et (art. 17) de motiver un retrait auprès de l'auteur : texte non lu, à faire valider par un juriste.
- **Nature** : texte clair (art. 12, 17, 18 RGPD) ; volet DSA à faire valider par un juriste.
- **Sources** : https://www.cnil.fr/fr/demander-le-retrait-de-votre-image-en-ligne — R4.10, R6.7, R6.8.
- **Date** : 2026-12-16

## Q38. Quelle base légale pour montrer le matériel perso d'une personne, avec son nom, à toute la plateforme quand elle le choisit ?
- **Réponse** : le contrat est défendable : c'est la personne qui demande ce partage, il fait partie du service (prêt entre collectifs), il est réversible et jamais imposé. Conditions : la nécessité s'évalue pour cet élément du service à part ; les CGU le décrivent ; la personne sait, au moment du choix, que son nom est montré. Le consentement serait aussi valable (la conception remplit déjà ses conditions : choix actif, retrait simple, aucun effet sur l'accès au service) ; dans ce cas, l'information au moment du choix devient une condition de validité. Dans les deux cas, l'art. 25.2 est respecté : rien n'est ouvert à toute la plateforme sans un acte de la personne. Écrire la base retenue au registre.
- **Nature** : recommandation CNIL (méthode du contrat) + texte clair (art. 25.2) ; choix de base : interprétation.
- **Sources** : https://www.cnil.fr/fr/les-bases-legales/contrat ; https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre4 (art. 25) — R2.2, R2.12, R2.14, R2.15, R1.13.
- **Date** : 2026-12-20

## Q39. Faut-il dire à la personne, quand elle choisit « Tous les membres de la plateforme », que son nom sera montré avec chaque objet ?
- **Réponse** : oui. Le nom part vers de nouveaux destinataires : l'information doit précéder ce changement (art. 12, 13, loyauté art. 5.1.a), et la CNIL recommande de donner l'essentiel au point de collecte, la politique complète en second niveau. Si la base est le consentement, c'est une condition de validité. Dire en une phrase : nom, photos, ville, visibles et trouvables en recherche par tout membre connecté ; jamais le lieu, l'adresse ni le téléphone.
- **Nature** : texte clair (art. 5, 12, 13) + recommandation CNIL (information par niveaux).
- **Sources** : https://www.cnil.fr/fr/conformite-rgpd-information-des-personnes-et-transparence ; chapitre3 du RGPD (CNIL) — R3.1, R3.5, R3.6.
- **Date** : 2026-12-20

## Q40. Le responsable d'un collectif qui ouvre l'inventaire du collectif à d'autres décide-t-il pour les données des membres ? Que faut-il ?
- **Réponse** : le matériel du collectif n'est pas une donnée des membres ; le nom du collectif n'est pas une donnée personnelle en principe. Restent : photos où une personne serait reconnaissable, ville d'un lieu qui est le domicile d'un membre, téléphone du collectif (souvent un portable personnel), messages reçus par chaque responsable. Il faut : que le réglage ne touche que le matériel du collectif, jamais le matériel perso des membres ; que le téléphone du collectif et les noms des membres (historique, auteurs) n'apparaissent pas sur la fiche ; que l'accord d'une personne photographiée couvre ce partage (CGU) ; que les responsables sachent ce que montre la fiche et que les messages arrivent à chacun d'eux. Statut : un utilisateur qui paramètre l'audience d'un traitement peut être responsable conjoint (arrêt « page fan ») ; Collecti'FROG reste RT unique à titre provisoire, car elle fixe les niveaux et le contenu de la fiche.
- **Nature** : interprétation ; statut à faire valider par un juriste.
- **Sources** : https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:62016CJ0210 (points 35, 36, 39, 43) ; https://www.cnil.fr/fr/rgpd-comment-bien-identifier-son-role ; https://www.cnil.fr/fr/les-bases-legales/consentement — R1.11, R1.14, R7.1, R7.6.
- **Date** : 2026-12-20

## Q41. L'identifiant du compte qui a créé un modèle du catalogue (`created_by`) doit-il être mentionné, et effacé à la suppression du compte ?
- **Réponse** : oui pour les deux. C'est une donnée personnelle pseudonymisée : finalité (modération) et durée au registre, une ligne dans la politique (finalités, durée). À la purge du compte, le lien est effacé ; seul le journal garde l'identifiant jusqu'à son échéance (12 mois). Si l'amorçage du catalogue a rempli ce champ avec les auteurs des objets existants, c'est un traitement nouveau à mentionner. Bonne pratique : l'inclure dans l'export « Mes données ».
- **Nature** : texte clair (art. 5.1.e, 13, 30) + interprétation (durée).
- **Sources** : https://www.cnil.fr/fr/technologies/lanonymisation-de-donnees-personnelles ; https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation — R5.12, R5.14, R5.15.
- **Date** : 2026-12-20
