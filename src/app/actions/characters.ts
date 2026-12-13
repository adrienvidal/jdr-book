"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canCreateCharacter, hidePrivateFields, isMj } from "@/lib/permissions";
import { isEtat } from "@/lib/inventory";
import { DENIED, requireCharacterAccess, requireItemAccess, requireMj, requireViewer } from "@/lib/viewer";

export type ItemInput = {
  name: string;
  slots: number;
  kind: string;
  degats?: string | null;
  bonus?: number;
  armorValue?: number | null;
  uses?: number | null;
  description?: string;
  etat?: string;
};

// Only the fields of an item: a caller cannot move it to another character, nor choose its id
const ITEM_FIELDS = ["name", "slots", "kind", "degats", "bonus", "armorValue", "uses", "description", "etat"] as const;
function itemFields(data: Partial<ItemInput>): Partial<ItemInput> {
  if ("etat" in data && !isEtat(data.etat)) throw new Error("État inconnu");
  return Object.fromEntries(ITEM_FIELDS.filter((k) => k in data).map((k) => [k, data[k]]));
}

// PV max is optional ("?" until the player sets it), and at least 1 when set
function checkPvMax(data: Record<string, unknown>) {
  if (!("pvMax" in data)) return;
  const v = data.pvMax;
  if (v !== null && !(Number.isInteger(v) && (v as number) >= 1)) throw new Error("PV max invalide");
}

// Who owns a character is set at creation or by the MJ, never through a field edit
const LOCKED_CHARACTER_FIELDS = ["id", "userId", "user", "items", "createdAt", "updatedAt"];

export async function listCharacters() {
  const viewer = await requireViewer();
  const all = await prisma.character.findMany({ orderBy: { name: "asc" }, include: { items: { orderBy: { id: "asc" } } } });
  return all.map((c) => hidePrivateFields(viewer, c));
}

// L'ordre des objets détermine leur ligne d'inventaire (1 à 10), donc il ne peut
// pas être laissé au hasard du moteur : `id` est un cuid, monotone à la création,
// ce qui donne un ordre stable et chronologique sans colonne supplémentaire.
export async function getCharacter(id: string) {
  const viewer = await requireViewer();
  const c = await prisma.character.findUnique({
    where: { id },
    include: { items: { orderBy: { id: "asc" } } },
  });
  return c && hidePrivateFields(viewer, c);
}

// A player gets the character as his own, once; the MJ creates characters without owner
export async function createCharacter(name: string): Promise<string> {
  const viewer = await requireViewer();
  if (!canCreateCharacter(viewer)) throw new Error(DENIED);
  const userId = isMj(viewer) ? null : viewer.userId;
  const c = await prisma.character
    .create({ data: { name: name || "Sans nom", userId } })
    .catch((e: unknown) => {
      // Two creations at once: the unique index on userId keeps one, the other is refused
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new Error(DENIED);
      throw e;
    });
  revalidatePath("/table");
  revalidatePath("/mj");
  return c.id;
}

export async function createCharacterForm(formData: FormData): Promise<void> {
  // `characterName` et non `name` : les gestionnaires de mots de passe
  // proposent « Contact Info » sur tout champ nommé `name`.
  const id = await createCharacter(String(formData.get("characterName") ?? ""));
  redirect(`/character/${id}`);
}

export async function updateCharacter(id: string, data: Record<string, unknown>): Promise<void> {
  await requireCharacterAccess(id);
  checkPvMax(data);
  const fields = Object.fromEntries(Object.entries(data).filter(([k]) => !LOCKED_CHARACTER_FIELDS.includes(k)));
  await prisma.character.update({ where: { id }, data: fields });
  revalidatePath(`/character/${id}`);
  revalidatePath("/table");
  revalidatePath("/mj");
}

export async function deleteCharacter(id: string): Promise<void> {
  await requireMj();
  await prisma.character.delete({ where: { id } });
  revalidatePath("/table");
  revalidatePath("/mj");
}

export async function addItem(characterId: string, data: ItemInput): Promise<void> {
  await requireCharacterAccess(characterId);
  await prisma.item.create({ data: { ...itemFields(data), name: data.name, characterId } });
  revalidatePath(`/character/${characterId}`);
  revalidatePath("/mj"); // slots, potions et rations y sont comptés
}

export async function updateItem(id: string, data: Partial<ItemInput>): Promise<void> {
  await requireItemAccess(id);
  const item = await prisma.item.update({ where: { id }, data: itemFields(data) });
  revalidatePath(`/character/${item.characterId}`);
  revalidatePath("/mj");
}

export async function deleteItem(id: string): Promise<void> {
  await requireItemAccess(id);
  const item = await prisma.item.delete({ where: { id } });
  revalidatePath(`/character/${item.characterId}`);
  revalidatePath("/mj");
}
