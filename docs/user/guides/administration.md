---
title: Administration
description: Valider les comptes et gérer la plateforme (administrateurs et modérateurs).
sidebar:
  order: 3
---

Les premiers administrateurs de la plateforme sont les adresses e-mail listées par l'hébergeur dans
la configuration (`PLATFORM_ADMIN_EMAILS`). À la première connexion, leur compte est créé et validé
automatiquement. La liste est lue au démarrage de l'application : un ajout ou un retrait prend effet
après son redémarrage. Tout administrateur peut ensuite nommer d'autres **administrateurs** et des
**modérateurs** dans l'application (voir [L'équipe](#léquipe)). L'administration s'ouvre depuis
l'entrée **Administration** de la navigation (le bouclier, après Collectifs), visible des seuls
administrateurs et modérateurs ; l'accueil affiche les demandes en attente avec un lien direct.

## La file d'attente

**Administration** a sept onglets : **Demandes**, **Signalements**, **Comptes**, **Collectifs**,
**Équipe** (administrateurs seulement), **Catégories** et **Catalogue**.
**Demandes** (`/admin`) rassemble toutes les demandes en attente : comptes, collectifs et
responsables, avec leur nombre en haut de la page. Chaque nouvelle demande vous est aussi signalée
par e-mail, avec un lien vers cette page, aux administrateurs comme aux modérateurs ; l'accueil en
affiche aussi le nombre.

**Collectifs** liste les collectifs validés, avec leur ville, leur nombre de responsables et
d'objets ; un nom mène à l'onglet **Responsables** du collectif.

## Valider les comptes

Dans la section « Comptes à valider » :

- **Accepter** ouvre le compte ; la personne reçoit un e-mail l'invitant à se connecter.
- **Refuser** ferme la demande ; vous pouvez indiquer un motif, qui est envoyé à la personne et
  affiché sur sa page « Votre compte ». Elle pourra refaire une demande plus tard.

Chaque décision est enregistrée dans l'historique de la plateforme (qui a décidé, quand), sans le
motif ni aucune donnée personnelle.

## Valider les collectifs

Les demandes de collectif apparaissent dans **Administration**, avec le nom de la personne qui les a
faites. Vérifiez que le collectif n'existe pas déjà sous un autre nom et que la personne en fait
bien partie.

- **Accepter** inscrit le collectif ; la personne qui l'a demandé en devient **responsable**.
- **Refuser** libère le nom ; le motif éventuel est envoyé par e-mail à la personne.

## Valider les responsables

Quand une personne demande à **devenir responsable** d'un collectif existant, la demande apparaît
dans **Administration**, section « Responsables à valider ». Vérifiez auprès des responsables
actuels si besoin, puis **Accepter** ou **Refuser** ; la personne est prévenue par e-mail.

## Nommer ou retirer un responsable

Sur la page d'un collectif, onglet **Membres**, administrateurs et modérateurs peuvent, comme ses
responsables, **Nommer** un membre **responsable** ou **Retirer le rôle de responsable** ; la
personne retirée reste membre. Un collectif garde toujours au moins un responsable.

Quand le collectif n'a aucun membre à nommer, la section **Remplacer un responsable** permet de
**Retirer** un responsable en indiquant l'e-mail d'un utilisateur validé qui le remplace. La
personne concernée est prévenue par e-mail.

## Comptes inactifs à régler

Un compte sans connexion depuis 2 ans est supprimé automatiquement, un mois après un e-mail
d'avertissement. Quand la personne est le dernier responsable d'un collectif, ou que du matériel
d'autres personnes est rangé dans ses lieux, la suppression est bloquée : le compte apparaît alors
en haut de **Comptes**, sous **Comptes inactifs à régler**. Contactez la personne (ou les membres du
collectif) pour nommer un autre responsable ou reprendre le matériel ; le compte est supprimé dans
l'heure qui suit.

## Désactiver un compte

L'onglet **Comptes** d'**Administration** liste les comptes actifs. **Désactiver** coupe immédiatement
l'accès de la personne : elle est déconnectée partout et ne peut plus recevoir de lien de connexion.
Rien n'est supprimé, et son matériel reste visible. Vous ne pouvez pas désactiver votre propre compte,
ni celui d'un administrateur de la configuration : pour retirer ses droits, l'hébergeur le retire de
`PLATFORM_ADMIN_EMAILS`. Un administrateur nommé dans l'application peut être désactivé par un autre
administrateur. Un modérateur ne peut désactiver ni réactiver le compte d'un administrateur (marqué
« administrateur ») ou d'un autre modérateur (marqué « modérateur »).

## Réactiver un compte

La section **Comptes désactivés** de l'onglet **Comptes** liste les comptes désactivés.
**Réactiver** rend à la personne ses accès : elle peut de nouveau demander un lien de connexion.
La réactivation est enregistrée dans l'historique de la plateforme.

## Gérer les catégories

**Administration**, onglet **Catégories**, liste les catégories dans l'ordre où elles apparaissent
dans le formulaire d'ajout et dans les filtres de recherche. Chaque changement s'y voit aussitôt.
**Liste** les montre en tableau (ordre, nom, clé, nombre d'objets) ; **Grille**, en petites cartes
côte à côte. L'affichage choisi reste après chaque changement.

- **Ajouter** une catégorie : tapez son nom en français dans le champ « Nouvelle catégorie », sous
  la liste, puis **+**. Elle s'ajoute en fin de liste. Deux catégories ne
  peuvent pas porter le même nom (majuscules et accents ne comptent pas).
- **Renommer** : le matériel garde sa catégorie, seul le nom affiché change.
- Les flèches **Monter** (↑) et **Descendre** (↓) changent sa place dans la liste.
- **Supprimer…** : une catégorie que personne n'utilise disparaît aussitôt. Si du matériel l'utilise
  encore (y compris du matériel archivé), choisissez d'abord la catégorie qui le reçoit ; son
  historique indique le changement.

Chaque changement est inscrit au journal, sans le nom de la catégorie.

## Tenir le catalogue des modèles

L'onglet **Catalogue** liste les modèles du catalogue partagé : d'abord ceux à valider
(« Proposé »), puis les validés, avec le nombre d'objets de chacun. Chaque marque et modèle saisis
sur un objet y entrent tout seuls.

- **Corriger et valider** : ouvrez le modèle, complétez la fiche (gamme, catégorie, valeur à neuf,
  puissance, poids, dimensions, note) et **Enregistrer et valider**. Si vous changez la marque ou le
  nom, les objets liés prennent le nouveau nom.
- **Fusionner un doublon** : « Alto TS-212 » et « Alto TS212 » sont le même modèle ? Ouvrez le
  doublon, choisissez le bon dans **Fusionner dans** (les noms les plus proches d'abord) et
  **Fusionner**. Ses objets passent au bon modèle ; l'ancien nom reste reconnu, il y mène.

Un nom déjà porté par un autre modèle est refusé : fusionnez plutôt les deux.

**Synonymes de la recherche**, en haut de l'onglet, sert à toute la plateforme : un groupe par ligne.

- `rallonge, enrouleur` : l'un trouve l'autre.
- `sono : enceinte, ampli` : « sono » trouve les autres, pas l'inverse.

## L'équipe

**Administration**, onglet **Équipe** (administrateurs seulement), liste les administrateurs et les
modérateurs.

- **Nommer** : indiquez l'adresse e-mail d'un compte validé et choisissez le rôle, **Modérateur** ou
  **Administrateur**. La personne garde son matériel et ses collectifs ; la section
  l'entrée **Administration** apparaît dans sa navigation à sa prochaine page. Nommer administrateur un modérateur change simplement son rôle.
- **Retirer** : la personne redevient un utilisateur ordinaire, aussitôt.

Un administrateur nommé dans l'application a exactement les mêmes droits que ceux de la
configuration, y compris nommer ou retirer d'autres administrateurs. Les administrateurs de la
configuration sont marqués « par la configuration » et ne peuvent pas être retirés ici. Personne ne
peut changer son propre rôle. Aucun e-mail n'est envoyé ; chaque nomination et chaque retrait sont
inscrits au journal.

L'ancienne adresse `/admin/moderateurs` mène à cet onglet.

### Les modérateurs

Les modérateurs partagent le travail des administrateurs. Ils traitent les demandes (comptes,
collectifs, responsables), désactivent ou réactivent des comptes, gèrent les catégories et retirent
du matériel abusif. Comme les administrateurs, ils voient le matériel de tous les collectifs, mais
pas l'adresse exacte des lieux. Ils ne peuvent agir ni sur un administrateur ni sur un autre
modérateur, et ne nomment personne.

## Traiter les signalements

L'onglet **Signalements** liste les signalements en attente, du plus ancien au plus récent, avec le
nombre de jours qui restent pour répondre (un mois au plus). Chacun dit ce qui est signalé, pourquoi,
les précisions et s'il vient d'un membre ou du formulaire public ; le nom de la personne n'est pas
affiché. Un e-mail prévient l'équipe d'un nouveau signalement (cinq par heure au plus).

- **Une photo** : **Masquer la photo** la cache à tous sauf à l'équipe pendant l'examen (**Ne plus
  masquer** la remet). **Retirer la photo** la supprime : écrivez le motif, envoyé au propriétaire
  et jamais conservé. **Garder la photo** clôt tous les signalements sur cette photo et la remet si
  elle était masquée : écrivez pourquoi, ce motif est envoyé à qui a signalé.
- **Un objet** : **Retirer l'objet (modération)** ouvre l'archivage habituel (voir plus bas) ; il
  clôt les signalements sur l'objet. **Traité** clôt le signalement quand le problème est réglé
  autrement (le propriétaire a corrigé la description, par exemple), **Classer sans suite** quand le
  contenu reste.
- **Formulaire public** : la page est décrite en mots ; retrouvez-la, agissez, puis **Traité** ou
  **Classer sans suite**. Si une adresse est donnée, vous pouvez y répondre directement.

À chaque décision, la personne qui a signalé reçoit un e-mail qui dit si le contenu a été retiré.
Quand il reste (**Garder la photo**, **Classer sans suite**), le motif est obligatoire : la loi
veut qu'elle sache pourquoi, et qu'elle puisse contester (auprès de l'association, puis de la
CNIL). Une contestation reçue à l'adresse de contact est réexaminée par un autre membre de
l'équipe. Un modérateur ne peut ni masquer ni retirer la photo du matériel personnel d'un administrateur
ou d'un autre modérateur.

## Retirer du matériel abusif

Sur la page d'un objet, un modérateur trouve **Retirer (modération)** ; un administrateur choisit
**Archiver** puis la raison **Retiré par la modération**. Écrivez au propriétaire pourquoi le
matériel est retiré : ce message lui est envoyé par e-mail (aux responsables du collectif s'il
appartient à un collectif) et n'est pas conservé. L'objet est archivé, pas supprimé : sa page et son
historique restent visibles de ceux qui le gèrent.

**Supprimer…** efface définitivement un objet. Quand ce n'est ni le vôtre ni celui de l'un de vos
collectifs, vous devez écrire le motif, envoyé de la même façon au propriétaire.

Un modérateur ne peut ni retirer ni supprimer le matériel personnel d'un administrateur ou d'un
autre modérateur, ni leur retirer le rôle de responsable d'un collectif.
