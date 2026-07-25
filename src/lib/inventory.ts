// Modèle d'inventaire Cairn, calqué sur la fiche papier (docs/cairn_fdp_fr.png) :
// DIX LIGNES NUMÉROTÉES, et une colonne de dix pastilles de Fatigue en regard.
//
// Le papier a déjà résolu ce que l'écran séparait : la Fatigue n'est pas une
// jauge à côté de l'inventaire, c'est une ligne d'inventaire prise. Un seul
// compteur pour les deux.
//
// Règles portées ici (SRD Cairn, VO et VF) :
// - les objets se rangent depuis le HAUT, un objet encombrant occupe deux lignes ;
// - la Fatigue mange les lignes depuis le BAS, et ne peut jamais écraser un objet ;
// - un petit objet (0 emplacement) ne consomme aucune ligne ;
// - « Toute personne portant un inventaire complet (remplissant les 10
//   emplacements) est réduite à 0 PV » — la sanction tombe À dix, pas au-delà.

export const MAX_SLOTS = 10;

type Slotted = { slots: number };

export function usedSlots(items: Slotted[], fatigue: number): number {
  return items.reduce((sum, i) => sum + i.slots, 0) + fatigue;
}

/** Lignes encore libres, jamais négatif. */
export function freeSlots(items: Slotted[], fatigue: number): number {
  return Math.max(0, MAX_SLOTS - usedSlots(items, fatigue));
}

/**
 * Inventaire plein : les dix lignes sont occupées. C'est la condition qui
 * réduit le personnage à 0 PV — à 10 pile, pas à 11. Au-delà de dix est de
 * toute façon impossible : un PJ ne peut pas porter plus que ses emplacements.
 */
export function isFull(items: Slotted[], fatigue: number): boolean {
  return usedSlots(items, fatigue) >= MAX_SLOTS;
}

/** Combien de Fatigue peut encore tenir, une fois les objets rangés. */
export function maxFatigue(items: Slotted[]): number {
  return Math.max(0, MAX_SLOTS - usedSlots(items, 0));
}

/** Les PV réellement en vigueur : zéro si le personnage est chargé à bloc. */
export function effectivePv(pv: number, items: Slotted[], fatigue: number): number {
  return isFull(items, fatigue) ? 0 : pv;
}

export function pettyItems<T extends Slotted>(items: T[]): T[] {
  return items.filter((i) => i.slots === 0);
}

export function slottedItems<T extends Slotted>(items: T[]): T[] {
  return items.filter((i) => i.slots > 0);
}

/** Une des dix lignes de la fiche. `span` est la seconde ligne d'un encombrant. */
export type InventoryLine<T> =
  | { line: number; kind: "item"; item: T }
  | { line: number; kind: "span"; item: T }
  | { line: number; kind: "fat" }
  | { line: number; kind: "free" };

/**
 * Compose les dix lignes numérotées. Toujours dix, quoi qu'il arrive : c'est ce
 * qui permet à la vue de rester une grille stable, et à la colonne de fatigue
 * de rester alignée ligne à ligne.
 */
export function inventoryLines<T extends Slotted>(
  items: T[],
  fatigue: number,
): InventoryLine<T>[] {
  const lines: InventoryLine<T>[] = Array.from({ length: MAX_SLOTS }, (_, i) => ({
    line: i + 1,
    kind: "free",
  }));

  // Les objets d'abord, depuis le haut. On s'arrête net si les données
  // débordent des dix lignes — mieux vaut tronquer l'affichage que planter.
  let cursor = 0;
  for (const item of slottedItems(items)) {
    if (cursor >= MAX_SLOTS) break;
    lines[cursor] = { line: cursor + 1, kind: "item", item };
    for (let k = 1; k < item.slots && cursor + k < MAX_SLOTS; k++) {
      lines[cursor + k] = { line: cursor + k + 1, kind: "span", item };
    }
    cursor += item.slots;
  }

  // La fatigue ensuite, depuis le bas, et seulement sur des lignes libres :
  // elle ne déloge jamais un objet toute seule. Le SRD veut qu'un PJ sans place
  // LÂCHE un objet pour faire de la place — un geste délibéré, pas un effet de
  // bord du calcul.
  let posee = 0;
  for (let i = MAX_SLOTS - 1; i >= 0 && posee < fatigue; i--) {
    if (lines[i].kind !== "free") continue;
    lines[i] = { line: i + 1, kind: "fat" };
    posee++;
  }

  return lines;
}
