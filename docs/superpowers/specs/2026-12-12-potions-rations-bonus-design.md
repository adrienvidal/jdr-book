# Potions, rations et bonus d'arme — design

Date : 2026-12-12. Maquettes validées par Adrien :
https://claude.ai/artifact/15jSdweea5yEpdVaaBGxXb (mobile 390 px et ordinateur 1280 px).

## Pourquoi

1. Le MJ veut voir d'un coup d'œil ce qui reste à chaque personnage en potions et en rations.
2. Le bonus d'une arme (« Hache (+2) ») est aujourd'hui écrit dans son nom. Il doit avoir son propre champ.

## Ce qui est construit

### Rations : dans les dix lignes, avec un compteur de repas
- Nouveau type d'objet `ration`, ajouté au sélecteur « Type » du formulaire d'ajout.
- Une ration créée commence à **3 repas** (champ `uses`, déjà en base et jusqu'ici inutilisé).
- Elle prend 1 ligne par défaut, comme tout objet normal. Elle pèse sur les 10 emplacements.
- Pour une ration, la modale de la ligne remplace la rangée des dés par un compteur **Repas restants** (−/+, de 0 à 3).
- La ligne affiche `3 · Rations · 2 repas`. À 0 repas, la ligne reste, en grisé ; la modale rappelle qu'elle pèse encore.

### Potions : un encart à part
- Nouveau type d'objet `potion`, toujours à 0 emplacement. Quantité dans `uses`.
- Un encart **Potions** suit la carte Inventaire, dans la colonne de gauche. Il affiche le total, puis une rangée par potion : nom, −/+ (44 px), retrait.
- À 0, la rangée reste en grisé. Une croix la retire.
- Les potions sortent de la liste des petits objets.
- Ajout par un champ « Nouvelle potion » + bouton dans l'encart ; quantité de départ 1.

### Bonus d'arme
- Nouvelle colonne `Item.bonus Int @default(0)` (migration Prisma additive).
- La modale gagne un champ **Bonus** sous les dés : −/+ de −3 à +5. Masqué pour les rations.
- La ligne affiche le dé suivi du bonus : `D8+2`, `D6−1`. À 0, rien. Sans dé mais avec bonus : `+2`.

### Page MJ
- Deux colonnes **Potions** (somme des quantités) et **Rations** (somme des repas) dans le tableau ; un tiret quand il n'y a rien.
- Les cartes mobiles passent de 7 à 9 cases (trois rangées pleines).

## Approches écartées
- **Rations en compteur à part** (comme les Sous) : écarté par Adrien, une ration pèse dans Cairn.
- **Potions dans les dix lignes** : écarté par Adrien, elles ont leur encart.
- **Colonnes `potions`/`rations` sur `Character`** : plus simple à afficher, mais une potion a un nom (soin, feu…). Le modèle `Item` porte déjà nom et `uses` : aucune migration pour les potions.

## Non-buts
- Pas de migration des données existantes : Adrien retire à la main les « (+2) » des noms et recrée ses potions dans l'encart.
- Pas de règle de consommation automatique (manger ne retire pas de Fatigue, etc.).

## Contraintes
- La base Supabase est partagée entre le local et la prod : la migration s'applique à la prod dès qu'elle tourne. Elle est additive (colonne avec défaut), donc sans risque pour le code déjà déployé.
- Les ± se manipulent par rafales : même écriture différée (400 ms) que les stats.
- Vérifications navigateur sur un personnage de test créé puis supprimé, jamais sur les vrais personnages.
