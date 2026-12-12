"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export type ItemInput = {
  name: string;
  slots: number;
  kind: string;
  degats?: string | null;
  bonus?: number;
  armorValue?: number | null;
  uses?: number | null;
  description?: string;
};

export async function listCharacters() {
  return prisma.character.findMany({ orderBy: { name: "asc" }, include: { items: true } });
}

// L'ordre des objets détermine leur ligne d'inventaire (1 à 10), donc il ne peut
// pas être laissé au hasard du moteur : `id` est un cuid, monotone à la création,
// ce qui donne un ordre stable et chronologique sans colonne supplémentaire.
export async function getCharacter(id: string) {
  return prisma.character.findUnique({
    where: { id },
    include: { items: { orderBy: { id: "asc" } } },
  });
}

export async function createCharacter(name: string): Promise<string> {
  const c = await prisma.character.create({ data: { name: name || "Sans nom" } });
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
  await prisma.character.update({ where: { id }, data });
  revalidatePath(`/character/${id}`);
  revalidatePath("/table");
  revalidatePath("/mj");
}

export async function deleteCharacter(id: string): Promise<void> {
  await prisma.character.delete({ where: { id } });
  revalidatePath("/table");
  revalidatePath("/mj");
}

export async function addItem(characterId: string, data: ItemInput): Promise<void> {
  await prisma.item.create({ data: { characterId, ...data } });
  revalidatePath(`/character/${characterId}`);
  revalidatePath("/mj"); // slots, potions et rations y sont comptés
}

export async function updateItem(id: string, data: Partial<ItemInput>): Promise<void> {
  const item = await prisma.item.update({ where: { id }, data });
  revalidatePath(`/character/${item.characterId}`);
  revalidatePath("/mj");
}

export async function deleteItem(id: string): Promise<void> {
  const item = await prisma.item.delete({ where: { id } });
  revalidatePath(`/character/${item.characterId}`);
  revalidatePath("/mj");
}
