# 2026-12-13 — Passage sur Neon, comptes par joueur et rôles

## Réalisé
- **Synthèse de la stack** et comparaison avec la stack de référence (skill wnr-init-claude).
- **Veille sur l'authentification** : NIST 800-63B-4, FIDO (passkeys), outils de JdR (D&D Beyond, Foundry, Owlbear). L'option comptes par e-mail suit la norme des outils de JdR.
- **Spec** `docs/superpowers/specs/2026-12-13-neon-comptes-roles-design.md` et **plan** `docs/superpowers/plans/2026-12-13-neon-comptes-roles.md`, avec deux repasses utilisateur intégrées.
- **Code fait sur la branche `dev` (non poussée)**, 22 commits, 114 tests, `tsc` propre, `next build` OK. Chaque tâche relue par un sous-agent, puis une relecture finale de toute la branche et sa vague de corrections.
  1. Base locale Postgres dans Docker (port 5433). `.env` pointe dessus. Les URL de production sont dans `.env.prod-source` (ignoré par git, jamais chargé par Next).
  2. Portraits vers Cloudflare R2 (module repris de viloris-studio).
  3. Script `npm run migrate:neon` : copie Supabase vers Neon, source en lecture seule par construction, cible vide exigée, cible Supabase refusée, contrôle champ par champ. `npm run db:copie-locale` remplit la base locale avec les vraies fiches.
  7. Tables Better Auth + `User.role` + `Character.userId` (migration additive).
  8. Connexion par code e-mail (Better Auth emailOTP), inscription fermée, routes inutiles fermées, limite seulement sur les routes du code, `MAIL_CONSOLE` ignoré sur Vercel.
  9. Droits vérifiés côté serveur dans chaque action (18 actions). Failles de « mass assignment » fermées au passage.
  10. Invitation + rattachement en un geste, retrait d'accès, script `npm run mj -- <email>`.
  11. Écran de connexion e-mail puis code, mot de passe commun et `jose` supprimés.
  12. Lecture seule, « Ta fiche » en premier, `/mj` en 404 pour un joueur, section Joueurs.
  Corrections finales : erreur d'envoi visible, URL du site avec repli, garde qui refuse les tests sur une base non locale, changement de fiche en une transaction.
- **Découvert et corrigé** : avant aujourd'hui, `npm test` écrivait dans la base de production.
- Base locale vérifiée à la fin : Campaign=1 Character=4 Item=45 Note=3, 0 compte.
- Branche `dev` poussée sur GitHub.
- **Neon** : connexion faite (`neonctl auth`). Projet `jdr-book` créé dans l'organisation perso (`org-blue-fire-11154492`, projet `odd-pine-98967068`, Francfort, Postgres 18), branches `main` et `dev`. Adresses rangées dans `.env.neon` (ignoré par git). Worktree `.superpowers/lot1` au commit `2ef066f`. Les 5 migrations sont posées sur la branche Neon `dev` (tâche 4, étape 3).
- **Cloudflare R2** : bucket `jdr-book-portraits` créé (Europe de l'Ouest), adresse publique r2.dev active, clé limitée au bucket collée par Adrien dans `.env.prod-source`.
- **Tâche 4 faite (répétition)** : copie Supabase vers Neon `dev` réussie. 5 portraits sur R2, Campaign=1 Character=4 Item=45 Note=3, 0 différence. L'app du lot 1, construite sur Neon `dev`, affiche les 4 fiches, la page MJ et les portraits R2 sur téléphone (390 px).
- **Tâche 5, bascule de production faite** (accord d'Adrien) :
  1. Neon `main` : 5 migrations, puis copie. Campaign=1 Character=4 Item=45 Note=3, 0 différence.
  2. Vercel : `DATABASE_URL` et `DIRECT_URL` de Production pointent sur Neon `main`. Preview (`dev`) pointe sur Neon `dev`. Les 5 variables R2 sont ajoutées en Production et en Preview (`dev`). Les valeurs Supabase restent dans `.env.prod-source` et sur la Preview générique.
  3. `main` avancé jusqu'à `2ef066f` (lot 1 seul) et déployé.
  4. **Déploiement Lot 1 sur Neon : `dpl_A57YzS4Nm9suJTChfD3t5PfmETny`** (jdr-book-5phfs9q1p). C'est la cible d'Instant Rollback de la tâche 13.
  5. Dernier déploiement sur Supabase : jdr-book-bigose6fl. Retour arrière si la tâche 5 échoue : remettre les adresses Supabase en Production, puis redéployer.
  6. Site en ligne (200), 4 portraits servis depuis R2 (200).
  7. Adrien a vérifié sur téléphone : tout s'affiche. Le contrôle `--check` donne 0 différence avec Supabase. Aucune écriture n'est encore passée par Neon : la première sauvegarde réelle a été confirmée ensuite (voir plus bas).

- **Next.js mis à jour en 16.5.1 sur `dev`** (commit `c73b06c`, non poussé) : `tsc`, 114 tests, `next build` et `next start` OK. L'audit npm ne signale plus de faille sur `next`. React reste en 19.2.4.
- **Mise à jour reportée en production** (accord d'Adrien) : commit `f7eb78e` sur `main`, préparé dans une copie de travail temporaire à partir du lot 1 seul (40 tests, `tsc`, build, `next start` OK). Vercel a déployé avec succès (jdr-book-qws7n9q71, `dpl_7h9UxrqbRp5JRxGPdn9wCoHV9hz1`). Le site répond normalement (accueil 200, pages privées vers la connexion).
- **Nouvelle cible d'Instant Rollback pour la tâche 13 : `dpl_7h9UxrqbRp5JRxGPdn9wCoHV9hz1`** (lot 1 sur Neon, Next 16.5.1). L'ancienne cible `dpl_A57YzS4Nm9suJTChfD3t5PfmETny` reste valable, mais elle tourne en Next 16.2.10, qui a des failles.
- `main` fusionné dans `dev` (114 tests OK).
- **Première écriture sur Neon confirmée** : Adrien a vérifié sur téléphone l'affichage (fiches, portraits) et une modification remise ensuite.
- **Notes et Histoire privées** (décision d'Adrien, sur ma reco) : un joueur ne voit plus les Notes, Passé, Traits, Liens et Présages des autres fiches. Le serveur vide ces champs dans `getCharacter` et `listCharacters`, donc ils n'arrivent pas au navigateur. Le joueur et le MJ les voient toujours. Test ajouté (115 tests), build OK, vérifié dans le navigateur à 390 px avec un joueur de test en base locale (retiré ensuite). Sur `dev`, non poussé.
- **Blocker SMTP levé** : Adrien a créé le mot de passe d'application Google `cairn-jdr` sur contact@viloris.io et l'a mis dans Vercel. `SMTP_USER` (Config) en Production et Preview, `SMTP_PASS` (Secret) en Production et en Preview. Pas de redéploiement : le lot 1 n'envoie pas d'e-mail. Le code a été collé une fois dans la conversation : conseil donné de le régénérer (à confirmer par Adrien).
- **Tâche 13 faite : comptes en production** (demande d'Adrien, tout enchaîné) :
  1. Vercel (CLI déjà connectée) : `BETTER_AUTH_SECRET` nouveau, différent en Production et en Preview ; `BETTER_AUTH_URL=https://jdr-book.vercel.app` en Production seulement (la preview se fie aux `trustedOrigins` Vercel).
  2. Neon `dev` : migration `add_auth_and_roles` (6 en tout), compte MJ contact@viloris.io.
  3. `dev` poussé, preview jdr-book-auie27xam testée via `vercel curl` (preview protégée) : e-mail reçu dans contact@viloris.io, connexion par code OK, `/mj` 200 avec les fiches et la section Joueurs. Invitation et lecture seule non refaites sur la preview (couvertes par les tests et le contrôle navigateur local).
  4. Neon `main` : même migration, même compte MJ.
  5. `dev` fusionné dans `main` (`1c624f3`), déployé (`dpl_7hMpReGVJyQLodovtLiRfrMSnogS`). Site 200, pages privées vers la connexion, code envoyé et reçu depuis la production.
  6. Comptages production après coup : Campaign=1 Character=4 Item=45 Note=3 User=1.
- Adrien confirme : tout fonctionne en production.
- **Renommage en « Cairn JDR »** (commit `cac1f4b`, déployé plus tard) : expéditeur, objets et textes des e-mails, titre du site, nom d'appli, cartes de partage, titre de la modale de connexion. Le logo « Cairn » et la ligne « Carnet de campagne » des pages restent (visuel, à trancher par Adrien).
- **Rôles en local** (commit `dd21b43`, sur `dev`) : `npm run comptes:locaux` crée `mj@local.test` et un compte `<fiche>@local.test` par fiche, dans la base locale seulement. Une barre « Rôle local » en bas à gauche de chaque page bascule de compte sans code. Elle n'existe que hors Vercel et sur une base localhost (`isLocalDev`). Vérifié au navigateur (390 px) : MJ, puis joueur Lotus (page MJ en 404, autre fiche en lecture seule sans Notes). 121 tests.
- **Modèles d'e-mails** : canevas de design avec 3 styles (Parchemin, Sobre, Fiche de jeu), chacun pour le code et l'invitation : https://claude.ai/artifact/8jUQBbxAjKrqqkcwUbn216. Variantes ajoutées ensuite : bande du grimoire sur le code, invitation illustrée (grimoire + encart « Ta fiche » avec portrait), invitation avec le personnage à capuche.
- **Choix d'Adrien : Parchemin avec la capuche.** Codé (commit `91e9d93`) : gabarit Parchemin pour les deux e-mails ; l'invitation ouvre sur le bandeau `public/email/capuche.jpg` (JPG, hébergé sur le site) et montre la fiche donnée (nom + portrait s'il existe). Le code reste sans image. 124 tests, rendu vérifié au navigateur (390 px).
- **Mis en ligne** : `dev` fusionné dans `main` (`ff5c614`), déployé. Titre « Cairn JDR », bandeau servi (200), barre « Rôle local » absente en production. Code reçu depuis la production : expéditeur « Cairn JDR », objet « … · ton code Cairn JDR ».
- **Barre « Rôle local » déplacée en bas à droite** (commit `3820511`, `dev` seulement) : en bas à gauche, elle était sous le voile de la fenêtre de connexion et sous le badge Next.js. Vérifiée avec la fenêtre ouverte : clic, choix de Lotus, table ouverte. Sessions locales vidées pour ce test.
- `AGENTS.md` réécrit par `next dev` (Next 16.5.1), commité tel quel.
- **Tâche 6 avancée (sur décision d'Adrien, sans attendre le 13/01)** : commit `560c681`. Supabase retiré du code : script de migration, client, paquet, hôte d'images. `npm run db:copie-locale` lit maintenant la production Neon (`NEON_MAIN_DIRECT` de `.env.neon`, lecture seule) au lieu de Supabase. Copie de travail `.superpowers/lot1` retirée. 120 tests (4 tests des gardes de migration supprimés), build OK.
- Base locale recopiée depuis la production Neon : 0 différence, comptes de test reliés. 0 portrait Supabase en local et en production.
- Mis en ligne : `main` `64f2808`, déploiement réussi ; `/` 200, bandeau 200, pages privées vers la connexion, code envoyé.
- `NEXT_PUBLIC_SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` retirées de Vercel (Production et Preview), sur accord d'Adrien.
- Fin de session : backlog `reste-a-faire.md` créé avec les points ouverts des sessions de juillet ; les points caducs (ancien mot de passe partagé, `loginAppAction`, Aelric, branche `dev`) y sont listés comme écartés.
- `.env.prod-source` : adresses Supabase supprimées ; il ne gardait que les clés R2 (seule copie locale), renommé `.env.r2`, lu par aucun script.

- **Comptes de la table refaits et invitations envoyées** (demande d'Adrien) : script `npm run invitations -- <liste> [--go] [--seulement …]` (commit `659d2e6` sur `dev`, non poussé). Mode essai par défaut, une transaction pour les comptes, puis un e-mail par compte ; le MJ reçoit « Tu es le MJ de la table ». Répété en local, 127 tests.
  - Production : compte joueur Gmail d'Adrien supprimé ; contact@viloris.io passe MJ → joueur (Coltar) ; Sofiane MJ ; Sarah Lotus ; Solveig Elayne ; Antoine Kezac.
  - 5 invitations envoyées depuis la machine d'Adrien, avec un mot de passe d'application Google lu dans `.env.smtp` (ignoré par git). 4 lettres de ce mot de passe se sont affichées dans une erreur.
  - Adrien n'a plus la page MJ : c'est Sofiane.

## Reste à faire
Priorités de la prochaine session, dans cet ordre :
1. **Supprimer le mot de passe d'application utilisé pour les invitations** chez Google, (le fichier `.env.smtp` est déjà supprimé). Vérifier que Sofiane, Sarah, Solveig et Antoine arrivent à se connecter : la roue de la page MJ le montre maintenant (point rouille = au moins un joueur jamais venu ; 2 en fin de journée), et « Renvoyer l'invitation » est sur `/mj/reglages`.
2. ~~**Pousser `dev`**~~ : fait (`dev` et `main` à jour en fin de journée).
3. **Après une soirée de jeu sans souci** : retirer `APP_PASSWORD` et `AUTH_SECRET` de Vercel, et la mémoire « APP_PASSWORD reste slip ». Retour arrière d'ici là : Instant Rollback vers `dpl_7h9UxrqbRp5JRxGPdn9wCoHV9hz1` (lot 1 sur Neon, Next 16.5.1).
4. **Fin de la tâche 6** :
   - Adrien : supprimer le projet Supabase dans son tableau de bord ;
   - vérifier `DATABASE_URL` et `DIRECT_URL` « Preview » générales de Vercel (147 jours) : sans doute Supabase, les retirer.

Autres points :
- À trancher : le logo « Cairn » et la ligne « Carnet de campagne » sur les pages (gardés tels quels au renommage).
- Les portraits sont en WebP : ils ne s'affichent pas dans Outlook bureau (Gmail et Apple Mail les montrent). Le nom de la fiche reste lisible.
- `/simplify` n'a pas été lancé avant les commits de code (ni le 12/12, ni aujourd'hui : Next, notes privées, renommage, rôles locaux, e-mails).
- Petits points différés (non bloquants) : test better-auth parfois lent (> 5 s au premier accès base), pastilles de fatigue en lecture seule qui ont l'air cliquables, débordement de 8 px du bandeau avec les barres de défilement classiques (ancien).
- Mémoire « APP_PASSWORD reste slip » à retirer après une première soirée de jeu sur les comptes.
- Les reports des sessions précédentes (colonnes `*Max`, lâcher un objet, réordonner, champ `sorts`, lots 3 à 5, optionnels landing et vidéos) vivent maintenant dans `reste-a-faire.md`.
- Archivage fait avec l'accord d'Adrien : `2026-07-19`, `2026-07-20` et `2026-07-21` déplacées dans `archive/` (points ouverts dans `reste-a-faire.md`).

- **`SMTP_PASS` régénéré** dans Vercel : confirmé par Adrien (point fermé).

## Blockers
- Levés aujourd'hui : accès Neon, Cloudflare R2 et Vercel.
- Levé ensuite : le mot de passe SMTP est dans Vercel. Plus de blocker.

## Décisions
- Sofiane est le MJ de la table ; Adrien joue Coltar avec contact@viloris.io.
- Les comptes de la table se gèrent depuis une liste « adresse => fiche ou MJ » avec `npm run invitations` ; la liste n'est pas versionnée (adresses personnelles).
- Comptes par code e-mail, sur le modèle de viloris-studio (préféré au mot de passe commun + choix du personnage).
- Pas de code de secours MJ. Expéditeur contact@viloris.io, nom « Carnet Cairn ».
- Portraits sur Cloudflare R2 plutôt que Vercel Blob (cohérence avec viloris-studio).
- Le lot 1 part du commit `2ef066f`, jamais de `dev` qui contient le lot 2.
- Retour arrière du lot 2 : Instant Rollback vers le déploiement Lot 1 (construit sur Neon), jamais plus ancien.

## Leçons de méthode
- **Une base de test partagée avec la production est un piège silencieux** : les tests créaient et supprimaient des fiches en prod depuis juillet.
- **Un changement de schéma casse les scripts qui lisent l'ancienne base avec le nouveau client Prisma** : lire la source en SQL brut.
- **Une relecture par tâche ne voit pas tout** : la relecture finale a trouvé l'erreur d'envoi masquée et les commandes de migration qui auraient visé la base locale.

## Suite : section Joueurs rangée (soir)

### Réalisé
- Maquettes de trois options sur un canevas Claude Design (téléphone et bureau), puis repasse utilisateur : https://claude.ai/artifact/H8jPMu5Ya2hSAQNHXff9LE. **Option A retenue par Adrien** : section repliée.
- Codé sur `dev` (commit `56b81d0`, non poussé) :
  1. La section Joueurs de la page MJ est repliée sur une ligne à chaque visite : « 4 joueurs · N jamais connecté(s) ».
  2. Une carte de joueur jamais connecté porte la pastille « Jamais connecté » et un lien « Renvoyer l'invitation ».
  3. Une invitation crée maintenant le compte avec `emailVerified` à faux. Better Auth le passe à vrai à la première connexion par code. Pas de migration. Le script `invitations` fait pareil.
- 129 tests, `tsc` et build OK. Vérifié au navigateur à 390 px et à 1280 px, e-mail renvoyé dans la console (`MAIL_CONSOLE=1`).

- Avec l'accord d'Adrien : en production, les 2 joueurs sans session sont passés à `emailVerified` faux, donc « jamais connecté ». Les 2 autres joueurs et le MJ restent vérifiés.
- Mis en ligne : `dev` poussé, fusionné dans `main` (`248110d`), déploiement Vercel réussi. `/` 200, `/mj` redirige vers la connexion, bandeau 200.

### Reste à faire
- À vérifier par Sofiane (ou Adrien) sur la page MJ : la ligne « 2 jamais connectés » et le renvoi d'invitation en vrai.

### Décisions
- « Jamais connecté » = `emailVerified` à faux, plutôt qu'une colonne `lastLoginAt` (évite une migration) ou les sessions (supprimées à la déconnexion).
- Vérifier en local sur `next start -p 3100` demande `BETTER_AUTH_URL=http://localhost:3100` (sinon « Invalid origin ») et `MAIL_CONSOLE=1` (sinon l'e-mail part pour de vrai).

## Suite : page « Réglages de la table » (soir)

### Réalisé
- Adrien trouvait la section repliée encore trop visible pour un geste d'une fois par campagne. Nouvelles maquettes D, E, F sur le même canevas (page « Réglages de la table »), repasse utilisateur, puis canevas refait en priorité ordinateur : **le MJ joue sur son ordinateur**. **D validé par Adrien.**
- Codé sur `dev` (commit `e21231a`, non poussé) :
  1. La section Joueurs quitte `/mj`. Une roue dentée en haut à droite du bandeau mène à `/mj/reglages`.
  2. Un point rouille sur la roue signale un joueur jamais connecté ; au survol, l'infobulle « Réglages de la table · N joueur(s) jamais connecté(s) ».
  3. Page « Réglages de la table » : joueurs jamais connectés en tête, formulaire d'invitation sous la liste. 404 pour un joueur, comme `/mj`.
- 129 tests, `tsc`, build OK. Vérifié au navigateur en 1280 px (roue, infobulle, page, renvoi) et en 390 px (pas de débordement). Un joueur reçoit bien un 404.

- Mis en ligne avec l'accord d'Adrien : `main` `e4eaebb`, déploiement Vercel réussi. `/` 200, `/mj` et `/mj/reglages` redirigent vers la connexion sans session.

### Reste à faire
- Sofiane : voir la roue avec le point (2 joueurs jamais connectés en production) et renvoyer les invitations si besoin.

### Décisions
- Les gestes rares du MJ vont sur `/mj/reglages`, derrière la roue. La page MJ ne garde que le jeu.

## Suite : cadrage des nouvelles demandes de la table (soir)

Huit demandes reçues (liste + WhatsApp). Adrien veut **tout cadrer d'abord, coder à la fin**.

### Réalisé
- **Données corrigées en production** (accord d'Adrien) : 4 objets passés en type `arme` : Hache de Coltar (`cms06u22100050n1q0o3kcymv`, avant `equipement`), Bâton de Lotus (`cmxkkexhe000ll5042susuwo3`, avant `equipement`), Arme de jet de Lotus (`cmxkkf8l6000nl504z9qthq2b`, avant `equipement`), Épée courte de Lotus (`cmxkrxrqb0004l907ny8b1t65`, avant `armure`). Même chose en base locale. Les 17 armes des 4 PJ sont maintenant de type `arme`.
- Canevas du point 1 : https://claude.ai/artifact/Uabn3nVHbZ3bMepnZ8kskP (A, B, C pour les armes ; T1, T2 pour le type).
- Code commencé puis mis en pause (non commité, sur `dev`) : `weaponSummary()` dans `src/lib/inventory.ts` + 2 tests dans `inventory.test.ts` (passent).

### Décisions (cadrage)
1. **Armes sur la page MJ** : une ligne d'armes sous chaque PJ (maquette A), cartes téléphone aussi. Arme = objet de type `arme`, doublons regroupés (×2), « dé ? » si pas de dé. **Type d'objet en boutons** dans la fenêtre de l'objet (maquette T1) : Arme · Armure · Équipement · Grimoire · Ration ; dé + bonus pour une arme, repas pour une ration. Raison : le type se choisissait à l'ajout puis devenait invisible.
2. **Endommagée / Cassée** : repère seul (aucun calcul), sur armes et armures. Trois boutons Intacte · Endommagée · Cassée dans la fenêtre de l'objet. Visible sur la ligne d'inventaire et la page MJ ; dé barré si cassée. Joueur et MJ le changent. Migration : un champ d'état sur `Item`.
3. **Potions / rations** : **mis de côté**, demande trop vague. Constat en base : les 4 joueurs rangent leurs rations dans l'encart Potions ; les potions à effet (anti-feu, invisibilité) sont en équipement ; « Ration avariée » existe.
4. **Dés** : les joueurs gardent leurs vrais dés ; **seul le MJ lance dans l'app**. Bouton dé flottant sur la page MJ → petit panneau. Un seul dé (d4 d6 d8 d10 d12 d20), bonus/malus par −/+, résultat « brut ± bonus = total », 5 derniers jets en mémoire de page (rien en base, pas de temps réel).
5. **Livre MJ** : démarre vide, le MJ écrit tout, privé au MJ. Bouton « Donner à… » qui copie une entrée dans l'inventaire d'un PJ (un sort → un grimoire). Onglets Potions, Sorts, Objets, **Créatures**.
6. **Running order** = **ordre de tour en combat**. Le MJ range à la main (PJ en tête par défaut). PJ d'un clic, créatures piochées dans le bestiaire avec PV à décompter. Visible du MJ seul.
7. **Bestiaire** : démarre vide, le MJ écrit tout. C'est le 4e onglet du livre MJ (fiche : nom, PV, armure, FOR, DEX, VOL, attaques, critique, description).
8. **PV max** : revient **pour les PV seulement** (revient sur la décision de juillet), repère « 7/9 » sans plafond, réglable par joueur et MJ. Les `pvMax` actuels (Coltar 10, autres 1, valeurs de juillet) seront **effacés** : affichage « PV/? » jusqu'au réglage. Demande sans doute `pvMax` nullable.

### Maquettes et repasses
- Maquettes des points 2, 4, 5+7, 6 et 8 ajoutées au même canevas (renommé « Cairn JDR · Nouvelles demandes de la table »).
- Quatre repasses utilisateur faites et appliquées (accord d'Adrien) :
  1. PV max non réglé : bouton « Mon max = PV actuels » dans la fenêtre des PV.
  2. État de l'objet remonté juste sous le type.
  3. Bouton dé sur les trois pages MJ (page MJ, Livre, Combat) ; bonus remis à 0 quand on change de dé ; un clic sur l'attaque d'une créature en combat ouvre le dé déjà choisi.
  4. Écran « Nouvelle entrée » du livre maquetté (champs selon l'onglet, stats pour une créature).
  5. Règles : potion donnée en double → quantité +1 ; don refusé si le PJ n'a plus de ligne libre ; combat en cours gardé sur l'ordinateur du MJ (survit au rechargement) ; PV des PJ relus toutes les quelques secondes sur la page Combat ; « Fin du combat » annulable quelques secondes.

- Icônes d'état (choix d'Adrien) : fissure ocre = Endommagée, lame brisée rouille = Cassée. Icône seule sur la ligne d'inventaire du téléphone ; icône + mot dans la fenêtre de l'objet et sur la page MJ.
- Arme sans dé sur la page MJ : **le nom seul** (« dé ? » abandonné).
- **Animation du dé retenue : D, dé en 3D** (SVG calculé, sans bibliothèque), forme réelle de chaque dé. Il roule 0,9 s et se pose sur le jet brut ; avec un bonus, une pastille « +2 » descend sur le dé, puis il bascule sur une face qui affiche le total en doré (0,45 s), même si ce total n'existe pas sur le dé (21, 0, négatif). Sans bonus, pas de bascule. Mouvements réduits respectés. Le code de la maquette (`AnimDe3D.dc.html` du canevas) sert de base : géométrie des 6 dés vérifiée par simulation.
- Alignement vertical des pastilles d'état sur la page MJ corrigé (centrées, plus sur la ligne de base).

- Dernière repasse : deux conforts appliqués (clic sur le dé pour finir l'animation ; bouton « Mes PV sont au max : N »). Maquettes validées par Adrien.
- **Plan écrit** : `docs/superpowers/plans/2026-12-13-demandes-table.md` (lots A à D, no-gos, fondrières). Code du dé 3D copié dans `docs/maquettes/de-3d.dc.html`.

### Reste à faire (cadrage → code)
1. ~~Coder les lots A, B, C, D~~ : fait, voir la section suivante.
2. La migration du lot A efface les PV max en production : prévenir la table.
3. Point 3 (potions/rations) : attendre une demande précise de la table.

## Suite : code des lots A à D (sur `dev`, rien en ligne)

### Réalisé
- Lot A (`1cc93af`) : ligne d'armes sous chaque PJ sur la page MJ ; type en boutons et état (Intacte, Endommagée, Cassée) dans la fenêtre de l'objet ; icône d'état et dé barré sur la ligne d'inventaire ; PV max revenu comme repère (x/max ou x/?). Migration `20261213210000_item_etat_pv_max`.
- Lot B (`d3be582`) : dé 3D du MJ (bouton rond en bas à droite). Correction par rapport à la maquette : la vue de trois-quarts passe de 28° à 16°, sinon une face voisine passait devant le résultat sur le d20. Un test le vérifie pour chaque face de chaque dé. Chiffres décoratifs atténués.
- Lot C (`5b8c827`) : livre du MJ `/mj/livre` (Potions, Sorts, Objets, Créatures), « Donner à… ». Migration `20261213220000_book_entry`. Liens « Livre du MJ » et « Combat » dans le bandeau de la page MJ.
- Lot D (`daee592`) : ordre de tour `/mj/combat`, gardé dans le navigateur du MJ.
- 153 tests, `tsc` et build passent. Tout vérifié au navigateur sur `next start -p 3100`.
- Le sélecteur « Rôle local » (local seulement) passe en bas à gauche, pour laisser la place au dé.

### Reste à faire
- Accord d'Adrien pour pousser sur `main` et appliquer les 2 migrations en production. La première efface les PV max : prévenir la table.
- Point 3 (potions / rations) laissé de côté : demande trop vague.

### Décisions
- `/simplify` a été oublié avant les commits B et C ; passé avant le commit D, sur les trois lots.
- `cc6bf46` : tous les éléments interactifs passent en Radix UI (choix en boutons, listes, onglets, menu, panneau du dé, case Épuisé·e, repli Histoire, infobulles). Noms longs gérés : nom d'arme coupé à 12rem sur le tableau MJ, avec le nom complet au survol ; il passe à la ligne sur téléphone. Seul le sélecteur « Rôle local » (local uniquement) garde une liste native.
- Décision : shadcn avait installé un paquet npm parasite `cn` ; retiré, les imports pointent vers `@/lib/utils`.
- `df7e083` : la main (`cursor: pointer`) sur tout élément cliquable. Tailwind v4 ne la met plus sur les boutons et Radix ne gère que le comportement. Une seule règle dans `globals.css` ; un élément désactivé garde la flèche.

## Fin de session

### Réalisé
- Les 7 demandes cadrées de la table sont codées sur `dev` (lots A à D), plus la conversion Radix, les noms longs et le curseur.
- 153 tests, `tsc` et build passent ; chaque écran vérifié au navigateur (390 px et 1280 px).

### Reste à faire (priorité)
1. Accord d'Adrien pour pousser `dev` sur `main` (mise en ligne Vercel).
2. Appliquer en production les migrations `20261213210000_item_etat_pv_max` et `20261213220000_book_entry`. La première efface les PV max : prévenir la table que chacun règle le sien.
3. Après la mise en ligne : faire essayer le dé, le livre et le combat à Sofiane, sur son ordinateur.
4. Point 3 (potions / rations) : attendre une demande précise de la table.

### Blockers
- Aucun technique. La mise en ligne attend l'accord d'Adrien.

### Décisions
- Le combat reste dans le navigateur du MJ (localStorage) : pas de partage entre appareils.
- Le livre et le bestiaire démarrent vides : le MJ écrit tout, pas de contenu SRD.
- Ne pas créer de base fantôme : pour comparer schéma et base, `prisma migrate diff --from-url --to-schema-datamodel`.
- Un serveur de test `next start -p 3100` resté ouvert sert l'ancien build après un nouveau `next build` : vérifier `lsof -ti :3100` avant de relancer.


## Suite : livre d'exemples et panneau latéral (nuit)

### Réalisé
- **Livre du MJ, entrées d'exemple** (base locale seulement) : 6 potions (liste de prix de la table, potions de soins « Soigne 1dX PV »), Flammèche, Caillou magique, Onyx, Squelette (bestiaire Cairn). Script rejouable `scripts/livre-exemples.sql` (à lancer en production après la migration du livre).
- **Panneau latéral** : maquette A sur le canevas (artboard `PanneauA`), trois repasses, validée par Adrien. Spec `docs/superpowers/specs/2026-12-13-panneau-mj-design.md`, plan `docs/superpowers/plans/2026-12-13-panneau-mj.md`.
- Codé sur `dev` (`99ff413`, non poussé) :
  1. Livre et Combat dans un panneau de 420 px à droite de `/mj` ; pousse la page dès 1280 px, recouvre en dessous, pleine largeur sur téléphone.
  2. Boutons Livre, Combat et roue sous le portrait, accrochés en haut à droite au défilement.
  3. Ordre de tour par glisser-déposer (dnd-kit, poignée seule, clavier et tactile).
  4. Clic sur une créature du combat → sa fiche ; « Combat · R2 » pendant la lecture du Livre ; PJ du tour surligné dans le tableau ; Échap ferme ; onglet gardé au rechargement, sans animation.
  5. `/mj/livre` et `/mj/combat` redirigent vers `/mj`. « Épée (d6) ou arc (d6) » donne deux attaques.
- 158 tests, `tsc` et build OK. Vérifié au navigateur à 1440, 1280, 1024 et 390 px (souris, clavier, Échap, rechargement, formulaire).

### Reste à faire
1. Accord d'Adrien pour pousser `dev` sur `main` (lots A à D + panneau), appliquer les 2 migrations, puis lancer `scripts/livre-exemples.sql` en production.
2. ~~Confort : au rechargement, le bouton dé glissait vers sa place~~ : corrigé, il glisse seulement avec le panneau.

- Dé : les jets précédents passent sur une ligne de pastilles (« d20 · 13 », détail au survol) ; le panneau du dé garde la même hauteur du premier au cinquième jet.

### Décisions
- La roue des réglages descend sous le portrait avec Livre et Combat (remplace le choix du 13/12 « roue en haut du bandeau »).
- Un clic sur Livre ou Combat ouvre toujours l'onglet ; fermer = croix ou Échap.
- dnd-kit « classique » (`@dnd-kit/core` + `sortable`), pas le nouveau `@dnd-kit/react` encore en 0.x.
- Leçon : une classe `duration-*` sans propriété de transition anime toutes les propriétés ; la poser seulement quand la page est prête.

## Mise en ligne (nuit)

### Réalisé
- Migrations `20261213210000_item_etat_pv_max` et `20261213220000_book_entry` appliquées sur Neon `dev` et Neon `main` (production).
- PV max de production effacés par la migration. Valeurs d'avant, pour retour arrière : Coltar 10, Elayne 1, Kezac 1, Lotus 1.
- `scripts/livre-exemples.sql` lancé en production : 6 potions, 1 sort, 1 objet, 2 créatures.
- `dev` fusionné dans `main` (`437860b`, sans conflit), 158 tests et build OK, poussé. Déploiement Vercel réussi. `/` 200 ; `/mj`, `/mj/livre`, `/mj/combat` redirigent vers la connexion sans session.

### Reste à faire
1. Prévenir la table : chacun règle son PV max (bouton « Mes PV sont au max » dans la fenêtre des PV).
2. Sofiane essaie sur son ordinateur : panneau Livre / Combat, dé, glisser-déposer.
3. Non vérifié connecté en production (pas de session MJ de ce côté) : un premier passage d'Adrien sur `/mj` le confirme.

## Fin de session (nuit du 13 au 14)

### Réalisé
- Toute la table s'est connectée (constaté en base de production) : Coltar, Lotus, Sofiane (MJ), Elayne, Kezac. **Blocker levé** : les 2 joueurs « jamais connectés » le sont maintenant ; plus besoin de renvoyer d'invitation (points des sections « Joueurs rangée » et « Réglages de la table » fermés).
- Mise en ligne des lots A à D, du panneau latéral, de l'historique du dé en pastilles et du Livre d'exemples (voir « Mise en ligne »).

### Reste à faire (priorité de la prochaine session)
1. Prévenir la table : chacun règle son PV max.
2. Premier passage d'Adrien connecté sur `/mj` en production ; puis Sofiane essaie le panneau, le dé et le glisser-déposer sur son ordinateur.
3. Supprimer chez Google le mot de passe d'application des invitations (point 1 du début de session, toujours ouvert).
4. Après une soirée de jeu sans souci : retirer `APP_PASSWORD` et `AUTH_SECRET` de Vercel et la mémoire « APP_PASSWORD reste slip ».
5. Fin de la tâche 6 : supprimer le projet Supabase ; vérifier les `DATABASE_URL` / `DIRECT_URL` « Preview » générales de Vercel.
6. Point 3 (potions / rations) : attendre une demande précise de la table.

### Blockers
- Aucun.

### Décisions
- On sait qui s'est connecté (première connexion et dernière connexion par code), pas qui revient chaque jour : la session reste ouverte plusieurs jours.
