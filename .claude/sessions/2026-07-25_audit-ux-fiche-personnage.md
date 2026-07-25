# 2026-07-25 — Audit UX/UI de la page character, puis refonte (piste A)

## Réalisé

### Audit
- Critique Impeccable de `/character/[id]`, inspectée dans le navigateur à 1440×900, 390×844 et 375×667. **19/40** aux heuristiques Nielsen (bande « Poor »), rapport archivé dans `.impeccable/critique/2026-07-25T08-08-54Z__src-components-charactersheet-tsx.md`.
- Le détecteur déterministe ne trouve **rien** : ce n'est pas de la slop IA. Le vrai défaut était l'ergonomie de jeu, pas l'esthétique.
- Adrien a cadré : **UX et UI uniquement**, périmètre complet, **hero intouché**.

### Vérification des règles (deux allers-retours qui ont changé le design)
1. **SRD Cairn** consulté en ligne → a corrigé trois de mes propositions (échelle des PV, structure des emplacements, seuil de surcharge).
2. **`docs/cairn_fdp_fr.png` — la fiche VF fait foi** et a corrigé le SRD sur deux points :
   - on dit **PV**, pas « protection des coups » ;
   - l'inventaire est une **liste plate numérotée 1 à 10**, pas un découpage mains/corps/sac ;
   - la **colonne Fatigue** collée aux dix lignes existait déjà sur le papier : elle résout le problème des « deux compteurs /10 » sans rien inventer.

### Maquettes
Trois pistes interactives à 390 px publiées en artifact (URL stable, republiée 4 fois) : https://claude.ai/code/artifact/cf82285f-e00a-449c-9fe8-57d38d290be6
**Adrien a choisi la piste A** — au plus près du papier.

### Implémentation (piste A)
- **`src/lib/inventory.ts`** réécrit autour de `inventoryLines()` : dix lignes, objets depuis le haut (un encombrant sur deux lignes), fatigue depuis le bas, jamais d'écrasement. Nouvelles fonctions `isFull`, `freeSlots`, `maxFatigue`, `effectivePv`. **`isOverloaded` supprimé** — il testait `> MAX_SLOTS` alors que le SRD sanctionne **à 10 pile** : l'état qui compte s'affichait comme normal. 12 tests, écrits avant le code.
- **`InventoryEditor.tsx`** réécrit : dix lignes numérotées + colonne de dix pastilles de Fatigue alignées ligne à ligne (dérive mesurée : **0 px**). Formulaire d'ajout désactivé et expliqué quand il n'y a plus de place.
- **`CharacterSheet.tsx`** réécrit : quatre boîtes FOR/DEX/VOL/PV (PV cerclé de rouille), ± sur les PV en cible 44, Épuisé·e en case à cocher, Armure (bornée à 3) et Sous en cercles, bandeau d'alerte 10/10, bloc **Magie** adossé aux grimoires de l'inventaire, **Notes** ouvert, accordéon **Histoire du personnage** (Passé/Traits/Liens/Présages) fermé par défaut.
- **« Supprimer » descendu en bas de fiche.** Dans le hero il chevauchait le portrait de 41 px et son libellé mesurait **2,23:1** (min 1,16:1) — le variant `destructive` de shadcn est `bg-destructive/10`, taillé pour une carte claire, pas pour une photo.
- **`NumField`** : vider un champ et en sortir ne vaut plus `0`. `Number("")` rendait 0 et écrasait silencieusement un stat.
- **`<h1 class="sr-only">`** ajouté : la page n'avait aucun titre, le nom étant un `<input>`.
- **Jetons** : `--border`/`--input` de `#b9ac8a` à `#8d7d55`, `::placeholder` à pleine opacité, flèches des `input[type=number]` retirées.
- **`getCharacter`** trie les objets par `id` — l'ordre détermine la ligne, il ne peut pas être laissé au moteur.
- **Popups des gestionnaires de mots de passe supprimés.** Bitwarden proposait « Contact Info » au-dessus du formulaire d'ajout d'objet : ses heuristiques repèrent le `name` du champ, et celui-ci s'appelait littéralement `name`. Champs renommés (`itemName`, `characterName`, action serveur mise à jour) + nouveau `src/lib/no-autofill.ts` posé sur les 14 champs de la fiche. `autocomplete="off"` seul ne suffisait pas : Chrome l'ignore souvent, et les extensions ne le regardent pas — chaque gestionnaire a son propre opt-out (Bitwarden, LastPass, 1Password, Proton Pass, Dashlane). **Le champ mot de passe de la landing est délibérément laissé tel quel** : là, l'autofill est utile.

### Vérifications (toutes mesurées dans la page, pas estimées)
| Contrôle | Avant | Après |
|---|---|---|
| Bordure de contrôle vs carte | 1,87:1 | **3,36:1** (3,09:1 sur le fond de page) |
| Placeholder | ~2,8:1 | **4,87:1** |
| Zone de clic d'une pastille de fatigue | — | **44×44** |
| Dérive pastille ↔ ligne | — | **0 px** sur les dix |
| Débordement horizontal | 9 px | **0** |
| Hiérarchie de titres | pas de h1 | h1 → h2 → h3 → h2 |

Parcours 10/10 exécuté en vrai : PV forcés à 0, alerte affichée, ± PV et « Ajouter » désactivés. `tsc --noEmit` propre, **21/21 tests**, `next build` OK.

## Reste à faire
- **Décider du sort de `.impeccable/`** (rapport d'audit, non suivi par git) : à committer, à ignorer, ou à supprimer.
- **Lâcher un objet quand la fatigue arrive sans place libre.** Le SRD veut que le PJ lâche un objet ; aujourd'hui le bouton se bloque. Parcours à concevoir (quel objet, qui choisit).
- **Réordonner les objets** dans les dix lignes : l'ordre est celui de création (`id` cuid), non modifiable. Demanderait une colonne `position`.
- **Le champ `sorts`** subsiste en texte libre dans le bloc Magie, à côté de la liste des grimoires. À trancher : le garder ou tout faire passer par les grimoires.
- Reports des sessions précédentes, toujours ouverts : **`AUTH_SECRET` sur Vercel** (Production) + redéploiement ; **limitation de tentatives sur `loginAppAction`**.
- Devant : Lot 3 (session live / dés), Lot 4 (prépa MJ), Lot 5 (compendium SRD).

## Blockers
- Aucun. **Rien n'est committé** — les six fichiers modifiés sont dans l'arbre de travail.

## Décisions
- **La fiche papier prime sur le SRD** quand les deux divergent (PV vs PC, liste plate vs zones). Le SRD ne sert qu'à ce que la fiche ne peut pas écrire faute de place.
- **La Fatigue n'est pas une jauge à part** : c'est une ligne d'inventaire prise. Un seul compteur pour les deux, comme sur le papier.
- **La Magie est une vue sur l'inventaire**, pas une seconde liste : un sort vit dans un grimoire, un grimoire occupe sa ligne, et le lancer coûte une Fatigue — donc une ligne de plus.
- **Lignes d'inventaire à 44 px, pas 31.** Le papier tient sur 31, mais une ligne éditable au pouce ne le peut pas. C'est le seul écart assumé à la piste A telle que maquettée.
- **Le hero n'est pas touché** (hauteur, cadrage, bandes floutées, commandes vidéo). Seul « Supprimer » en sort, et c'est un retrait, pas une refonte.
- **Bas de fiche trié par fréquence** : Magie et Notes ouverts, Passé/Traits/Liens/Présages repliés. Ces quatre-là s'affichent comme des valeurs courtes, plus comme quatre `textarea` identiques.
- **Zone d'état bornée à `sm:max-w-xl`** : ces contrôles sont dimensionnés pour le pouce, seul l'inventaire profite de la largeur.

## Leçons de méthode
- **Une valeur de contraste se mesure, elle ne s'estime pas.** J'ai proposé `#9a8a63` en annonçant 3,1:1 ; mesuré dans la page, il plafonnait à **2,82:1**, toujours sous le seuil. Il a fallu `#8d7d55`. Deux fois dans la même session, un chiffre avancé de tête était faux.
- **La source de vérité du client bat la source de vérité officielle.** Ma recherche SRD était juste et m'a quand même fait diverger : j'ai corrigé « PV » en « PC » et inventé un découpage mains/corps/sac que la fiche d'Adrien ne dessine pas. Demander l'artefact réel plus tôt aurait évité une itération entière.
- **`flex-1` ne rétrécit pas sous son contenu** sans `min-w-0` : la quatrième boîte débordait de 9 px, invisible parce que `body` porte `overflow-x: hidden`. Un débordement masqué reste un débordement — le mesurer, pas le regarder.
- **Une cible tactile, c'est la zone de clic, pas le dessin.** Les pastilles de fatigue faisaient 20 px visuels dans une ligne de 44 : le bouton devait occuper la ligne, la pastille n'étant que son dessin.
