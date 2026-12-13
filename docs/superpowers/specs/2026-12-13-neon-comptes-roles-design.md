# Passage sur Neon, comptes par joueur et rôles

Date : 2026-12-13. Statut : validée par Adrien le 2026-12-13, repasse utilisateur intégrée.

## Pourquoi

Aujourd'hui tout le monde entre avec un mot de passe commun et peut tout faire :
modifier ou supprimer la fiche d'un autre, lire les notes du MJ. Adrien veut que
chaque joueur ne gère que sa fiche et ne voie pas la partie MJ.

Il veut aussi quitter Supabase pour Neon, la base de sa stack de référence.

L'app est déjà utilisée en partie. **Aucune donnée ne doit se perdre** : fiches,
objets, notes, réglages de campagne et portraits.

## État mesuré le 2026-12-13 (base de production, lecture seule)

| Donnée | Nombre |
|---|---|
| Personnages | 4 (Coltar, Elayne, Kezac, Lotus) |
| Objets | 45 |
| Notes MJ | 3 |
| Réglages de campagne | 1, avec un portrait MJ |
| Portraits stockés chez Supabase | 5 (4 personnages, 1 MJ) |

Supabase sert à deux choses : la base Postgres (via Prisma) et le stockage des
portraits (`src/app/actions/upload.ts`, bucket `portraits`, URL publique stockée
dans `Character.imageUrl` et `Campaign.mjImageUrl`).

## Objectifs

1. Base et portraits sur Neon et Cloudflare R2, sans perte ni modification des données.
2. Un compte par personne, connexion par code reçu par e-mail.
3. Deux rôles, joueur et MJ, vérifiés côté serveur dans chaque action.

## Hors périmètre

- Plusieurs campagnes. La campagne reste unique.
- Plusieurs fiches par joueur.
- Inscription libre. Seule une adresse invitée par le MJ reçoit un code.
- Environnement `staging`. On garde `dev` et `main`.

## Ce qui serait un échec, même si tout marche

- Une fiche, un objet, une note ou un portrait perdu ou modifié en chemin.
- Un joueur bloqué à la porte le soir d'une partie.
- Une règle de rôle seulement cachée dans l'interface : un joueur qui appelle
  l'action à la main peut toujours supprimer la fiche d'un autre.

## Approches considérées (comptes)

1. **Reprendre le système de viloris-studio** : Better Auth dans notre base,
   greffon `emailOTP`, code à 6 chiffres valable 10 minutes, inscription
   fermée, e-mails par le SMTP Google. **Choisie par Adrien**, sur ma
   recommandation : le système a fait ses preuves chez lui (limite de
   tentatives, codes chiffrés), on recopie au lieu d'inventer.
2. Neon Auth (service hébergé, Better Auth dessous). Moins de code, mais moins
   de contrôle sur les e-mails et les règles, et pas encore éprouvé chez Adrien.
3. Mot de passe temporaire envoyé par e-mail, changé à la première connexion.
   Deux écrans de plus et un mot de passe à retenir : moins pratique à table.

## Conception

Le travail se fait en deux lots, livrés et vérifiés l'un après l'autre.

### Lot 1 : passage sur Neon, sans aucun changement visible

Le code ne change presque pas : Prisma reste l'ORM, le schéma reste le même.

1. **Base locale dans Docker** (`docker-compose.yml`) pour développer et
   tester les deux lots sans toucher aux vraies fiches. `npm run db:copie-locale`
   la remplit avec une copie des vraies données (lecture seule côté production),
   pour tester sur de vraies fiches sans risque.
2. **Base Neon créée vide**, le schéma posé par `prisma migrate deploy` (les
   5 migrations du dépôt, identiques aux 5 appliquées en production, vérifié
   dans `_prisma_migrations` le 2026-12-13).
3. **Script de copie** `scripts/migrate-to-neon.ts`, lancé à la main :
   - lit Supabase, écrit Neon, table par table, en gardant les identifiants
     (`id`) et les dates (`createdAt`, `updatedAt`) d'origine ;
   - copie chaque portrait de Supabase Storage vers Cloudflare R2, puis réécrit
     `imageUrl` et `mjImageUrl` avec la nouvelle adresse ;
   - refuse de tourner si la base Neon contient déjà des données (pas de double copie) ;
   - **ne modifie jamais Supabase** : lecture seule côté source.
4. **Contrôle** par le même script, après copie : nombre de lignes par table
   identique, et chaque champ de chaque ligne identique, sauf les deux URL de
   portrait. Chaque nouveau portrait répond en HTTP 200. Le script échoue
   bruyamment au moindre écart.
5. **Bascule** en dehors d'une partie : relancer copie et contrôle juste avant,
   changer `DATABASE_URL` et `DIRECT_URL` sur Vercel, redéployer, vérifier les
   fiches en production.
6. **Retour arrière** : remettre les anciennes variables Supabase sur Vercel et
   redéployer. Supabase reste intact et n'est pas supprimé avant au moins un
   mois d'usage sans souci sur Neon, et seulement avec l'accord d'Adrien.
7. `upload.ts` passe à Cloudflare R2. `@supabase/supabase-js` et les variables
   Supabase sont retirés une fois la bascule validée.

Risque connu : une saisie faite sur l'ancien site entre la copie et la bascule
serait perdue. D'où une bascule hors partie et la copie relancée juste avant.

### Lot 2 : comptes et rôles

**Modèle de données** (migration additive, aucune colonne existante modifiée) :

- Tables Better Auth : `user`, `session`, `account`, `verification`,
  `rateLimit`, sur le modèle de viloris-studio.
- `user.role` : `"mj"` ou `"joueur"`, par défaut `"joueur"`.
- `Character.userId` : facultatif et unique. Il relie une fiche à un compte.
  Les 4 fiches existantes ont `userId` vide après la migration : elles restent
  intactes, simplement sans propriétaire.

**Connexion**

- L'écran d'accueil remplace le champ mot de passe par : e-mail, puis code à
  6 chiffres. La vidéo d'ouverture se joue ensuite, comme aujourd'hui.
- Code à 6 chiffres, valable 10 minutes, 3 essais, stocké chiffré.
  Session de 30 jours, prolongée à chaque visite (`updateAge` d'un jour) : un
  joueur qui vient à chaque partie ne retape jamais de code.
- Limite de requêtes **seulement sur l'envoi et la vérification du code**
  (règles par route de Better Auth), pas sur toutes les routes `/api/auth` :
  une table entière partage le même Wi-Fi, donc la même adresse IP.
- Champ du code : clavier numérique (`inputMode="numeric"`) et remplissage
  automatique par le téléphone (`autoComplete="one-time-code"`).
- Une adresse non invitée ne reçoit rien, et l'écran répond la même chose
  qu'à une adresse connue (on ne révèle pas qui est inscrit).
- E-mails par le SMTP Google de contact@viloris.io (choix d'Adrien), nom
  d'expéditeur « Carnet Cairn ». **Le code figure dans l'objet** de l'e-mail :
  on le lit dans la notification sans ouvrir le message. En local sans SMTP,
  l'e-mail s'affiche dans le terminal.
- **Pas de code de secours** (choix d'Adrien). Si l'e-mail n'arrive pas un soir
  de partie, le MJ modifie la fiche à la place du joueur.
- Le mot de passe commun (`APP_PASSWORD`), `AUTH_SECRET` et `jose` disparaissent
  à la fin du lot.

**Rôles : qui peut quoi**

| Action | Joueur | MJ |
|---|---|---|
| Voir la page La table et toutes les fiches | oui, en lecture seule sauf la sienne | oui |
| Voir les Notes et l'Histoire (Passé, Traits, Liens, Présages) d'une fiche | la sienne seulement (décidé le 2026-12-13) | toutes |
| Modifier une fiche, ses objets, son portrait | la sienne seulement | toutes |
| Créer une fiche | si il n'en a pas encore | oui, sans propriétaire ou pour un joueur |
| Supprimer une fiche | non | oui |
| Page `/mj`, notes MJ, réglages de campagne | non, page introuvable | oui |
| Inviter un joueur, rattacher une fiche | non | oui |

Chaque action serveur commence par vérifier la session et le droit. Une fonction
commune (par exemple `requireMj()`, `requireCharacterAccess(characterId)`) évite
de recopier la règle 15 fois. La protection d'accès aux routes (middleware)
redirige vers l'accueil sans session, et un joueur qui ouvre `/mj` reçoit une
page 404.

**Écran MJ : les joueurs**

Une section « Joueurs » sur la page `/mj` :

- **inviter et rattacher en un seul geste** : le MJ saisit l'e-mail et choisit
  la fiche (ou « aucune, il la créera »). Un joueur n'arrive jamais sans sa fiche ;
- l'invitation envoie un e-mail « Tu es invité au Carnet Cairn » avec un lien
  qui ouvre l'écran de connexion, e-mail déjà rempli. Chacun se connecte chez
  lui, avant la partie. Sur iPhone, l'app ajoutée à l'écran d'accueil ne
  partage pas la connexion de Safari : l'e-mail dit donc « Si Cairn est sur ton écran d'accueil, ouvre-le et entre ton adresse. Sinon, touche ce lien. » ;
- rattacher une fiche à un autre joueur, ou la détacher ;
- retirer l'accès d'un joueur (sa fiche reste, sans propriétaire).

**Affichage selon le rôle**

- Page La table : la fiche du joueur connecté apparaît en premier, avec la
  mention « Ta fiche ». La carte d'accès MJ est masquée pour un joueur.
- Fiche d'un autre : aucun champ modifiable ni bouton d'action, et une ligne en
  haut « Fiche de <nom> · lecture seule ».

**Premier compte MJ** : créé par un script (`npm run mj -- <email>`), une seule
fois, avec l'adresse d'Adrien. Pas d'écran pour donner le rôle MJ.

**Transition sans casse le jour J**

1. Le lot 2 est déployé alors que le MJ a déjà son compte (script lancé sur Neon avant).
2. Adrien se connecte, invite les 4 joueurs en rattachant leurs fiches, **quelques
   jours avant une partie**. Chaque joueur se connecte chez lui depuis l'e-mail.
3. Les anciens cookies de mot de passe commun ne sont plus reconnus : chaque
   joueur revient à l'accueil et se connecte avec son e-mail.
4. **Retour arrière** : la migration n'ajoute que des tables et une colonne
   facultative, l'ancienne version marche donc avec la nouvelle base. En cas de
   panne un soir de partie, revenir au déploiement précédent dans Vercel
   (Instant Rollback) : le mot de passe commun remarche aussitôt, on corrige à froid.

## Décisions prises en conversation

- Un joueur gère seulement sa fiche ; il voit les autres en lecture seule.
- Il n'accède pas à la partie MJ.
- Seul le MJ supprime une fiche.
- Comptes par e-mail sur le modèle de viloris-studio (choix d'Adrien).
- Les données déjà saisies ne doivent pas se perdre (exigence d'Adrien).
- Pas de code de secours créé par le MJ (choix d'Adrien).
- Comptes par e-mail confirmés le 2026-12-13, de préférence à un mot de passe
  commun suivi du choix de son personnage (avec un mot de passe MJ à part) :
  plus simple, mais un joueur pouvait choisir le personnage d'un autre.
- Expéditeur : contact@viloris.io, nom « Carnet Cairn » (choix d'Adrien).
- Seconde repasse (validée par Adrien) : phrase sur l'écran d'accueil iPhone
  dans l'invitation, retour arrière du lot 2, copie locale des vraies données.
- Les cinq améliorations de la repasse utilisateur (validées par Adrien) :
  e-mail d'invitation, code dans l'objet et clavier numérique, invitation et
  rattachement en un geste, lecture seule visible, « Ta fiche » en premier.

## Mes choix, à vérifier par Adrien

- Neon d'abord, comptes ensuite, en deux lots séparés.
- Portraits sur Cloudflare R2, comme viloris-studio (choix d'Adrien le 2026-12-13,
  de préférence à Vercel Blob : même outil et même module de stockage que
  viloris-studio, bucket séparé `jdr-book-portraits`).
- Base locale Docker ajoutée au lot 1.
- Invitations depuis la page `/mj` plutôt que par un script (le MJ invite depuis son téléphone).
- Supabase gardé intact un mois après la bascule.
- Où tester : base Docker en local ; les déploiements de la branche `dev`
  utilisent une branche Neon `dev` séparée. Les vraies fiches ne servent
  jamais aux essais.
- Variables par environnement : `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`,
  origines Vercel autorisées comme dans viloris-studio, `SMTP_USER`, `SMTP_PASS`,
  `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_PUBLIC_URL`.

## Laissé au développeur

- Nom exact des fonctions de contrôle des droits et des fichiers.
- Mise en forme de l'e-mail de code (sobre, aux couleurs du parchemin).
- Détail du script de copie, tant qu'il respecte la lecture seule côté source et le contrôle champ par champ.
