---
target: page character (fiche de personnage)
total_score: 19
p0_count: 2
p1_count: 3
timestamp: 2026-07-25T08-08-54Z
slug: src-components-charactersheet-tsx
---
⚠️ DEGRADED: single-context (sous-agents interdits par instruction de session)

Cible : `src/components/CharacterSheet.tsx` (+ `InventoryEditor.tsx`, `AnimatedPortrait.tsx`) — route `/character/[id]`
Registre : **product** (le design SERT la tâche : on tient cette fiche pendant une partie).
Inspecté en vrai dans le navigateur à 1440×900, 390×844 et 375×667, sur `Elayne Trakand`.

## Design Health Score

| # | Heuristique | Score | Problème principal |
|---|-----------|-------|-----------|
| 1 | Visibilité de l'état système | 3 | Toast unique partagé (`id: "cairn-save"`) : en édition rapide on ne sait pas *quel* champ a été enregistré |
| 2 | Adéquation système / monde réel | 3 | « petty (0) », « slots », « Inventaire (1-10) » : anglais et jargon non expliqués dans une UI française |
| 3 | Contrôle et liberté | 2 | Aucun undo. Vider un stat écrit `0` immédiatement. Un objet vide se supprime sans confirmation |
| 4 | Cohérence et standards | 2 | Fatigue a des steppers ±, PV/attributs non. Les pips de fatigue ont exactement le style d'un `Input` |
| 5 | Prévention des erreurs | 1 | `Number("")` → `0` : vider FOR/PV et sortir du champ écrase le stat. Aucun `min`/`max` |
| 6 | Reconnaissance plutôt que rappel | 2 | Les lignes d'inventaire n'ont que des placeholders comme libellés — ils disparaissent dès qu'on tape |
| 7 | Flexibilité et efficacité | 1 | Aucun raccourci. L'action la plus fréquente en partie (perdre des PV) demande sélection + saisie sur une cible 56×32 |
| 8 | Esthétique et minimalisme | 2 | Hero magnifique mais 81 % de flou sur desktop ; en dessous, 6 textareas vides identiques sans hiérarchie |
| 9 | Récupération d'erreur | 2 | Le toast d'échec ne dit pas quel champ, ne propose pas de réessayer, et l'input garde la valeur non sauvegardée |
| 10 | Aide et documentation | 1 | Une seule ligne d'aide de 12px (« occupe des slots »). Rien sur Épuisé, Présages, petty |
| **Total** | | **19/40** | **Poor (12–19)** |

Le score est sévère parce que les heuristiques Nielsen tapent fort sur efficacité + aide, et que cette fiche est un **outil de table** jugé sur la vitesse en partie. La qualité visuelle brute est nettement au-dessus de ce que 19 laisse croire — c'est la mécanique d'usage qui plombe.

## Anti-Patterns Verdict

**Détecteur déterministe** : `detect.mjs` sur `CharacterSheet.tsx`, `InventoryEditor.tsx`, `AnimatedPortrait.tsx` et `src/app/character` → `[]`, **zéro finding**. Pas de gradient text, pas de bordure-accent latérale, pas de rayon 32px+, pas de glassmorphism décoratif, pas de faux eyebrow numéroté. Propre.

**Évaluation LLM** : **ce n'est pas de la slop IA.** La palette parchemin est composée, pas générée (rouille `#8a3a2b` + mousse `#4c5a3c` sur `#e8e1cd`, grain SVG en fond, aucun token `--cream`/`--sand`). Le hero « façon Steam » avec portrait net sur fond flouté est un choix assumé, et les commentaires du code montrent des arbitrages mesurés (fondus 30–48 dB, luminance de la scène pour l'ombre du bouton cire). Un designer reconnaîtrait une main.

Le vrai risque ici n'est pas la slop, c'est **l'étrangeté sans but** — le test du registre product : Pirata One (gothique) en libellé de donnée (`FOR`, `DEX`, `VOL`, `PV` à 16px), les pips de fatigue qui empruntent le style exact d'un champ de saisie, des `<select>` bruts à 36px à côté d'`Input` à 32px. Chacun pris isolément est mineur ; ensemble ils font hésiter sur ce qui est cliquable.

**Overlays visuels** : non tentés (pas d'injection de script dans cette session). Les constats ci-dessous viennent de mesures directes via `getComputedStyle` / `getBoundingClientRect` dans la page.

## Overall Impression

La fiche est **belle en vitrine et lente en partie**. Ouverte, elle donne exactement ce qu'on veut d'un carnet Cairn : un portrait plein cadre, un nom gothique en surimpression, du parchemin. Mais dès qu'on l'utilise pour ce à quoi elle sert — encaisser des dégâts, prendre de la fatigue, ranger un objet — elle se met en travers : les trois chiffres qui bougent toutes les cinq minutes sont sous la ligne de flottaison sur un iPhone SE, et le seul geste optimisé (les steppers ±) est offert à la fatigue, pas aux PV.

La plus grosse opportunité tient en une phrase : **réordonner la fiche par fréquence d'usage, pas par ordre de fiche papier.**

## What's Working

- **Le hero.** Portrait net non rogné sur son propre fond flouté, nom en surimpression sur dégradé : c'est la meilleure idée de la page, et le portrait animé (une seule ouverture par onglet via `sessionStorage`, muet par défaut, fondu court à l'entrée / long à la sortie) est un travail sérieux. Rien à toucher.
- **La sauvegarde au blur avec dédup.** `useFieldSave` ne persiste que si la valeur a changé et écrase le toast précédent au lieu d'empiler. Pas de bouton « Enregistrer », pas de formulaire à valider — c'est le bon modèle pour une fiche qu'on gribouille en jouant.
- **Le vocabulaire Cairn est juste.** Épuisé·e, Fatigue qui occupe des slots, Présages, Liens, armure/sous. Quelqu'un qui joue à Cairn reconnaît sa fiche immédiatement.

## Priority Issues

### [P0] « Supprimer » : bouton fantôme illisible, posé sur le visage du portrait

Le variant `destructive` de shadcn est `bg-destructive/10 text-destructive` — une pastille teintée **conçue pour un fond de carte clair**. Ici elle est posée sur une photo. Mesuré sur mobile : le libellé rouille `#8a3a2b` composité sur le portrait donne un contraste **médian de 2,23:1, minimum 1,16:1** (seuil WCAG AA : 4,5:1). Et le bouton (x 270→374) chevauche le portrait (x 78→312) sur **41 px** — il tombe littéralement dans les cheveux du personnage.

**Pourquoi ça compte** : l'action la plus destructive de l'app est celle qu'on voit le moins bien, en permanence en haut de l'écran, à portée de pouce sur mobile. Et elle est visuellement au même niveau que « Accueil ».

**Correctif** : sortir « Supprimer » de la barre du hero. Le mettre dans un menu `⋯` en fin de fiche, ou en bas de page en `variant="ghost"` avec le libellé complet. Si le bouton reste dans le hero, il lui faut un fond opaque (pas `/10`) et un libellé `text-parch`, comme « Accueil » qui, lui, est lisible.

**Commande suggérée** : `$impeccable harden src/components/CharacterSheet.tsx`

### [P0] Vider un stat écrit `0` en base, sans undo

`onBlur={(e) => saveField(field, Number(e.target.value))}` — `Number("")` vaut `0` (vérifié dans la page). Sélectionner FOR, effacer, changer de champ : la valeur part à `0` et est persistée. Même chose pour PV, DEX, VOL, Armure, Sous, et tous les `*Max`. Aucun `min`/`max` non plus : `-12` PV ou `999` FOR passent.

**Pourquoi ça compte** : c'est le geste naturel pour *remplacer* un chiffre (tout sélectionner, effacer, retaper). Une interruption au milieu — quelqu'un parle à la table — et le stat est perdu, avec un toast « Enregistré » vert pour confirmer la perte. Rien ne permet de revenir en arrière.

**Correctif** : ignorer la sauvegarde si la valeur parsée est `NaN` et restaurer la valeur précédente dans le champ ; ajouter `min={0}` (et un max raisonnable). Si tu veux aller plus loin : `useFieldSave` connaît déjà l'ancienne valeur (`last.current[field]`) — un toast « Enregistré · Annuler » avec action de retour est à quelques lignes.

**Commande suggérée** : `$impeccable harden src/components/CharacterSheet.tsx`

### [P1] L'ordre de la fiche ignore la fréquence d'usage

Mesuré sur iPhone SE (375×667) : hero 416px, puis Épuisé·e, puis Caractéristiques à 522px. **Le champ PV commence à y=666 — exactement au bord du pli.** Fatigue à 811, Inventaire à 924. Autrement dit : sur un petit téléphone, **aucune des trois choses qui changent en cours de partie n'est visible sans scroller**. Ce qu'on voit, c'est un portrait et FOR/DEX.

Et l'ordre général va du permanent vers le volatil : Épuisé → FOR/DEX/VOL/PV → Fatigue → Inventaire → 6 blocs de texte (Passé, Traits, Sorts, Liens, Présages, Notes) qu'on remplit une fois à la création et qu'on ne rouvre presque jamais.

**Pourquoi ça compte** : c'est la fiche d'un joueur pendant trois heures de jeu. Chaque scroll est un coût payé des dizaines de fois par séance.

**Correctif** : une bande d'état compacte (PV · Fatigue · Épuisé · slots) juste sous le hero, visible sans scroll ; FOR/DEX/VOL/Armure/Sous en second ; les 6 blocs de texte repliés dans un accordéon « Histoire du personnage » par défaut fermé. Réduire aussi le hero sur petit écran (`h-[26rem]` → ~`18rem` sous 700px de haut) libère 100px directement utiles.

**Commande suggérée** : `$impeccable layout src/components/CharacterSheet.tsx`

### [P1] Les PV n'ont pas de steppers, la fatigue oui

Perdre des PV est l'événement le plus fréquent d'une partie. Aujourd'hui il faut viser un `<input type=number>` de **56×32 px**, sélectionner le contenu, retaper. Sur mobile ça ouvre le clavier numérique par-dessus la fiche. La fatigue, beaucoup plus rare, a droit à `−` / `+` **et** à dix pips cliquables.

**Pourquoi ça compte** : incohérence d'affordance pour deux actions du même genre, et la moins fréquente est la mieux servie. Un joueur qui apprend « fatigue = boutons » s'attendra au même geste pour les PV.

**Correctif** : donner `−` / `+` aux PV (au minimum), en cible ≥ 44×44. Garder la saisie directe pour le max. Les attributs FOR/DEX/VOL bougent peu — eux peuvent rester en saisie.

**Commande suggérée** : `$impeccable craft "steppers PV + bande d'état de la fiche"`

### [P1] Contrastes sous le seuil sur toute la surface de saisie

Trois mesures faites dans la page :

| Élément | Mesuré | Seuil | Verdict |
|---|---|---|---|
| Bordure d'`Input` / `Select` / pips de fatigue (`#b9ac8a` sur carte `#f0ead9`) | **1,87:1** | 3:1 (non-texte) | échec |
| Placeholders (`color-mix(… 75%, transparent)` → alpha 0,75) | **≈3,0:1** sur carte, **≈2,8:1** sur le fond de page | 4,5:1 | échec |
| `text-muted-foreground` `#6f6448` sur carte | 4,87:1 | 4,5:1 | passe (de justesse) |

Le cas des placeholders est aggravé par le fait que **les lignes d'inventaire n'ont aucun libellé visible** : « Nom », « dégâts », « description » ne sont que des placeholders. C'est le texte le plus important à lire sur un inventaire vide, et c'est le moins lisible de la page.

**Pourquoi ça compte** : une table de JDR se joue souvent en lumière basse, sur un téléphone incliné. C'est exactement le contexte où 1,87:1 disparaît.

**Correctif** : passer `--border`/`--input` à un ton plus sombre (viser ~`#9a8a63`, ≈3,1:1 sur carte) ; remonter le `::placeholder` à 100 % de `--muted-foreground` (4,87:1) ou assombrir `--muted-foreground` d'un cran ; ajouter des en-têtes de colonne visibles à l'inventaire au lieu de compter sur les placeholders.

**Commande suggérée** : `$impeccable audit src/components/CharacterSheet.tsx`

### [P2] Aucun `<h1>` sur la page, et le focus clavier démarre sur les commandes vidéo

Deux constats structurels mesurés :

- Les seuls titres de la page sont `H2: Inventaire`, `H3: Inventaire (1-10)`, `H3: Petits Objets`. **Il n'y a pas de `<h1>`** : le nom du personnage est un `<input>` avec `aria-label`. « Caractéristiques » et « Fatigue » sont des `<span>`. Au lecteur d'écran, la page n'a pas de sujet et sa hiérarchie commence à h2.
- L'ordre de tabulation réel commence par : `Rejouer le portrait animé` → `Voir le portrait animé` → `Accueil` → `Supprimer` → nom. Les deux premières tabulations tombent sur des **commandes média décoratives**, parce que `AnimatedPortrait` est monté avant la barre du haut dans le DOM.

**Correctif** : un `<h1 class="sr-only">{character.name}</h1>` (ou transformer le nom en `<h1>` éditable au clic), passer « Caractéristiques » et « Fatigue » en `<h2>`, et déplacer le bloc des commandes vidéo après la barre du haut dans le JSX.

**Commande suggérée** : `$impeccable audit src/components/CharacterSheet.tsx`

## Persona Red Flags

Personas retenues : **Casey (mobile distrait)** — c'est le mode d'usage réel, un téléphone posé sur la table ; **Sam (accessibilité)** — lumière basse + clavier + lecteur d'écran ; **Riley (stress tester)** — un joueur qui bidouille sa fiche pendant que le MJ parle.

**Casey (mobile distrait)** : à 375×667, PV commence à y=666 — il doit scroller avant de pouvoir encaisser un coup. Les cibles sont sous les 44pt recommandés presque partout : `− / +` fatigue à **28×28**, pips de fatigue à **24px de haut**, tous les champs de stats à **56×32**, « Ajouter » à **79×28**. Le formulaire d'ajout d'objet se casse en deux lignes bancales à 390px (champ pleine largeur, puis « normal (1) » seul à droite, puis « equipement » + « Ajouter » en dessous). Et « Supprimer » — l'action irréversible — est dans la zone qu'il touche en attrapant le téléphone.

**Sam (accessibilité)** : pas de `<h1>`, donc pas d'annonce du personnage à l'arrivée. Deux premières tabulations sur des boutons vidéo. Bordures de champs à 1,87:1 et placeholders à ~2,8:1 : en zoom 200 % ou en lumière basse, les limites des champs disparaissent. Les dix pips de fatigue sont dix boutons indépendants nommés « Fatigue 1 » … « Fatigue 10 » sans groupe englobant — il faut les traverser un par un pour comprendre l'état. L'état « Épuisé·e » est correct en revanche (`role="switch"` + `aria-checked`).

**Riley (stress tester)** : il sélectionne FOR, efface, se fait interrompre, revient → **FOR = 0, enregistré, toast vert**. Il tape `-5` en PV → accepté. Il crée un objet, ne le nomme pas, clique la croix → **supprimé sans confirmation** (le garde-fou `hasContent` ne s'arme que si nom ou description est non vide). Il ouvre la même fiche dans deux onglets, édite dans l'un → l'autre garde ses `defaultValue` périmés indéfiniment, et la prochaine sortie de champ écrase la modification de l'autre onglet en silence.

## Minor Observations

- **Deux compteurs « /10 » pour la même ressource.** La carte Fatigue affiche `0/10 · occupe des slots`, la carte Inventaire affiche `0 / 10 slots`. Ce sont les mêmes dix slots, dans deux cartes séparées par une marge. Fusionner Fatigue et Inventaire en un seul bloc réglerait le compteur dupliqué *et* rendrait la règle Cairn évidente.
- **Les pips de fatigue ont exactement le style d'un `Input`** : même `--border`, même rayon, même fond de carte. Sur la capture desktop, la rangée de dix rectangles de 71×24 se lit comme dix champs de saisie vides. Il leur faut un vocabulaire propre (creux, encoche, ou pastilles rondes) et une taille non-étirée.
- **Pirata One sur les libellés de donnée.** `FOR` / `DEX` / `VOL` / `PV` en gothique à 16px : `VOL` est ambigu à cette taille. Le registre product proscrit les fontes display sur les libellés — garde Pirata pour le nom du personnage et les titres de section, passe les libellés de stat en EB Garamond petites capitales.
- **`selectCls` en dur au lieu d'un composant `Select`.** Les `<select>` font 36px de haut à côté d'`Input` à 32px, et n'ont ni les états ni le focus ring des autres contrôles. Trois hauteurs de contrôle coexistent sur la ligne d'inventaire (32 / 36 / 28).
- **Anglais résiduel dans une UI française** : « petty (0) », « slots ». `petty` est le terme Cairn VO, mais la VF dit « objets légers ». Au minimum, une aide au survol.
- **Empty states creux.** Deux `Vide.` de suite sous « Inventaire (1-10) » et « Petits Objets ». Un état vide devrait enseigner : « Aucun objet. Un objet normal occupe 1 slot, un objet lourd 2. La fatigue en occupe autant. »
- **Sur desktop, 81 % du hero est du flou.** À 1440px, le portrait fait 270px de large sur 1440 (18,75 %) ; le reste est deux bandes floutées de 585px. Et les commandes vidéo sont ancrées à `right-3` (x=1364), soit **517px à droite du portrait** et 204px hors de la colonne de contenu (max-w-4xl). Elles ne se lisent plus comme les commandes de ce portrait. À ancrer sur le portrait, pas sur la fenêtre.
- **`Épuisé·e` est orphelin.** 155×46 en haut à gauche d'une colonne de 896px sur desktop, au-dessus d'une carte pleine largeur. C'est un état de personnage — il appartient à la bande d'état, pas à une ligne à lui.
- **Les 6 blocs de texte sont un mur.** Six `Textarea rows={3}` identiques, mêmes libellés au même poids. Passé et Notes ne jouent pas le même rôle que Traits et Présages. Rien ne les distingue.

## Questions to Consider

- Et si la fiche s'ouvrait sur ce dont on a besoin **pendant** la partie, et que la fiche d'identité (portrait plein cadre, Passé, Traits, Liens, Présages) devenait un second écran ou un panneau replié ?
- La fatigue occupe des slots d'inventaire. Pourquoi sont-elles dans deux cartes différentes, avec deux compteurs différents ? Une grille de 10 slots où la fatigue remplit par la fin dirait la règle sans une ligne de texte.
- Est-ce que « Supprimer un personnage » a sa place dans la barre du hero, à côté de « Accueil » ? À quelle fréquence supprime-t-on un personnage par rapport à revenir à la table ?
- Le hero fait 416px sur téléphone. Combien de secondes de la partie sont passées à le regarder, comparé au temps passé à chercher les PV ?
