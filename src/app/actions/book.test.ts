import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("next/headers", async () => (await import("@/test/viewer-session")).sessionMocks().headers);
vi.mock("@/lib/better-auth", async () => (await import("@/test/viewer-session")).sessionMocks().betterAuth);

import { prisma } from "@/lib/prisma";
import { cleanUsers, makeUser, signIn } from "@/test/viewer-session";
import { createBookEntry, deleteBookEntry, giveBookEntry, listBook, updateBookEntry } from "@/app/actions/book";

let mj: string;
let joueur: string;
let pj: string;
const entries: string[] = [];

beforeAll(async () => {
  mj = await makeUser("mj", "mj");
  joueur = await makeUser("joueur", "joueur");
  pj = (await prisma.character.create({ data: { name: "Brune" } })).id;
});
beforeEach(() => signIn(mj));
afterAll(async () => {
  await prisma.bookEntry.deleteMany({ where: { id: { in: entries } } });
  await prisma.character.delete({ where: { id: pj } });
  await cleanUsers();
  await prisma.$disconnect();
});

async function entry(category: "potion" | "sort" | "objet" | "creature", name: string, more = {}) {
  const id = await createBookEntry({ category, name, description: `desc ${name}`, ...more });
  entries.push(id);
  return id;
}
const items = () => prisma.item.findMany({ where: { characterId: pj }, orderBy: { id: "asc" } });

describe("le livre du MJ", () => {
  test("un joueur ne lit ni n'écrit le livre", async () => {
    const id = await entry("potion", "Soin");
    signIn(joueur);
    await expect(listBook()).rejects.toThrow();
    await expect(createBookEntry({ category: "sort", name: "Feu" })).rejects.toThrow();
    await expect(updateBookEntry(id, { name: "X" })).rejects.toThrow();
    await expect(deleteBookEntry(id)).rejects.toThrow();
    await expect(giveBookEntry(id, pj)).rejects.toThrow();
  });

  test("le nom est obligatoire, la catégorie connue, les nombres positifs", async () => {
    await expect(createBookEntry({ category: "sort", name: "  " })).rejects.toThrow();
    await expect(createBookEntry({ category: "arme" as "sort", name: "Hache" })).rejects.toThrow();
    await expect(createBookEntry({ category: "creature", name: "Loup", pv: -1 })).rejects.toThrow();
    const id = await entry("creature", " Loup ", { pv: 4, armure: 1, attaques: "Morsure d6" });
    const e = await prisma.bookEntry.findUniqueOrThrow({ where: { id } });
    expect([e.name, e.pv, e.attaques]).toEqual(["Loup", 4, "Morsure d6"]);
  });

  test("donner une potion : nouvelle à 1, puis +1 si le PJ l'a déjà", async () => {
    const id = await entry("potion", "Potion de vigueur");
    expect((await giveBookEntry(id, pj)).ok).toBe(true);
    await giveBookEntry(id, pj);
    const potions = (await items()).filter((i) => i.name === "Potion de vigueur");
    expect(potions).toHaveLength(1);
    expect([potions[0].kind, potions[0].slots, potions[0].uses, potions[0].description]).toEqual(["potion", 0, 2, "desc Potion de vigueur"]);
  });

  test("donner un sort : un grimoire d'une ligne ; un objet : un équipement d'une ligne", async () => {
    await giveBookEntry(await entry("sort", "Boule de feu"), pj);
    await giveBookEntry(await entry("objet", "Corde"), pj);
    const all = await items();
    expect(all.find((i) => i.name === "Boule de feu")).toMatchObject({ kind: "grimoire", slots: 1 });
    expect(all.find((i) => i.name === "Corde")).toMatchObject({ kind: "equipement", slots: 1 });
  });

  test("refusé quand le PJ n'a plus de ligne libre, mais une potion passe encore", async () => {
    await prisma.character.update({ where: { id: pj }, data: { fatigue: 10 } });
    const r = await giveBookEntry(await entry("objet", "Lanterne"), pj);
    expect(r).toEqual({ ok: false, message: "Brune n'a plus de ligne libre : rien n'a été donné." });
    expect((await items()).some((i) => i.name === "Lanterne")).toBe(false);
    expect((await giveBookEntry(await entry("potion", "Antidote"), pj)).ok).toBe(true);
    await prisma.character.update({ where: { id: pj }, data: { fatigue: 0 } });
  });

  test("une créature ne se donne pas", async () => {
    expect((await giveBookEntry(await entry("creature", "Gobelin"), pj)).ok).toBe(false);
  });
});
