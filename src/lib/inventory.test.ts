import { expect, test } from "vitest";
import {
  freeSlots,
  inventoryLines,
  isFull,
  maxFatigue,
  effectivePv,
  pettyItems,
  slottedItems,
  usedSlots,
  MAX_SLOTS,
  formatAttaque,
  potionItems,
  totalPotions,
  totalRepas,
  isRationName,
  weaponSummary,
  isEtat,
} from "@/lib/inventory";

const items = [
  { slots: 0, name: "dague de poche" },
  { slots: 1, name: "épée" },
  { slots: 2, name: "armure lourde" },
];

test("usedSlots somme les slots + la fatigue", () => {
  expect(usedSlots(items, 0)).toBe(3);
  expect(usedSlots(items, 2)).toBe(5);
});

test("séparation petits objets / inventaire", () => {
  expect(pettyItems(items).map((i) => i.name)).toEqual(["dague de poche"]);
  expect(slottedItems(items).map((i) => i.name)).toEqual(["épée", "armure lourde"]);
});

// ── La règle du SRD : l'inventaire PLEIN (10/10) réduit à 0 PV. La sanction
// tombe À dix, pas au-delà — et au-delà est de toute façon impossible, un PJ
// ne pouvant pas porter plus que ses dix emplacements.
test("isFull se déclenche à 10 pile, pas à 11", () => {
  expect(MAX_SLOTS).toBe(10);
  expect(isFull(items, 6)).toBe(false); // 3 + 6 = 9
  expect(isFull(items, 7)).toBe(true); // 3 + 7 = 10
});

test("freeSlots et maxFatigue tiennent compte des objets encombrants", () => {
  expect(freeSlots(items, 0)).toBe(7); // 10 − 3 (l'armure lourde en prend 2)
  expect(freeSlots(items, 7)).toBe(0);
  expect(maxFatigue(items)).toBe(7); // la fatigue peut occuper tout ce qui reste
  expect(maxFatigue([{ slots: 2 }, { slots: 2 }, { slots: 2 }, { slots: 2 }, { slots: 2 }])).toBe(0);
});

test("effectivePv tombe à 0 quand l'inventaire est plein", () => {
  expect(effectivePv(4, items, 6)).toBe(4);
  expect(effectivePv(4, items, 7)).toBe(0);
});

// ── Les dix lignes numérotées de la fiche papier : les objets se rangent
// depuis le haut, la fatigue mange les lignes depuis le bas.
test("inventoryLines rend toujours dix lignes", () => {
  expect(inventoryLines([], 0)).toHaveLength(MAX_SLOTS);
  expect(inventoryLines(items, 7)).toHaveLength(MAX_SLOTS);
});

test("inventoryLines range les objets depuis le haut, un encombrant sur deux lignes", () => {
  const lines = inventoryLines(items, 0);
  expect(lines[0]).toMatchObject({ kind: "item", item: { name: "épée" } });
  expect(lines[1]).toMatchObject({ kind: "item", item: { name: "armure lourde" } });
  expect(lines[2]).toMatchObject({ kind: "span", item: { name: "armure lourde" } });
  expect(lines[3].kind).toBe("free");
  // le petit objet n'occupe aucune ligne
  expect(lines.some((l) => "item" in l && l.item?.name === "dague de poche")).toBe(false);
});

test("inventoryLines fait remplir la fatigue par la fin", () => {
  const lines = inventoryLines(items, 2);
  expect(lines[9].kind).toBe("fat");
  expect(lines[8].kind).toBe("fat");
  expect(lines[7].kind).toBe("free");
});

test("inventoryLines : à 10/10 il ne reste aucune ligne libre", () => {
  const lines = inventoryLines(items, 7);
  expect(lines.filter((l) => l.kind === "free")).toHaveLength(0);
  expect(lines.filter((l) => l.kind === "fat")).toHaveLength(7);
});

test("inventoryLines ne laisse jamais la fatigue écraser un objet", () => {
  // 3 emplacements d'objets, on demande 20 fatigues : elle s'arrête aux 7 libres.
  const lines = inventoryLines(items, 20);
  expect(lines.filter((l) => l.kind === "fat")).toHaveLength(7);
  expect(lines[0]).toMatchObject({ kind: "item", item: { name: "épée" } });
});

test("inventoryLines survit à des objets qui débordent des dix lignes", () => {
  const trop = Array.from({ length: 8 }, (_, i) => ({ slots: 2, name: `objet ${i}` }));
  const lines = inventoryLines(trop, 0);
  expect(lines).toHaveLength(MAX_SLOTS);
  expect(lines.every((l) => l.kind === "item" || l.kind === "span")).toBe(true);
});

test("inventoryLines numérote les lignes de 1 à 10", () => {
  expect(inventoryLines(items, 2).map((l) => l.line)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

// ── Potions, rations, bonus d'arme.
const sac = [
  { slots: 0, kind: "equipement", uses: null, name: "craie" },
  { slots: 0, kind: "potion", uses: 3, name: "potion de soin" },
  { slots: 0, kind: "potion", uses: null, name: "fiole vide" },
  { slots: 1, kind: "ration", uses: 2, name: "rations" },
  { slots: 1, kind: "ration", uses: 3, name: "rations" },
  { slots: 1, kind: "arme", uses: 5, name: "arc" },
];

test("une potion n'est ni un petit objet ni une ligne", () => {
  expect(pettyItems(sac).map((i) => i.name)).toEqual(["craie"]);
  expect(potionItems(sac).map((i) => i.name)).toEqual(["potion de soin", "fiole vide"]);
  expect(inventoryLines(sac, 0).some((l) => "item" in l && l.item.kind === "potion")).toBe(false);
});

test("totaux pour le MJ : quantités de potions, repas de rations", () => {
  expect(totalPotions(sac)).toBe(3); // uses null compte pour 0
  expect(totalRepas(sac)).toBe(5); // l'arc et ses 5 utilisations n'y sont pas
  expect(totalPotions([])).toBe(0);
});

test("formatAttaque colle le bonus au dé", () => {
  expect(formatAttaque("D8", 2)).toBe("D8+2");
  expect(formatAttaque("D6", -1)).toBe("D6−1");
  expect(formatAttaque("D8", 0)).toBe("D8");
  expect(formatAttaque(null, 2)).toBe("+2");
  expect(formatAttaque(null, 0)).toBe("");
});

test("un nom qui commence par « ration » désigne une ration", () => {
  expect(isRationName("Rations")).toBe(true);
  expect(isRationName("  ration de voyage")).toBe(true);
  expect(isRationName("Corde")).toBe(false);
  expect(isRationName("Décoration")).toBe(false);
});

// ── La ligne d'armes de la page MJ : les objets de type arme, doublons regroupés.
test("weaponSummary garde les armes et regroupe les doublons", () => {
  const items = [
    { name: "Hache", kind: "arme", degats: "D8", bonus: 2 },
    { name: "Corde", kind: "equipement", degats: null, bonus: 0 },
    { name: "Couteau lancé", kind: "arme", degats: "D4", bonus: 0 },
    { name: "Couteau lancé", kind: "arme", degats: "D4", bonus: 0 },
    { name: "Arc court", kind: "arme", degats: null, bonus: 0 },
  ];
  expect(weaponSummary(items)).toEqual([
    { name: "Hache", attaque: "D8+2", etat: "", count: 1 },
    { name: "Couteau lancé", attaque: "D4", etat: "", count: 2 },
    { name: "Arc court", attaque: "", etat: "", count: 1 },
  ]);
});

test("weaponSummary ne fusionne pas deux armes de même nom mais de dé différent", () => {
  const items = [
    { name: "Dague", kind: "arme", degats: "D4", bonus: 0 },
    { name: "Dague", kind: "arme", degats: "D4", bonus: 1 },
  ];
  expect(weaponSummary(items).map((w) => w.attaque)).toEqual(["D4", "D4+1"]);
});

test("weaponSummary garde l'état et ne fusionne pas une arme cassée avec une intacte", () => {
  const items = [
    { name: "Dague", kind: "arme", degats: "D4", bonus: 0, etat: "cassee" },
    { name: "Dague", kind: "arme", degats: "D4", bonus: 0, etat: "" },
  ];
  expect(weaponSummary(items).map((w) => [w.etat, w.count])).toEqual([["cassee", 1], ["", 1]]);
});

test("isEtat n'accepte que les trois états", () => {
  expect(["", "endommagee", "cassee"].every(isEtat)).toBe(true);
  expect(isEtat("brisee")).toBe(false);
  expect(isEtat(null)).toBe(false);
});
