# Livre et Combat en panneau latéral sur la page MJ

Date : 2026-12-13. Maquette validée : canevas « Cairn JDR · Nouvelles demandes de la table », artboard `PanneauA` (https://claude.ai/artifact/Uabn3nVHbZ3bMepnZ8kskP#artboard-PanneauA).

## Intention

Le MJ ne doit plus quitter sa page pendant la partie. Le Livre du MJ et le Combat s'ouvrent dans un panneau à droite de la page MJ. Le MJ joue d'abord sur ordinateur (portable de 1280 à 1440 px) ; le téléphone suit sans être optimisé.

Succès : en combat, Sofiane voit le tour en cours, les PV des créatures et des PJ, et consulte une fiche du Livre sans changer de page.

## Approches

1. **Un panneau à droite à deux onglets, qui pousse la page (retenue).** Le tableau des PJ reste visible en entier, plus étroit.
2. Un panneau qui recouvre la page (tiroir). Écartée : il cache les PV des PJ en combat.
3. Deux panneaux (Livre à gauche, Combat à droite). Écartée : avec les deux ouverts, il reste environ 400 px au tableau.

Adrien a choisi l'approche 1.

## Ce qui est décidé

### Panneau
1. Largeur 420 px, toute la hauteur de l'écran, reste en place au défilement.
2. **À partir de 1280 px (`xl`)** : le panneau pousse la page (la colonne de contenu se resserre). **En dessous** : il recouvre la page, avec un fond sombre cliquable pour fermer ; sur téléphone il prend toute la largeur.
3. Deux onglets en haut du panneau : « Livre » et « Combat ». Une croix ferme le panneau. La touche Échap aussi (sauf si un menu ou une liste est ouvert dans le panneau).
4. Le panneau rouvre sur le dernier onglet utilisé après un rechargement (gardé dans le navigateur, comme le combat).
5. Pendant un combat (au moins une créature dans l'ordre de tour), l'onglet Combat affiche « Combat · R2 » quand le Livre est ouvert.

### Boutons d'accès
1. « Livre du MJ », « Combat » et la roue des réglages quittent le haut du portrait. Ils vont sur la ligne du titre « Personnages », à droite, sur fond parchemin (contour ; actif = rouille plein). La roue garde son point rouille et son infobulle.
2. En haut du portrait, il ne reste que « Accueil ».
3. Un clic sur « Livre du MJ » ou « Combat » ouvre toujours le panneau sur cet onglet, jamais ne le ferme.
4. Quand la ligne sort de l'écran au défilement, les trois boutons restent accrochés en haut à droite de la colonne de contenu, sur une pastille claire.
5. Sur téléphone, les boutons Livre et Combat n'affichent que leur icône (nom lisible par les lecteurs d'écran).

### Combat (onglet)
1. Même contenu que la page Combat actuelle, en une colonne : tour en cours, « Tour suivant », « Fin du combat » (annulable), liste, puis « Ajouter du bestiaire » sous la liste.
2. **Ordre par glisser-déposer** avec dnd-kit, à la place des flèches ▲▼. Seule la poignée (six points) déplace une ligne, après un mouvement de quelques pixels. Clavier : Espace pour attraper, flèches pour déplacer. Tactile pris en charge. Le tour en cours suit son combattant.
3. Un clic sur le nom d'une créature ouvre sa fiche dans l'onglet Livre, avec « Retour au combat ». Un clic sur une attaque ouvre le dé déjà choisi (inchangé).
4. Le PJ dont c'est le tour est surligné aussi dans le tableau (et la carte téléphone) de la page.

### Livre (onglet)
1. Une colonne : catégories (Potions, Sorts, Objets, Créatures, avec le nombre), recherche et « + », liste.
2. Un clic ouvre la fiche à la place de la liste, avec un retour vers la catégorie. « Modifier », « Donner à… » ou « Ajouter au combat » (créature : ajoute 1 exemplaire et passe sur le Combat).
3. Le « + » ouvre le formulaire de nouvelle entrée dans le panneau, sur une colonne, avec « Annuler ».

### Animations
1. Ouverture : le panneau glisse depuis la droite et la page se resserre en même temps, 260 ms, `cubic-bezier(.22, 1, .36, 1)`. Fermeture : 200 ms, `cubic-bezier(.4, 0, 1, 1)`.
2. Changement d'onglet : fondu 120 ms.
3. Fiche : arrive de 24 px par la droite (150 ms) ; le retour à la liste arrive par la gauche.
4. Pas d'animation d'ouverture au rechargement (le panneau est déjà là).
5. Mouvements réduits : pas de glissement, fondu seul.
6. Si le resserrement de la page saccade sur le vrai écran : la page se resserre d'un coup, seul le panneau glisse.

### Dé
Le bouton dé se décale à gauche du panneau quand il pousse la page. Quand le panneau recouvre (sous 1280 px), le dé reste en bas à droite au-dessus du panneau ; le panneau garde une marge basse pour ne rien cacher.

### Pages supprimées
`/mj/livre` et `/mj/combat` redirigent vers `/mj` (anciens favoris). Le lien « livre du MJ » du bestiaire vide ouvre l'onglet Livre.

## Non-objectifs
- Pas de partage du combat entre appareils (reste dans le navigateur du MJ).
- Pas de nouveau contenu dans le Livre ni de nouvelle règle de combat.
- Pas de refonte de la page MJ au-delà des boutons et du panneau.

## Laissé au constructeur
- Découpage des composants (fournisseur d'état du panneau, vues Livre et Combat adaptées).
- Comment surligner le PJ du tour dans le tableau rendu côté serveur.
- Les revalidations nécessaires pour que le Livre se mette à jour sur `/mj`.
