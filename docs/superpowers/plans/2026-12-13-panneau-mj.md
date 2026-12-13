# Panneau Livre + Combat sur la page MJ : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Le Livre du MJ et le Combat s'ouvrent dans un panneau à droite de `/mj` ; les pages `/mj/livre` et `/mj/combat` disparaissent.

**Architecture:** Un composant client `MjPanel` (fournisseur de contexte) enveloppe le contenu de `/mj`. Il porte l'onglet ouvert, l'état du combat (sorti de `CombatView`) et le panneau `fixed` à droite. À partir de `xl`, la colonne de contenu reçoit un `padding-right` animé de 420 px (la page se resserre) ; en dessous, le panneau recouvre avec un fond. Les vues Livre et Combat sont adaptées à une colonne de 420 px.

**Tech Stack:** Next 16.5.1 (App Router), React 19.2, Tailwind v4, radix-ui, sonner, vitest. Ajout : `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`.

**Spec:** `docs/superpowers/specs/2026-12-13-panneau-mj-design.md`

## Global Constraints

- Panneau : 420 px, `h-dvh`, onglets « Livre » / « Combat », croix « Fermer le panneau ».
- Pousse la page à partir de `xl` (1280 px) ; recouvre en dessous ; pleine largeur sous `sm`.
- Ouverture 260 ms `cubic-bezier(.22,1,.36,1)` ; fermeture 200 ms `cubic-bezier(.4,0,1,1)` ; fondu d'onglet 120 ms ; fiche 24 px / 150 ms ; mouvements réduits = fondu seul ; pas d'animation au rechargement.
- Onglet gardé dans `localStorage` clé `jdr-mj-panel` (`"livre"`, `"combat"` ou absente = fermé). Combat : clé existante `jdr-combat`.
- Libellé « Combat · R{round} » quand le Livre est affiché et qu'au moins une créature est dans le combat.
- Glisser : poignée seule, activation à 5 px, clavier (Espace + flèches), tactile.
- Textes en français, commits en anglais. Docs de lib via context7 (dnd-kit).
- Vérifier sur `next start -p 3100` avec `BETTER_AUTH_URL=http://localhost:3100 MAIL_CONSOLE=1`, jamais le `next dev` d'Adrien.

## Review Focus

1. **Combat sauvegardé avant ce changement** (sans `entryId`) : le clic sur le nom d'une créature doit retrouver la fiche par son nom de base, sinon ne rien faire. Test dans la tâche 1.
2. **Échap avec un menu ouvert dans le panneau** (« Donner à… », liste du bestiaire) : Échap ferme le menu, pas le panneau. Vérifié au navigateur, tâche 4.
3. **Rechargement avec le panneau ouvert** : pas d'animation, pas de saut de mise en page visible au-delà du premier rendu. Vérifié tâche 6.
4. **Tableau des PJ à 1280 px avec le panneau** (11 colonnes dans ~812 px) : pas de défilement horizontal. Vérifié tâche 6, sinon réduire le padding des cellules.
5. **Glisser la ligne du tour en cours** : le tour suit le combattant, pas la position. Test dans la tâche 1.

---

### Task 1: Logique du combat (déplacement vers une position, lien vers le bestiaire)

**Files:**
- Modify: `src/lib/combat.ts`
- Test: `src/lib/combat.test.ts`

**Interfaces:**
- Produces: `moveTo(f: Fight, id: string, to: number): Fight` (remplace `move`) ; `Combatant.entryId?: string` ; `addCreatures(f, c: Creature & { id?: string }, n, now?)` pose `entryId: c.id` ; `isFighting(f: Fight): boolean` (au moins un combattant non PJ) ; `baseName(name: string): string` (retire le numéro final « Squelette 2 » → « Squelette »).

- [ ] **Step 1: Write the failing tests**

```ts
describe("moveTo", () => {
  it("moves a combatant to a position and keeps the turn on the same combatant", () => {
    let f = { list: [a, b, c], turn: 1, round: 1 } as Fight; // turn on b
    f = moveTo(f, "b", 2);
    expect(f.list.map((x) => x.id)).toEqual(["a", "c", "b"]);
    expect(f.turn).toBe(2);
  });
  it("returns the same fight for an unknown id or the same place", () => {
    expect(moveTo(f0, "zz", 0)).toBe(f0);
    expect(moveTo(f0, "a", 0)).toBe(f0);
  });
  it("clamps the target position", () => {
    expect(moveTo(f0, "a", 99).list.at(-1)!.id).toBe("a");
  });
});
it("addCreatures keeps the bestiary id", () => {
  const f = addCreatures(newFight([]), { id: "e1", name: "Squelette", pv: 5, attaques: "" }, 2, 1);
  expect(f.list.map((c) => c.entryId)).toEqual(["e1", "e1"]);
});
it("isFighting is true only with a creature", () => {
  expect(isFighting(newFight([pc]))).toBe(false);
  expect(isFighting(addCreatures(newFight([pc]), skel, 1, 1))).toBe(true);
});
it("baseName drops the number", () => {
  expect(baseName("Squelette 12")).toBe("Squelette");
  expect(baseName("Onyx")).toBe("Onyx");
});
```

Replace the existing `move` tests with these.

- [ ] **Step 2: Run** `npx vitest run src/lib/combat.test.ts` — Expected: FAIL (`moveTo` is not exported).
- [ ] **Step 3: Implement** in `src/lib/combat.ts`; `moveTo` uses `splice` and `keepTurn`; `addCreatures` reuses `baseName`.
- [ ] **Step 4: Run** `npx vitest run src/lib/combat.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(combat): move to a position, keep the bestiary id`

### Task 2: Combat en colonne avec glisser-déposer

**Files:**
- Create: `src/components/CombatPanel.tsx` (remplace `CombatView.tsx`, supprimé)
- Modify: `package.json` (dnd-kit)

**Interfaces:**
- Consumes: `moveTo`, `isFighting`, `parseAttacks`, `openDice` ; contexte `useMjPanel()` (tâche 4).
- Produces: `CombatPanel({ creatures }: { creatures: BookCreature[] })` où `BookCreature = Creature & { id: string }`. L'état du combat vient de `useMjPanel().fight` / `setFight`.

- [ ] **Step 1:** `npm i @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities` ; lire la doc `useSortable`, `PointerSensor` (`activationConstraint: { distance: 5 }`), `KeyboardSensor` + `sortableKeyboardCoordinates`, `TouchSensor` via context7.
- [ ] **Step 2: Implement `CombatPanel`** : en-tête « Round N · au tour de X » (`aria-live`), boutons « Tour suivant → » (pleine largeur restante) et « Fin du combat » (toast annulable, inchangé), liste `SortableContext` vertical ; chaque ligne : poignée (`GripVertical`, `aria-label="Déplacer {nom}"`, `cursor-grab`, seule porteuse des `listeners`), nom (créature : bouton qui appelle `openEntry(entryId ?? id trouvé par baseName)`), attaques (boutons dé inchangés), PV (PJ : lecture ; créature : − / + / retirer). Sous la liste : « Ajouter du bestiaire » (Select + quantité + bouton). Bestiaire vide : bouton « livre du MJ » qui appelle `setTab("livre")`.
- [ ] **Step 3:** `onDragEnd` → `setFight(f => moveTo(f, active.id, overIndex))`. Ligne glissée : `opacity-45` ; pendant le glisser, ligne cible marquée par une barre rouille (`border-t-2`/`border-b-2 border-primary`).
- [ ] **Step 4:** `npx tsc --noEmit` — Expected: no errors in `CombatPanel.tsx`.
- [ ] **Step 5: Commit** `feat(combat): turn order in a column with drag and drop` (avec les tâches 3 à 5 si le build ne passe qu'ensemble ; dans ce cas un seul commit en fin de tâche 5).

### Task 3: Livre en une colonne

**Files:**
- Create: `src/components/BookPanel.tsx` (remplace `BookView.tsx`, supprimé ; `EntryForm` déplacé tel quel, grilles en une colonne)
- Modify: `src/app/actions/book.ts` (`revalidatePath("/mj")` à la place de `/mj/livre`)
- Modify: `src/app/globals.css` (keyframes `panel-fade`, `panel-forward`, `panel-back` + règle `prefers-reduced-motion`)

**Interfaces:**
- Consumes: `useMjPanel()` → `{ entryRequest, clearEntryRequest, addToFight(entry), setTab }`.
- Produces: `BookPanel({ entries, characters })`. Vues internes : `"list" | { entry: id, from: "livre" | "combat" } | { form: "new" | id }`.

- [ ] **Step 1: Implement** : onglets de catégories (Radix Tabs, 4 colonnes, nombre), recherche + bouton « + » (`aria-label="Nouvelle entrée"`), liste. Fiche à la place de la liste (classe `animate-[panel-forward_150ms_cubic-bezier(.22,1,.36,1)]`), retour « ← {Catégorie} » ou « ← Retour au combat » (classe `panel-back` au retour à la liste). Formulaire dans le panneau avec « Annuler ». Créature : « Ajouter au combat » → `addToFight(entry)` (1 exemplaire, toast « X rejoint le combat », bascule sur Combat).
- [ ] **Step 2:** quand `entryRequest` arrive (clic sur une créature du combat) : ouvrir la catégorie Créatures, la fiche, `from: "combat"`.
- [ ] **Step 3:** `npx tsc --noEmit` — Expected: pas d'erreur.

### Task 4: Panneau, contexte, animations

**Files:**
- Create: `src/components/MjPanel.tsx`
- Modify: `src/components/DiceRoller.tsx` (`right` lu dans `--mj-panel-offset`)

**Interfaces:**
- Produces: `MjPanelProvider({ pcs, entries, characters, children })`, `useMjPanel(): { tab: Tab | null; setTab(t: Tab): void; close(): void; fight: Fight | null; setFight(fn: (f: Fight) => Fight): void; openEntry(id: string): void; entryRequest: string | null; clearEntryRequest(): void; addToFight(c: BookCreature): void }` avec `type Tab = "livre" | "combat"` ; `MjToolButtons({ settingsLabel, nbWaiting })` (Livre, Combat, roue) ; `MjPanelAside()`.

- [ ] **Step 1: État** : `tab` lu de `localStorage["jdr-mj-panel"]` après montage, sans transition au premier rendu (`ready` passe à vrai au frame suivant). Combat chargé et sauvé comme dans l'ancien `CombatView` (`jdr-combat`, `syncPcs`), lecture des PV toutes les 5 s **seulement quand l'onglet Combat est visible**, plus une lecture à l'ouverture.
- [ ] **Step 2: Mise en page** : le fournisseur rend `<div style="--mj-panel: 420px|0px">` ; colonne de contenu `xl:pr-[var(--mj-panel)]` avec transition `padding-right` (260 ms ouverture, 200 ms fermeture, `motion-reduce:transition-none`). Panneau `fixed inset-y-0 right-0 z-40 w-full sm:w-[420px]`, `translate-x-full` ↔ `0` avec les mêmes durées ; sous `xl`, fond `fixed inset-0 bg-ink/40` cliquable (« Fermer le panneau »). Fermé : `inert`.
- [ ] **Step 3: En-tête** : Radix Tabs « Livre » / « Combat · R{n} » (si `isFighting` et onglet Livre affiché), croix. Contenu d'onglet avec `animate-[panel-fade_120ms_ease-out]`. Panneau avec `pb-24` sous `xl` (le dé).
- [ ] **Step 4: Échap** : écouteur `keydown` sur `document` quand le panneau est ouvert ; ignore si `e.defaultPrevented` ou si un élément `[data-radix-popper-content-wrapper]`/`[role=dialog][data-state=open]` est présent.
- [ ] **Step 5: Tour surligné** : le fournisseur rend `<style>{`[data-pc-row="${id}"]{background:color-mix(in oklab,var(--primary) 10%,transparent);box-shadow:inset 4px 0 0 var(--primary)}`}</style>` pour le PJ du tour quand `isFighting`.
- [ ] **Step 6: Dé** : `DiceRoller` utilise `right: calc(var(--mj-panel-offset, 0px) + 1.5rem)` ; le fournisseur pose `--mj-panel-offset` = 420 px seulement à `xl` et panneau ouvert (classe `xl:[--mj-panel-offset:var(--mj-panel)]` sur `<body>` via `document.body.style`).
- [ ] **Step 7:** `npx tsc --noEmit` — pas d'erreur.

### Task 5: Page MJ, boutons, anciennes pages

**Files:**
- Modify: `src/app/mj/page.tsx`
- Modify: `src/app/mj/livre/page.tsx`, `src/app/mj/combat/page.tsx` (→ `redirect("/mj")`)

**Interfaces:**
- Consumes: `MjPanelProvider`, `MjToolButtons`, `MjPanelAside` (tâche 4), `listBook`, `combatPcs`.

- [ ] **Step 1:** la page charge aussi `listBook()` et `combatPcs()` ; enveloppe tout dans `MjPanelProvider`. Le portrait n'utilise plus `w-screen`/`-mx-[50vw]` : il prend toute la largeur de la colonne de contenu (la colonne sort du `max-w-5xl`, le `main` intérieur le garde).
- [ ] **Step 2:** barre du haut : « Accueil » seul. Ligne « Personnages » : titre, trait, `MjToolButtons` (contour sur parchemin, actif rouille plein, icône seule sous `sm`, roue avec point et infobulle).
- [ ] **Step 3: Boutons accrochés** : `MjToolButtons` observe sa ligne (`IntersectionObserver`) ; hors écran, une copie `fixed top-3 right-[calc(var(--mj-panel-offset,0px)+1.5rem)] z-30` sur pastille `bg-background/90 shadow` apparaît en fondu 120 ms.
- [ ] **Step 4:** `data-pc-row={c.id}` sur la ligne principale du tableau et sur la carte téléphone.
- [ ] **Step 5:** `npm test && npx tsc --noEmit && npm run build` — Expected: tout passe.
- [ ] **Step 6: Commit** `feat(mj): book and combat in a side panel on the GM page` (+ suppression des anciennes vues).

### Task 6: Vérification au navigateur et responsive

- [ ] **Step 1:** `next start -p 3100` (variables de la contrainte globale), rôle local MJ.
- [ ] **Step 2: 1280 × 800** : ouvrir/fermer (animation), boutons accrochés au défilement, tableau sans défilement horizontal, dé à gauche du panneau, Échap (avec et sans menu ouvert), rechargement (pas d'animation, onglet gardé), « Combat · R2 », clic créature → fiche → retour, « Ajouter au combat », glisser à la souris et au clavier, nouvelle entrée, « Donner à… ».
- [ ] **Step 3: 1440 × 900, 1024 × 768 (recouvre), 390 × 844 (pleine largeur, glisser au doigt simulé)** : captures, aucun débordement.
- [ ] **Step 4:** `/mj/livre` et `/mj/combat` redirigent vers `/mj`.
- [ ] **Step 5:** repasse utilisateur sur l'écran réel ; corriger ce qui coince ; commit.
