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

// Une potion ne prend aucune ligne, mais elle n'est pas un petit objet pour
// autant : elle a son encart, avec sa quantité, pour que le MJ la compte.
export function pettyItems<T extends Slotted & { kind?: string }>(items: T[]): T[] {
  return items.filter((i) => i.slots === 0 && i.kind !== "potion");
}

export function potionItems<T extends { kind?: string }>(items: T[]): T[] {
  return items.filter((i) => i.kind === "potion");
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

// ── Potions, rations, bonus d'arme. Tous adossés au champ `uses` des objets :
// la quantité d'une potion, les repas restants d'une ration.

/** Une ration de Cairn compte trois repas. */
export const RATION_REPAS = 3;
/** Le bonus d'une arme, borné à ce qu'une table raisonnable accorde. */
export const BONUS_MIN = -3;
export const BONUS_MAX = 5;

type Counted = { kind?: string; uses?: number | null };

const sumUses = (items: Counted[], kind: string) =>
  items.reduce((s, i) => s + (i.kind === kind ? (i.uses ?? 0) : 0), 0);

export function totalPotions(items: Counted[]): number {
  return sumUses(items, "potion");
}

export function totalRepas(items: Counted[]): number {
  return sumUses(items, "ration");
}

/** « D8+2 », « D6−1 », « D8 » à bonus nul, « +2 » sans dé. Signe moins typographique. */
export function formatAttaque(degats: string | null | undefined, bonus: number): string {
  const b = bonus > 0 ? `+${bonus}` : bonus < 0 ? `−${-bonus}` : "";
  return `${degats ?? ""}${b}`;
}

/** « Rations », « ration de voyage » : le type se déduit du nom à l'ajout. */
export function isRationName(name: string): boolean {
  return /^rations?\b/i.test(name.trim());
}

/** Item state: a marker only, nothing is computed from it. */
export const ETATS = ["", "endommagee", "cassee"] as const;
export type Etat = (typeof ETATS)[number];
export function isEtat(v: unknown): v is Etat {
  return typeof v === "string" && (ETATS as readonly string[]).includes(v);
}
/** Only weapons and armour can be damaged or broken. */
export const hasEtat = (kind: string) => kind === "arme" || kind === "armure";

export type WeaponSummary = { name: string; attaque: string; etat: string; count: number };

/**
 * Weapons of a character for the MJ page: items of kind "arme", in inventory
 * order. Identical weapons (same name, die, bonus and state) merge into one entry.
 * An empty `attaque` means the weapon has no die yet.
 */
export function weaponSummary(
  items: { name: string; kind?: string; degats?: string | null; bonus: number; etat?: string }[],
): WeaponSummary[] {
  const out: WeaponSummary[] = [];
  for (const i of items) {
    if (i.kind !== "arme") continue;
    const attaque = formatAttaque(i.degats, i.bonus);
    const etat = i.etat ?? "";
    const same = out.find((w) => w.name === i.name && w.attaque === attaque && w.etat === etat);
    if (same) same.count++;
    else out.push({ name: i.name, attaque, etat, count: 1 });
  }
  return out;
}
