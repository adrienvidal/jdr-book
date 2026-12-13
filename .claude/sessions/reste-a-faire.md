# Reste à faire : backlog vivant de jdr-book

Ce fichier n'est jamais archivé. Il garde les « Reste à faire » encore ouverts des sessions archivées.
Cocher puis retirer un item quand il est fait. Les priorités immédiates restent dans la session active la plus récente.

## Grands chantiers

- [ ] **Lot 3 : session live.** Reste : résolution automatique des jets roll-under (d20 sur FOR/DEX/VOL, dégâts = dé d'arme − armure) et le temps réel. Le dé du MJ et l'ordre de tour existent depuis le 2026-12-13 ; les joueurs gardent leurs vrais dés (choix de la table). (2026-07-19)
- [ ] **Lot 4 : prépa MJ.** Reste : PNJ et scénario. Le livre du MJ et le bestiaire existent depuis le 2026-12-13. (2026-07-19)
- [ ] **Lot 5 : compendium SRD Cairn.** (2026-07-19)

## Fiche et inventaire

- [ ] **Colonnes dormantes** `forceMax`, `dexMax`, `volMax` : les supprimer par migration, ou les remettre au travail si un maximum revient. `pvMax` est de nouveau utilisé (repère, 2026-12-13). (2026-07-25)
- [ ] **Lâcher un objet quand la fatigue arrive sans place libre** (règle du SRD). Parcours à concevoir. (2026-07-25)
- [ ] **Réordonner les objets** des dix lignes : demanderait une colonne `position`. (2026-07-25)
- [ ] **Champ `sorts`** en texte libre à côté des grimoires : le garder ou tout faire passer par les grimoires. (2026-07-25)

## Landing, vidéos, boutons (optionnels)

- [ ] **Vignettes animées dans la grille `/mj`** (plusieurs vidéos en même temps). (2026-07-20)
- [ ] **Vidéos en plus haute définition**, régénérées à la source. Si la vidéo de la modale pique sur téléphone : réencoder, ne pas retoucher le CSS. (2026-07-20)
- [ ] **Si le casting grandit** : héberger les vidéos sur R2 comme les portraits, plutôt que dans git. (2026-07-20, R2 remplace Supabase)
- [ ] **Vraie paire desk nette** pour la landing : image au cadrage exact de la vidéo. Sources `docs/landing-desk.*` et `landing-desk2.*` obsolètes. (2026-07-20)
- [ ] **Bouton cire** : intensité du reflet chaud (premier `inset` de `.btn-wax`, `0.3` au repos), et bouton de la modale de connexion resté standard. Deux arbitrages non tranchés. (2026-07-20)
- [ ] **Réel Instagram** : retouches possibles (durée ~38 s jugée un peu longue). (2026-07-21)

## Écartés à l'archivage (2026-12-13)

Gardés ici pour mémoire, à ne pas reprendre :
- Perso de test « Aelric » : absent de la production (4 fiches).
- `AUTH_SECRET`, `MJ_PASSWORD`, limitation de tentatives sur `loginAppAction`, `autoComplete` du mot de passe : remplacés par les comptes Better Auth (connexion par code). Le retrait final d'`APP_PASSWORD` et `AUTH_SECRET` est suivi dans la session du 2026-12-13.
- Branche `dev` « à supprimer » : elle sert maintenant de branche de travail (preview sur Neon `dev`).
- Commit `3b3c04b` libellé en anglais : c'est la convention des commits.
