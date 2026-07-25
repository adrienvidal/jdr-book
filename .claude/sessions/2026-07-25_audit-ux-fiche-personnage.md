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

### Suite de session (après la première passe piste A)
Tout est **poussé sur `origin/main`** (`87f2b69..0cb2528`, 7 commits dont un d'Adrien).

- `a793c0c` **Refonte de la fiche** selon la fiche papier (le gros de la passe décrite plus haut).
- `018ebbc` **Journal** du jour + deux éditions d'Adrien sur les journaux des 20 et 21/07.
- `9d519a3` **Le dé d'attaque remplace le champ de dégâts libre.** Une arme se note par le dé qu'on lance : hache = D8. Select `—/D4/D6/D8`, puis **D10 ajouté** à la demande (armes lourdes à deux mains du SRD ; le d12 reste dehors, réservé aux attaques améliorées). Une valeur hors liste déjà en base reste offerte, sinon le select l'écraserait au premier enregistrement. Deux effets de bord traités : en-tête de colonnes `Objet / Dé / Emp.` (le placeholder « dég. » disparaissait avec le champ libre) avec un décalage compensatoire de 24 px sur la colonne Fatigue, et **suppression des flèches natives des selects** — elles mangeaient 120 px et le nom d'objet tombait à 40 px, affichant « Hach ». Le nom repasse à 92 px.
- `6127cad` **Modale d'ajustement pour FOR / DEX / VOL / PV.** Les boîtes n'affichent plus que valeur et max ; toucher ouvre une modale avec des ± à 56 px. La cible d'ouverture passe de 36×32 à 81×66. La rangée ± dédiée aux PV disparaît.
- `b4f676b` **Deux colonnes sur desktop** (piste A1 maquettée) à partir de 1024 px : à gauche ce qu'on manipule en jouant, à droite Magie / Notes / Histoire.
- `eaf4e90` (Adrien) **Le rapport d'audit `.impeccable/` est versionné** — la question ouverte du matin est réglée.
- `0cb2528` **Note libre à la place du dé sur les petits objets**, adossée au champ `description` du modèle jusque-là inutilisé par l'interface. Le sélecteur d'encombrement reste : c'est ce qui fait monter un petit objet dans l'inventaire.

### Mesures desktop (1440×900, avant → après)
| | Avant | Après |
|---|---|---|
| Défilement | 2,26 écrans | **1,82** |
| Largeur de la fiche | 896 px | **1152 px** |
| Colonne « Objet » | 589 px | **368 px** |
| Colonnes | — | 626 / 454 px |

Mobile revérifié à 390 px après chaque passe : même ordre de blocs, dérive des pastilles de fatigue toujours **0 px**, aucun débordement. Bascule à 1023 px vérifiée.

### Dernière passe — le 320 px
`e6315fa` **La ligne d'inventaire s'édite dans une modale.** À 320 px, le champ du nom mesurait **22 px, deux caractères** : la ligne fait 174 px dont 136 pris par le numéro, les deux sélecteurs et la croix. Ce n'était pas un réglage à ajuster, il ne restait physiquement rien.

La ligne redevient lisible plutôt qu'éditable — `1 · Cotte de mailles · D8` — et la toucher ouvre une modale (nom, dé en rangée de boutons 49×44, encombrement, retrait). Même motif que les quatre stats. Appliqué **à toutes les largeurs** : viser un champ de 92 px n'était pas confortable à 390 non plus.

La modale seule ne suffisait pas (74 px, « Cotte de mailles » tronquait encore). Deux redondances retirées sous 640 px l'ont complétée : la colonne « Emp. », qu'un objet encombrant montre déjà en occupant deux lignes dont une « ↳ », et le libellé vertical « FATIGUE », chaque pastille gardant son nom accessible. Les sélecteurs du formulaire d'ajout s'empilent aussi — à 320, deux sur un rang tronquaient encore « Normal — 1 ligne ».

| Nom de l'objet | Avant | Après |
|---|---|---|
| 320 px | **22 px** | **126 px** |
| 390 px | 92 px | **196 px** |
| 1440 px | 368 px | **420 px** |

Sans troncature aux trois largeurs. `ItemLine` devient `PettyLine`, sa branche « dé » étant morte.

### Dernière passe (bis) — Armure et Sous
`edf9dea` **Les deux cercles s'ajustent dans une modale.** Ils restent à leur place sur la fiche mais ne portent plus de champ de saisie. `StatDialog` a été généralisé plutôt que dupliqué, parce que ces deux valeurs ne se comportent pas comme les stats :

- **l'Armure a un plafond de règle**, pas un maximum que le joueur choisit — le champ « Maximum » disparaît, le `+` se bloque à 3 (vérifié : cinq touchers, la valeur s'arrête), et la modale rappelle la règle ;
- **les Sous n'ont pas de plafond** et se gagnent par poignées — on trouve 137 sous d'un coup, on ne les compte pas au bouton. D'où une **saisie directe** à côté des ±, testée à 137, et le rappel qu'une bourse de moins de 100 pièces est un petit objet sans ligne.

Les deux passent par le même regroupement d'écriture par rafale que les stats.

### Dernière passe (ter) — le maximum des stats disparaît
`ccb740e` **FOR, DEX, VOL et PV n'affichent plus que leur valeur.** Demande d'Adrien sur capture : « supprime la notion de maximum » pour les quatre boîtes. Le `/13` s'en va, le champ « Maximum » sort de la modale, et le `+` n'est plus plafonné — seul le plancher à zéro tient. La page MJ suit : colonne et carte PV passent à la valeur seule, comme les trois autres stats.

Deux effets de bord traités : `onMax` de `StatDialog` devenait mort (retiré ; `max` reste, il sert encore de plafond de règle à l'Armure), et les quatre `*Max` sortent de l'état local et de la ligne de base d'enregistrement.

**Périmètre arbitré avant d'agir** : interface seulement. Les colonnes `forceMax/dexMax/volMax/pvMax` restent en base, figées et plus lues — pas de migration, réversible. La suppression complète (migration Prisma + nettoyage des actions et des tests) a été proposée et écartée.

Vérifié dans le navigateur : PV forcé de 7 à **12** par cinq touchers — l'ancien plafond de 10 ne s'applique plus —, redescendu à 7, valeur persistée après rechargement. Modale sans champ « Maximum ». Page MJ contrôlée à 390 et 1440. `tsc` propre, 21/21 tests, `next build` OK.

## Reste à faire
- **Quatre colonnes dormantes en base** : `forceMax`, `dexMax`, `volMax`, `pvMax` ne sont plus lues par aucune vue depuis `ccb740e`. À supprimer par migration si la décision se confirme à l'usage, ou à remettre au travail si un maximum revient (soin plafonné, création de personnage).
- **Lâcher un objet quand la fatigue arrive sans place libre.** Le SRD veut que le PJ lâche un objet ; aujourd'hui le bouton se bloque. Parcours à concevoir (quel objet, qui choisit).
- **Réordonner les objets** dans les dix lignes : l'ordre est celui de création (`id` cuid), non modifiable. Demanderait une colonne `position`.
- **Le champ `sorts`** subsiste en texte libre dans le bloc Magie, à côté de la liste des grimoires. À trancher : le garder ou tout faire passer par les grimoires.
- **Deux motifs d'édition coexistent dans la carte Inventaire** : modale pour les dix lignes numérotées, édition en ligne pour les petits objets. Assumé — les contraintes de place sont réellement différentes — mais à revoir si l'incohérence gêne à l'usage.
- **Vide en bas de colonne droite sur desktop.** Le risque annoncé de la piste A1 : sur une fiche peu remplie, la colonne droite s'arrête bien avant la gauche. A3 (colonne collante) était la parade, écartée pour l'instant.
- **La branche `dev`** existe encore et pointe au même endroit que `main` — à supprimer si elle n'a plus d'usage.
- **Archivage** : quatre sessions à la racine alors que la règle en garde trois. `2026-07-19_mvp-cairn-socle-fiches.md` est la candidate. **Non fait, en attente du feu vert d'Adrien** ; ses « Reste à faire » ouverts devront d'abord être reportés dans `.claude/sessions/reste-a-faire.md`, qui n'existe pas encore.
- Reports des sessions précédentes, toujours ouverts : **`AUTH_SECRET` sur Vercel** (Production) + redéploiement ; **limitation de tentatives sur `loginAppAction`**. Le push de ce soir part en production si Vercel déploie sur `main`.
- Devant : Lot 3 (session live / dés), Lot 4 (prépa MJ), Lot 5 (compendium SRD).

## Blockers
- Aucun. `main` = `origin/main` = `ccb740e`, arbre propre. `tsc` propre, 21/21 tests, `next build` OK.

## Décisions
- **La fiche papier prime sur le SRD** quand les deux divergent (PV vs PC, liste plate vs zones). Le SRD ne sert qu'à ce que la fiche ne peut pas écrire faute de place.
- **La Fatigue n'est pas une jauge à part** : c'est une ligne d'inventaire prise. Un seul compteur pour les deux, comme sur le papier.
- **La Magie est une vue sur l'inventaire**, pas une seconde liste : un sort vit dans un grimoire, un grimoire occupe sa ligne, et le lancer coûte une Fatigue — donc une ligne de plus.
- **Lignes d'inventaire à 44 px, pas 31.** Le papier tient sur 31, mais une ligne éditable au pouce ne le peut pas. C'est le seul écart assumé à la piste A telle que maquettée.
- **Le hero n'est pas touché** (hauteur, cadrage, bandes floutées, commandes vidéo). Seul « Supprimer » en sort, et c'est un retrait, pas une refonte.
- **Bas de fiche trié par fréquence** : Magie et Notes ouverts, Passé/Traits/Liens/Présages repliés. Ces quatre-là s'affichent comme des valeurs courtes, plus comme quatre `textarea` identiques.
- **Zone d'état bornée à `sm:max-w-xl`** : ces contrôles sont dimensionnés pour le pouce, seul l'inventaire profite de la largeur. Levé en deux colonnes, où la colonne fait déjà la bonne mesure.
- **Le desktop passe en deux colonnes à 1024 px**, découpage A1 : à gauche ce qu'on manipule en jouant, à droite ce qu'on lit ou écrit entre deux scènes. En dessous, l'empilement mobile est intact.
- **La fiche s'élargit à 1152 px sur grand écran, et les conteneurs internes du hero suivent.** Sans ça, « Accueil » et le nom restaient calés sur 896 pendant que les colonnes descendaient à 1152. C'est à la lisière du « hero intouchable » : sa hauteur, son cadrage, ses bandes floutées et ses commandes ne bougent pas, seule sa mesure horizontale suit. Mesuré : nom, « Accueil » et boîte FOR démarrent tous à 168 px. **Réversible** si Adrien préfère le strict statu quo.
- **Un stat s'ajuste dans une modale, pas en ligne.** Coût assumé : un toucher de plus pour les PV, qui changent à chaque échange — un raccourci ± à côté des boîtes reste possible en cinq lignes.
- **Les rangées des petits objets peuvent grandir**, contrairement aux dix lignes numérotées : elles n'ont pas de colonne de fatigue à suivre. C'est ce qui autorise l'empilement nom/note sur téléphone.
- **Tout ce qui est trop étroit pour être édité en place s'ajuste dans une modale.** Convention de la fiche, appliquée dans l'ordre aux quatre stats, aux dix lignes d'inventaire, puis à l'Armure et aux Sous. La surface ne porte plus que de la lecture ; seuls les petits objets et les blocs de texte gardent l'édition directe, faute de contrainte de place.
- **Une modale n'impose pas un contrôle unique.** L'Armure n'a pas de maximum éditable (c'est un plafond de règle), les Sous n'ont pas de plafond mais une saisie directe (on gagne 137 sous d'un coup). Généraliser le composant a coûté moins cher que de le dupliquer trois fois.
- **Les quatre stats n'ont plus de maximum.** Ni affiché, ni éditable, ni contraignant : la valeur monte librement. Le SRD compte pourtant les dégâts contre un maximum, mais la fiche n'a plus à le porter — c'est le MJ qui sait à quoi restaurer. Retrait d'interface, pas de schéma : les colonnes restent, la décision est réversible.
- **Les petits objets gardent l'édition en ligne** : sans numéro ni colonne de fatigue à côté, leurs rangées s'empilent sur téléphone et la place ne manque pas.
- **Les champs de la fiche sont exclus de l'autofill** (`src/lib/no-autofill.ts` + champs renommés `itemName`/`characterName`). Le champ mot de passe de la landing est délibérément laissé ouvert aux gestionnaires.

## Leçons de méthode
- **Une valeur de contraste se mesure, elle ne s'estime pas.** J'ai proposé `#9a8a63` en annonçant 3,1:1 ; mesuré dans la page, il plafonnait à **2,82:1**, toujours sous le seuil. Il a fallu `#8d7d55`. Deux fois dans la même session, un chiffre avancé de tête était faux.
- **La source de vérité du client bat la source de vérité officielle.** Ma recherche SRD était juste et m'a quand même fait diverger : j'ai corrigé « PV » en « PC » et inventé un découpage mains/corps/sac que la fiche d'Adrien ne dessine pas. Demander l'artefact réel plus tôt aurait évité une itération entière.
- **`flex-1` ne rétrécit pas sous son contenu** sans `min-w-0` : la quatrième boîte débordait de 9 px, invisible parce que `body` porte `overflow-x: hidden`. Un débordement masqué reste un débordement — le mesurer, pas le regarder.
- **Une cible tactile, c'est la zone de clic, pas le dessin.** Les pastilles de fatigue faisaient 20 px visuels dans une ligne de 44 : le bouton devait occuper la ligne, la pastille n'étant que son dessin.
- **Un contrôle répété par rafales ne peut pas écrire à chaque clic.** Une modale à ± se manipule par salves — perdre trois PV, c'est trois touchers en une seconde. Une écriture par clic les faisait se marcher dessus : un « −1 » suivi d'un « +1 » laissait la base à 9 pendant que l'écran affichait 10. Affichage instantané, écriture après 400 ms de silence avec la valeur d'arrivée.
- **Un placeholder n'est pas un libellé.** Chaque fois qu'un champ libre est devenu un select ou qu'une colonne s'est ajoutée, le libellé a disparu avec le placeholder. Il a fallu un en-tête de colonnes — deux fois, au même endroit.
- **Les popups des gestionnaires de mots de passe se règlent par le nom du champ**, pas par `autocomplete="off"` que Chrome ignore et que les extensions ne regardent pas. Bitwarden proposait « Contact Info » parce que le champ s'appelait `name`.
- **Quand un champ n'a plus la place, ce n'est plus un problème de réglage.** À 320 px, aucune répartition de largeurs ne sauvait un nom d'objet : 136 des 174 px de la ligne étaient déjà pris. Il fallait sortir les contrôles de la ligne, pas les rétrécir encore. Le signe : trois passes de resserrage successives qui gagnaient 10 px chacune.
- **Ce qui est déjà visible ailleurs peut céder sa place.** L'encombrement se lit dans la structure (deux lignes dont une « ↳ ») et le libellé « Fatigue » vit dans les `aria-label` des pastilles. Retirer ces deux redondances sous 640 px a rendu 52 px au nom — plus que n'importe quel ajustement de largeur.
- **« Supprime cette notion » ne dit pas jusqu'où.** Retirer un affichage et supprimer quatre colonnes ne coûtent pas la même chose et ne se rattrapent pas pareil. Une question à deux options avant de toucher au code a évité une migration que personne n'avait demandée.
- **Chercher l'artefact réel du client avant de chercher la doc officielle.** Deuxième formulation de la même leçon : la fiche `docs/cairn_fdp_fr.png` a tranché deux points où le SRD m'avait fait diverger.
