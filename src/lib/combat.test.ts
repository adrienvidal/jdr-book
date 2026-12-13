import { describe, expect, test } from "vitest";
import { addCreatures, baseName, hurt, isFighting, moveTo, newFight, next, parseAttacks, remove, syncPcs } from "@/lib/combat";

const pcs = [
  { id: "a", name: "Alba", pv: 5, pvMax: 7 },
  { id: "b", name: "Boro", pv: 3, pvMax: null },
];
const loup = { name: "Loup", pv: 4, attaques: "Morsure (d6)" };
const names = (f: { list: { name: string }[] }) => f.list.map((c) => c.name);

describe("ordre de tour", () => {
  test("les PJ en tête, les créatures numérotées à la suite", () => {
    let f = addCreatures(newFight(pcs), loup, 2, 1);
    f = addCreatures(f, loup, 1, 2);
    expect(names(f)).toEqual(["Alba", "Boro", "Loup 1", "Loup 2", "Loup 3"]);
    expect(f.list[2]).toMatchObject({ pc: false, pv: 4, max: 4 });
    expect(new Set(f.list.map((c) => c.id)).size).toBe(5);
  });

  test("tour suivant : saute les créatures à 0 PV et compte les rounds", () => {
    let f = addCreatures(newFight(pcs), loup, 2, 1);
    f = hurt(f, f.list[2].id, -10);
    expect(f.list[2].pv).toBe(0);
    f = next(f); // Boro
    f = next(f); // Loup 1 out → Loup 2
    expect([f.list[f.turn].name, f.round]).toEqual(["Loup 2", 1]);
    f = next(f);
    expect([f.list[f.turn].name, f.round]).toEqual(["Alba", 2]);
  });

  test("le tour suit le combattant quand l'ordre change", () => {
    let f = next(addCreatures(newFight(pcs), loup, 1, 1)); // Boro
    f = moveTo(f, "b", 0);
    expect(names(f)).toEqual(["Boro", "Alba", "Loup 1"]);
    expect(f.list[f.turn].name).toBe("Boro");
    expect(moveTo(f, "b", 0)).toBe(f);
    expect(moveTo(f, "zz", 1)).toBe(f);
  });

  test("glisser une ligne plus bas : le tour reste sur son combattant", () => {
    let f = next(addCreatures(newFight(pcs), loup, 1, 1)); // Boro
    f = moveTo(f, "b", 2);
    expect(names(f)).toEqual(["Alba", "Loup 1", "Boro"]);
    expect(f.list[f.turn].name).toBe("Boro");
    expect(names(moveTo(f, "a", 99))).toEqual(["Loup 1", "Boro", "Alba"]);
  });

  test("une créature garde le lien vers sa fiche du bestiaire", () => {
    const f = addCreatures(newFight(pcs), { ...loup, id: "e1" }, 2, 1);
    expect(f.list.slice(2).map((c) => c.entryId)).toEqual(["e1", "e1"]);
    expect(addCreatures(newFight([]), loup, 1, 1).list[0].entryId).toBeUndefined();
  });

  test("un combat est en cours dès qu'une créature est là", () => {
    expect(isFighting(newFight(pcs))).toBe(false);
    expect(isFighting(addCreatures(newFight(pcs), loup, 1, 1))).toBe(true);
  });

  test("le nom de base d'une créature numérotée", () => {
    expect(baseName("Squelette 12")).toBe("Squelette");
    expect(baseName("Onyx")).toBe("Onyx");
  });

  test("les PV d'un PJ viennent de sa fiche, pas des boutons", () => {
    let f = hurt(newFight(pcs), "a", -2);
    expect(f.list[0].pv).toBe(5);
    f = syncPcs(addCreatures(f, loup, 1, 1), [{ ...pcs[0], pv: 2 }, pcs[1], { id: "c", name: "Cid", pv: 6, pvMax: 6 }]);
    expect(names(f)).toEqual(["Alba", "Boro", "Cid", "Loup 1"]);
    expect(f.list[0].pv).toBe(2);
    expect(names(syncPcs(f, [pcs[1]]))).toEqual(["Boro", "Loup 1"]);
  });

  test("retirer le combattant dont c'est le tour passe la main au suivant", () => {
    let f = next(addCreatures(newFight(pcs), loup, 1, 1)); // Boro
    f = remove(f, "b");
    expect(f.list[f.turn].name).toBe("Loup 1");
  });

  test("tous hors combat : le tour ne boucle pas", () => {
    const f = { list: [{ id: "x", name: "Loup 1", pc: false, pv: 0, max: 4, attaques: "" }], turn: 0, round: 1 };
    expect(next(f)).toBe(f);
  });

  test("« ou » sépare deux attaques", () => {
    expect(parseAttacks("Épée rouillée (d6) ou arc (d6)").map((a) => a.label)).toEqual(["Épée rouillée (d6)", "arc (d6)"]);
  });

  test("les attaques se lisent avec leur dé", () => {
    expect(parseAttacks("Morsure (d6), Griffes D8; Hurlement")).toEqual([
      { label: "Morsure (d6)", die: 6 },
      { label: "Griffes D8", die: 8 },
      { label: "Hurlement", die: null },
    ]);
  });
});
