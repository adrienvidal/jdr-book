import { describe, expect, test } from "vitest";
import { LOCAL_IGNORED_FIELDS, assertTargetEmpty, assertTargetNotSupabase, diffRows, withoutOwners } from "./migrate-lib";

const char = (over: Record<string, unknown> = {}) => ({
  id: "c1",
  name: "Coltar",
  pv: 3,
  imageUrl: "https://a.example/portraits/coltar.png",
  updatedAt: new Date("2026-11-01T10:00:00.123Z"),
  ...over,
});

describe("diffRows", () => {
  test("diffRows ne signale rien pour deux copies identiques", () => {
    // Distinct Date instances with the same instant must match.
    expect(diffRows("Character", [char()], [char({ updatedAt: new Date("2026-11-01T10:00:00.123Z") })], [])).toEqual([]);
  });

  test("diffRows signale un objet manquant", () => {
    const source = [{ id: "i1", name: "Corde" }, { id: "i2", name: "Torche" }];
    const target = [{ id: "i1", name: "Corde" }];
    expect(diffRows("Item", source, target, [])).toContain("Item i2 absent de la cible");
  });

  test("diffRows signale un objet en trop", () => {
    const messages = diffRows("Item", [], [{ id: "i9", name: "Intrus" }], []);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("Item i9");
  });

  test("diffRows signale un champ modifié", () => {
    const messages = diffRows("Character", [char()], [char({ pv: 4 })], []);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("Character c1.pv");
  });

  test("diffRows signale une date modifiée", () => {
    const messages = diffRows("Character", [char()], [char({ updatedAt: new Date("2026-11-01T10:00:00.124Z") })], []);
    expect(messages[0]).toContain("Character c1.updatedAt");
  });

  test("diffRows signale un champ absent de la cible", () => {
    const { pv: _pv, ...withoutPv } = char();
    expect(diffRows("Character", [char()], [withoutPv], [])[0]).toContain("Character c1.pv");
  });

  test("une colonne absente de la source doit rester vide dans la cible", () => {
    // Target-only column (e.g. Character.userId added after the source schema): null is the expected default.
    expect(diffRows("Character", [char()], [char({ userId: null })], [])).toEqual([]);
    const messages = diffRows("Character", [char()], [char({ userId: "u1" })], []);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("Character c1.userId");
  });

  test("diffRows ignore les champs demandés", () => {
    expect(diffRows("Character", [char()], [char({ imageUrl: "https://r2.example/portraits/coltar.png" })], ["imageUrl"])).toEqual([]);
  });
});

describe("assertTargetEmpty", () => {
  test("assertTargetEmpty refuse une cible non vide", () => {
    expect(() => assertTargetEmpty({ Campaign: 0, Character: 4, Item: 0, Note: 0 })).toThrow("Neon n'est pas vide : Character=4");
  });

  test("assertTargetEmpty accepte une cible vide", () => {
    expect(() => assertTargetEmpty({ Campaign: 0, Character: 0, Item: 0, Note: 0 })).not.toThrow();
  });
});

describe("assertTargetNotSupabase", () => {
  test("une cible Supabase est refusée", () => {
    expect(() => assertTargetNotSupabase("postgresql://u:p@aws-0-eu-west-3.pooler.supabase.com:6543/postgres")).toThrow(
      "La cible ne peut pas être Supabase",
    );
  });

  test("une cible Neon ou locale est acceptée", () => {
    expect(() => assertTargetNotSupabase("postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/neondb")).not.toThrow();
    expect(() => assertTargetNotSupabase("postgresql://jdr:jdr@localhost:5433/jdr")).not.toThrow();
  });
});

describe("withoutOwners (copie locale)", () => {
  test("les fiches arrivent sans joueur : les comptes ne sont pas copiés", () => {
    const rows = [
      { id: "c1", name: "A", userId: "u1" },
      { id: "c2", name: "B", userId: null },
      { id: "c3", name: "C" },
    ];
    expect(withoutOwners(rows)).toEqual([
      { id: "c1", name: "A", userId: null },
      { id: "c2", name: "B", userId: null },
      { id: "c3", name: "C", userId: null },
    ]);
    expect(rows[0].userId).toBe("u1");
  });

  test("le contrôle local ignore userId, et lui seul", () => {
    expect(LOCAL_IGNORED_FIELDS).toEqual(["userId"]);
    const source = [{ id: "c1", name: "A", userId: "u1" }];
    const target = [{ id: "c1", name: "A", userId: null }];
    expect(diffRows("Character", source, target, LOCAL_IGNORED_FIELDS)).toEqual([]);
    expect(diffRows("Character", source, target, [])).toHaveLength(1);
  });
});
