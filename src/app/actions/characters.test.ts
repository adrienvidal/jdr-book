import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
// A fake session over real users: the real getViewer and guards run against the local base
vi.mock("next/headers", async () => (await import("@/test/viewer-session")).sessionMocks().headers);
vi.mock("@/lib/better-auth", async () => (await import("@/test/viewer-session")).sessionMocks().betterAuth);

import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/viewer";
import { cleanUsers, makeUser, signIn } from "@/test/viewer-session";
import {
  addItem,
  createCharacter,
  createCharacterForm,
  deleteCharacter,
  deleteItem,
  getCharacter,
  listCharacters,
  updateCharacter,
  updateItem,
} from "@/app/actions/characters";
import { createNote, deleteNote, listNotes, updateNote } from "@/app/actions/notes";
import { getCampaign, updateCampaignTitle } from "@/app/actions/campaign";
import { uploadMjPortrait, uploadPortrait } from "@/app/actions/upload";

const DENIED = "Accès refusé";
const created: string[] = [];
let mj: string;
let alice: string;
let bob: string;

// Snapshot of the real data: a guard regression must not leave a note, a character or a campaign change behind
let snapshot: { notes: string[]; characters: string[]; campaign: { mjTitle: string; mjImageUrl: string | null } | null };

beforeAll(async () => {
  snapshot = {
    notes: (await prisma.note.findMany({ select: { id: true } })).map((n) => n.id),
    characters: (await prisma.character.findMany({ select: { id: true } })).map((c) => c.id),
    campaign: await prisma.campaign.findUnique({ where: { id: "main" }, select: { mjTitle: true, mjImageUrl: true } }),
  };
  mj = await makeUser("mj", "mj");
  alice = await makeUser("alice", "joueur");
  bob = await makeUser("bob", "joueur");
});

beforeEach(() => signIn(mj));

afterAll(async () => {
  await prisma.character.deleteMany({ where: { id: { in: created } } });
  await prisma.character.deleteMany({ where: { id: { notIn: snapshot.characters } } });
  await prisma.note.deleteMany({ where: { id: { notIn: snapshot.notes } } });
  if (snapshot.campaign) await prisma.campaign.update({ where: { id: "main" }, data: snapshot.campaign });
  else await prisma.campaign.deleteMany({ where: { id: "main" } });
  await cleanUsers();
  await prisma.$disconnect();
});

async function create(name: string): Promise<string> {
  const id = await createCharacter(name);
  created.push(id);
  return id;
}

test("cycle de vie d'un personnage", async () => {
  const id = await create("Bran");
  await updateCharacter(id, { force: 12, pv: 4, pvMax: 4 });
  await addItem(id, { name: "épée", slots: 1, kind: "arme", degats: "d6", bonus: 2 });
  const c = await getCharacter(id);
  expect(c?.name).toBe("Bran");
  expect(c?.force).toBe(12);
  expect(c?.items).toHaveLength(1);
  expect(c?.items[0].bonus).toBe(2);
  await deleteCharacter(id);
  expect(await getCharacter(id)).toBeNull();
});

test("état d'un objet et PV max : valeurs permises seulement", async () => {
  const id = await create("Cassandre");
  await addItem(id, { name: "épée", slots: 1, kind: "arme" });
  const item = await prisma.item.findFirstOrThrow({ where: { characterId: id } });
  await updateItem(item.id, { etat: "cassee" });
  expect((await prisma.item.findUniqueOrThrow({ where: { id: item.id } })).etat).toBe("cassee");
  await expect(updateItem(item.id, { etat: "brisee" })).rejects.toThrow();
  await updateCharacter(id, { pvMax: 7 });
  await updateCharacter(id, { pvMax: null });
  expect((await prisma.character.findUniqueOrThrow({ where: { id } })).pvMax).toBeNull();
  await expect(updateCharacter(id, { pvMax: 0 })).rejects.toThrow();
  await expect(updateCharacter(id, { pvMax: "9" })).rejects.toThrow();
});

describe("rôles", () => {
  let aliceChar: string;
  let bobChar: string;
  let bobItem: string;

  beforeAll(async () => {
    signIn(alice);
    aliceChar = await create("Alba");
    signIn(bob);
    bobChar = await create("Boro");
    await addItem(bobChar, { name: "corde", slots: 1, kind: "equipement" });
    bobItem = (await prisma.item.findFirstOrThrow({ where: { characterId: bobChar } })).id;
  });

  test("le MJ crée une fiche sans propriétaire", async () => {
    const id = await create("Sans maître");
    expect((await prisma.character.findUniqueOrThrow({ where: { id } })).userId).toBeNull();
  });

  test("une fiche créée par un joueur lui appartient", async () => {
    expect((await prisma.character.findUniqueOrThrow({ where: { id: aliceChar } })).userId).toBe(alice);
    signIn(alice);
    await expect(create("Seconde")).rejects.toThrow(DENIED);
    await expect(createCharacterForm(form("Seconde"))).rejects.toThrow(DENIED);
  });

  test("un joueur modifie sa fiche et ses objets", async () => {
    signIn(alice);
    await updateCharacter(aliceChar, { force: 7 });
    await addItem(aliceChar, { name: "lanterne", slots: 1, kind: "equipement" });
    const item = await prisma.item.findFirstOrThrow({ where: { characterId: aliceChar } });
    await updateItem(item.id, { name: "lanterne sourde" });
    await deleteItem(item.id);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: aliceChar } })).force).toBe(7);
  });

  test("un joueur lit toutes les fiches", async () => {
    signIn(alice);
    expect((await getCharacter(bobChar))?.name).toBe("Boro");
    expect((await listCharacters()).map((c) => c.id)).toContain(bobChar);
  });

  test("les notes et l'histoire d'une fiche restent à son joueur et au MJ", async () => {
    const secret = { notes: "n", passe: "p", traits: "t", liens: "l", presages: "s" };
    await prisma.character.update({ where: { id: bobChar }, data: secret });
    const privateOf = (c: Record<string, unknown> | null | undefined) =>
      c && { notes: c.notes, passe: c.passe, traits: c.traits, liens: c.liens, presages: c.presages };
    const hidden = { notes: "", passe: "", traits: "", liens: "", presages: "" };

    signIn(alice);
    expect(privateOf(await getCharacter(bobChar))).toEqual(hidden);
    expect(privateOf((await listCharacters()).find((c) => c.id === bobChar))).toEqual(hidden);
    signIn(bob);
    expect(privateOf(await getCharacter(bobChar))).toEqual(secret);
    expect(privateOf((await listCharacters()).find((c) => c.id === bobChar))).toEqual(secret);
    signIn(mj);
    expect(privateOf(await getCharacter(bobChar))).toEqual(secret);
    expect(privateOf((await listCharacters()).find((c) => c.id === bobChar))).toEqual(secret);
  });

  test("un joueur ne modifie pas la fiche d'un autre", async () => {
    signIn(alice);
    await expect(updateCharacter(bobChar, { name: "Volé" })).rejects.toThrow(DENIED);
    await expect(uploadPortrait(bobChar, new FormData())).rejects.toThrow(DENIED);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: bobChar } })).name).toBe("Boro");
  });

  test("un joueur ne touche pas l'objet d'un autre", async () => {
    signIn(alice);
    await expect(updateItem(bobItem, { name: "volée" })).rejects.toThrow(DENIED);
    await expect(deleteItem(bobItem)).rejects.toThrow(DENIED);
    await expect(addItem(bobChar, { name: "piège", slots: 1, kind: "equipement" })).rejects.toThrow(DENIED);
    expect((await prisma.item.findUniqueOrThrow({ where: { id: bobItem } })).name).toBe("corde");
    expect(await prisma.item.count({ where: { characterId: bobChar } })).toBe(1);
  });

  test("un joueur ne déplace pas un objet ni sa fiche vers un autre", async () => {
    signIn(alice);
    await addItem(aliceChar, { name: "dague", slots: 1, kind: "arme", characterId: bobChar } as never);
    const dague = await prisma.item.findFirstOrThrow({ where: { name: "dague", characterId: { in: [aliceChar, bobChar] } } });
    expect(dague.characterId).toBe(aliceChar);
    await updateItem(dague.id, { characterId: bobChar } as never);
    expect((await prisma.item.findUniqueOrThrow({ where: { id: dague.id } })).characterId).toBe(aliceChar);
    await updateCharacter(aliceChar, { userId: bob });
    expect((await prisma.character.findUniqueOrThrow({ where: { id: aliceChar } })).userId).toBe(alice);
    await deleteItem(dague.id);
  });

  test("un joueur ne supprime aucune fiche", async () => {
    signIn(alice);
    await expect(deleteCharacter(aliceChar)).rejects.toThrow(DENIED);
    await expect(deleteCharacter(bobChar)).rejects.toThrow(DENIED);
    expect(await prisma.character.count({ where: { id: { in: [aliceChar, bobChar] } } })).toBe(2);
  });

  test("un joueur n'écrit pas de note MJ ni de réglage de campagne", async () => {
    signIn(alice);
    await expect(createNote()).rejects.toThrow(DENIED);
    await expect(listNotes()).rejects.toThrow(DENIED);
    await expect(updateNote("x", { title: "t" })).rejects.toThrow(DENIED);
    await expect(deleteNote("x")).rejects.toThrow(DENIED);
    await expect(updateCampaignTitle("Usurpateur")).rejects.toThrow(DENIED);
    await expect(uploadMjPortrait(new FormData())).rejects.toThrow(DENIED);
    expect(await prisma.note.count({ where: { id: { notIn: snapshot.notes } } })).toBe(0);
    expect((await getCampaign()).mjTitle).not.toBe("Usurpateur");
  });

  test("après suppression par le MJ, le joueur recrée une fiche, et une seule", async () => {
    await deleteCharacter(bobChar);
    signIn(bob);
    const again = await create("Boro II");
    expect((await prisma.character.findUniqueOrThrow({ where: { id: again } })).userId).toBe(bob);
    await expect(create("Boro III")).rejects.toThrow(DENIED);
  });

  test("deux créations simultanées : une seule fiche", async () => {
    const carl = await makeUser("carl", "joueur");
    signIn(carl);
    const results = await Promise.allSettled([createCharacter("C1"), createCharacter("C2")]);
    for (const r of results) if (r.status === "fulfilled") created.push(r.value);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason.message).toBe(DENIED);
    expect(await prisma.character.count({ where: { userId: carl } })).toBe(1);
  });

  test("un rôle inconnu compte comme joueur", async () => {
    const odd = await makeUser("odd", "admin");
    signIn(odd);
    expect((await getViewer())?.role).toBe("joueur");
    await expect(deleteCharacter(aliceChar)).rejects.toThrow(DENIED);
  });

  test("un compte révoqué, cookie encore valide : tout est refusé", async () => {
    const gone = await makeUser("gone", "mj");
    signIn(gone);
    expect((await getViewer())?.role).toBe("mj");
    await prisma.user.delete({ where: { id: gone } });
    expect(await getViewer()).toBeNull();
    await expect(listCharacters()).rejects.toThrow(DENIED);
    await expect(createNote()).rejects.toThrow(DENIED);
  });

  test("sans session, tout est refusé", async () => {
    signIn(null);
    expect(await getViewer()).toBeNull();
    const calls: Array<() => Promise<unknown>> = [
      () => listCharacters(),
      () => getCharacter(aliceChar),
      () => createCharacter("Intrus"),
      () => createCharacterForm(form("Intrus")),
      () => updateCharacter(aliceChar, { name: "Intrus" }),
      () => deleteCharacter(aliceChar),
      () => addItem(aliceChar, { name: "x", slots: 1, kind: "equipement" }),
      () => updateItem(bobItem, { name: "x" }),
      () => deleteItem(bobItem),
      () => listNotes(),
      () => createNote(),
      () => updateNote("x", {}),
      () => deleteNote("x"),
      () => getCampaign(),
      () => updateCampaignTitle("x"),
      () => uploadPortrait(aliceChar, new FormData()),
      () => uploadMjPortrait(new FormData()),
    ];
    for (const call of calls) await expect(call()).rejects.toThrow(DENIED);
    expect(await prisma.note.count({ where: { id: { notIn: snapshot.notes } } })).toBe(0);
    expect(await prisma.character.count({ where: { name: "Intrus" } })).toBe(0);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: aliceChar } })).name).toBe("Alba");
  });
});

function form(name: string): FormData {
  const f = new FormData();
  f.set("characterName", name);
  return f;
}
