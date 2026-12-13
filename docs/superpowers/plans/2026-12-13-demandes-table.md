# Plan : nouvelles demandes de la table (2026-12-13)

Cadrage et décisions : session `.claude/sessions/2026-12-13_neon-comptes-roles.md`, section « cadrage des nouvelles demandes ».
Maquettes (elles font foi) : https://claude.ai/artifact/Uabn3nVHbZ3bMepnZ8kskP
Code du dé en 3D validé : `docs/maquettes/de-3d.dc.html` (géométrie des 6 dés vérifiée par simulation).

## No-gos (ce qu'on ne construit pas)

- Le point 3 (potions et rations) : demande trop vague, rien ne bouge.
- Aucun temps réel, aucun jet de joueur dans l'app, aucun jet enregistré en base.
- Pas de contenu SRD pré-rempli dans le livre.
- Un seul combat à la fois, gardé sur l'ordinateur du MJ, pas partagé entre appareils.
- Les colonnes `forceMax`, `dexMax`, `volMax` restent dormantes.

## Fondrières (et la limite posée d'avance)

- **Le dé en 3D** : reprendre le code de la maquette tel quel (SVG calculé), aucune bibliothèque 3D.
- **Le formulaire du livre** : un seul formulaire pour les 4 catégories. Seul le nom est obligatoire ; les stats de créature sont facultatives.
- **Le combat** : l'état vit dans `localStorage`. Les PV des PJ se relisent par rafraîchissement périodique, sans canal temps réel.
- **Les droits** : le livre et le combat sont au MJ seul (404 pour un joueur, comme `/mj`). Le don passe par une action serveur qui vérifie le rôle.

## Lot A : la fiche et la page MJ (points 1, 2, 8) · appétit : un lot

Migration unique (additive, sauf l'effacement des PV max décidé par Adrien) :
- `Item.etat String @default("")` : `""` (intacte), `"endommagee"`, `"cassee"`.
- `Character.pvMax Int?` sans défaut ; `UPDATE "Character" SET "pvMax" = NULL` (les valeurs de juillet sont fausses).

Tâches :
1. `weaponSummary()` (déjà écrite, 2 tests) : ajouter l'état ; une arme cassée et une intacte du même nom ne fusionnent pas.
2. Actions : `etat` dans `ITEM_FIELDS`, valeur refusée hors des 3 permises (test). `pvMax` accepté par `updateCharacter`, entier ≥ 1 ou `null`.
3. Fenêtre de l'objet (`InventoryEditor`) : rangée de boutons Type (Arme · Armure · Équipement · Grimoire · Ration), puis rangée État (arme et armure seulement), puis les champs du type : dé + bonus pour une arme, repas pour une ration. Passer en ration met 3 repas si `uses` est vide.
4. Ligne d'inventaire : icône d'état seule (fissure ocre, lame brisée rouille), dé barré si cassée.
5. PV (`CharacterSheet`) : la boîte affiche `4/?` ou `4/7`. La fenêtre des PV gagne un réglage « Maximum » (−/+) et, tant qu'il est vide, le bouton « Mes PV sont au max : N ». Le + des PV n'est pas plafonné.
6. Page MJ : PV `x/max` ou `x/?` ; une ligne d'armes sous chaque PJ (tableau et cartes téléphone), nom + attaque, `×2`, pastille icône + mot pour l'état, dé barré si cassée ; une arme sans dé montre son nom seul.

Vérification : tests, `tsc`, build, puis navigateur à 390 px (fiche) et 1280 px (page MJ) sur `next start -p 3100`.

## Lot B : les dés du MJ (point 4) · appétit : un lot court

1. `src/lib/dice3d.ts` : géométrie des 6 dés et calcul d'une image (repris de la maquette, sans état). Tests : chaque dé a le bon nombre de faces ; la face du résultat est visible à l'arrivée ; la face du total est visible après la bascule.
2. `DiceRoller` (client) : bouton rond en bas à droite, panneau (6 dés, bonus −5…+5, Lancer, résultat, 5 derniers jets en mémoire de page). Bonus remis à 0 au changement de dé. Animation D : roulé 0,9 s, pastille du bonus, bascule sur le total en doré. Clic sur le dé = fin immédiate. Mouvements réduits respectés.
3. Le monter sur `/mj` (puis `/mj/livre` et `/mj/combat` dans les lots suivants). Liens « Livre du MJ » et « Combat » dans le bandeau.

## Lot C : le livre du MJ et le bestiaire (points 5 et 7) · appétit : un lot

1. Modèle `BookEntry` : `category` (`potion` | `sort` | `objet` | `creature`), `name`, `description`, et pour une créature `pv`, `armure`, `force`, `dex`, `vol` (entiers facultatifs), `attaques`, `critique`. Migration additive.
2. Actions MJ seul : créer, modifier, supprimer, donner. Règles du don (tests d'abord) :
   - potion : si le PJ a une potion du même nom, sa quantité +1 ; sinon une potion à 1, avec la description ;
   - sort : un grimoire d'une ligne ; objet : un équipement d'une ligne ;
   - refus si le PJ n'a plus de ligne libre, avec le message « <PJ> n'a plus de ligne libre ».
3. Page `/mj/livre` : 4 onglets avec compteur, recherche, liste à gauche, fiche à droite ; « Nouvelle entrée » et « Modifier » dans le panneau de droite ; « Donner à… » ; « Ajouter au combat » pour une créature. Bouton dé.

## Lot D : l'ordre de tour (point 6) · appétit : un lot

1. Réducteur pur (tests d'abord) : ajouter les PJ, ajouter N créatures numérotées, monter/descendre, PV ±, tour suivant qui saute les créatures à 0 PV et compte les rounds, fin du combat et annulation.
2. Page `/mj/combat` : liste, tour surligné, round, PV des créatures, ajout depuis le bestiaire, « Fin du combat » annulable quelques secondes. État dans `localStorage`. PV des PJ relus toutes les 5 s. Clic sur une attaque ouvre le dé déjà choisi. Bouton dé.

## Ordre et mise en ligne

A, puis B, puis C, puis D. Chaque lot : code sur `dev`, `/simplify`, tests + `tsc` + build + navigateur, commit, puis mise en ligne avec l'accord d'Adrien. La migration du lot A efface les PV max en production : à annoncer à la table.
