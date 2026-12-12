# Potions, rations et bonus d'arme — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rations à repas dans les dix lignes, encart Potions à part, bonus d'arme dans son champ, totaux sur la page MJ.

**Architecture:** Tout passe par le modèle `Item` existant (`kind` + `uses`). Les calculs purs vont dans `src/lib/inventory.ts`, testés par vitest. Seule migration : `Item.bonus`.

**Tech Stack:** Next.js 16 (App Router, server actions), Prisma 6 sur Supabase, React 19, Tailwind, vitest.

**Spec:** `docs/superpowers/specs/2026-12-12-potions-rations-bonus-design.md`

## Global Constraints
- Une ration commence à 3 repas ; compteur de 0 à 3.
- Bonus de −3 à +5 ; affiché `D8+2`, `D6−1` (signe moins typographique « − »), rien à 0.
- Potion : `kind: "potion"`, `slots: 0`, quantité dans `uses`, départ à 1.
- Les ± écrivent après 400 ms de silence (même règle que les stats).
- Base partagée local/prod : migration additive uniquement. Vérifications navigateur sur un personnage de test supprimé ensuite.

## Review Focus
1. Une ration ou potion ancienne avec `uses = null` → lue comme 0 pour les potions, 3 pour une ration fraîchement typée ? Non : `null` vaut 0 partout, sauf à la création. Test dans la tâche 1.
2. Une potion n'apparaît jamais dans les petits objets ni dans les dix lignes. Test tâche 1.
3. Rafale −/+ sur les repas ou le bonus : la base finit sur la valeur affichée. Vérification navigateur tâche 6.
4. Bonus sans dé : `+2` seul, pas `—+2`. Test tâche 1.
5. Le formulaire d'ajout d'objet ne propose pas « potion » (sinon elle prendrait une ligne). Vérifié tâche 3.

---

### Task 1: calculs purs

**Files:** Modify `src/lib/inventory.ts`, Test `src/lib/inventory.test.ts`

**Produces:**
- `RATION_REPAS = 3`, `BONUS_MIN = -3`, `BONUS_MAX = 5`
- `isPotion(i: { kind?: string }): boolean`
- `pettyItems` exclut les potions ; `potionItems<T>(items: T[]): T[]`
- `totalPotions(items: { kind?: string; uses?: number | null }[]): number`
- `totalRepas(items: …same): number` — somme des `uses` des `kind === "ration"`
- `formatAttaque(degats: string | null | undefined, bonus: number): string`

- [ ] Tests : `formatAttaque("D8", 2) === "D8+2"`, `("D6", -1) === "D6−1"`, `("D8", 0) === "D8"`, `(null, 2) === "+2"`, `(null, 0) === ""` ; `pettyItems` sans la potion ; `potionItems` ; `totalPotions` avec `uses: null` compté 0 ; `totalRepas` ignore les autres types.
- [ ] `npm test` → échec, puis implémentation, puis vert.
- [ ] Commit `feat(inventory): potion, ration and attack-bonus helpers`.

### Task 2: colonne `bonus`

**Files:** `prisma/schema.prisma`, nouvelle migration, `src/app/actions/characters.ts`

- [ ] `bonus Int @default(0)` sur `Item`, `npx prisma migrate dev --name add_item_bonus`.
- [ ] `ItemInput.bonus?: number`.
- [ ] `src/app/actions/characters.test.ts` : un objet créé avec `bonus: 2` se relit à 2.
- [ ] Commit `feat(item): attack bonus column`.

### Task 3: modale et lignes (rations, bonus)

**Files:** `src/components/InventoryEditor.tsx`

- [ ] `KINDS` gagne `ration` (pas `potion`). À l'ajout d'une ration : `uses: RATION_REPAS`.
- [ ] `ItemDialog` : composant `Stepper` (−/valeur/+, boutons 56 px, borné) ; pour une ration, « Repas restants » remplace les dés ; sinon « Bonus » sous les dés. Valeur en état local, écriture après 400 ms.
- [ ] Ligne : colonne « Dé » montre `formatAttaque` ; pour une ration `n repas`, grisée à 0.
- [ ] `tsc --noEmit` propre. Commit `feat(inventory): rations count meals, weapons carry a bonus`.

### Task 4: encart Potions

**Files:** Create `src/components/PotionsCard.tsx`, Modify `src/components/CharacterSheet.tsx`

- [ ] `PotionsCard({ characterId, potions }: { characterId: string; potions: Item[] })` : titre + total, rangée par potion (nom, −/+ 44 px, croix), quantité à 0 en grisé, champ + « Ajouter » qui crée `{ name, kind: "potion", slots: 0, uses: 1 }`.
- [ ] Rendu juste après `InventoryEditor`, colonne gauche.
- [ ] Commit `feat(character): potions get their own card`.

### Task 5: page MJ

**Files:** `src/app/mj/page.tsx`

- [ ] Colonnes Potions et Rations (après Sous) avec `totalPotions` / `totalRepas`, `—` à 0 ; deux `Stat` de plus dans les cartes mobiles.
- [ ] Commit `feat(mj): potions and rations totals`.

### Task 6: vérification et mise en production
- [ ] `npm test`, `npx tsc --noEmit`, `npm run build` verts.
- [ ] Navigateur à 390 et 1440 sur un personnage de test : ration (rafale de −), bonus, potions, page MJ, aucun débordement. Supprimer le personnage de test.
- [ ] `git push origin main`, contrôler le déploiement Vercel puis la prod.
