"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { BOOK_CATEGORIES, type BookCategory } from "@/lib/book";
import { freeSlots } from "@/lib/inventory";
import { requireMj } from "@/lib/viewer";


export type BookInput = {
  category: BookCategory;
  name: string;
  description?: string;
  pv?: number | null;
  armure?: number | null;
  force?: number | null;
  dex?: number | null;
  vol?: number | null;
  attaques?: string;
  critique?: string;
};

const NUM_FIELDS = ["pv", "armure", "force", "dex", "vol"] as const;
const TEXT_FIELDS = ["description", "attaques", "critique"] as const;

// Only known fields, checked: the name is the one required field
function clean(data: Partial<BookInput>): Partial<BookInput> {
  const out: Record<string, unknown> = {};
  if ("category" in data) {
    if (!BOOK_CATEGORIES.includes(data.category as BookCategory)) throw new Error("Catégorie inconnue");
    out.category = data.category;
  }
  if ("name" in data) {
    const name = String(data.name ?? "").trim();
    if (!name) throw new Error("Le nom est obligatoire");
    out.name = name;
  }
  for (const k of TEXT_FIELDS) if (k in data) out[k] = String(data[k] ?? "");
  for (const k of NUM_FIELDS)
    if (k in data) {
      const v = data[k];
      if (v !== null && !(Number.isInteger(v) && (v as number) >= 0)) throw new Error(`${k} invalide`);
      out[k] = v;
    }
  return out;
}

export async function listBook() {
  await requireMj();
  return prisma.bookEntry.findMany({ orderBy: { name: "asc" } });
}

export async function createBookEntry(data: BookInput): Promise<string> {
  await requireMj();
  const fields = clean(data);
  if (!fields.category || !fields.name) throw new Error("Catégorie et nom obligatoires");
  const entry = await prisma.bookEntry.create({ data: fields as BookInput });
  revalidatePath("/mj/livre");
  return entry.id;
}

export async function updateBookEntry(id: string, data: Partial<BookInput>): Promise<void> {
  await requireMj();
  await prisma.bookEntry.update({ where: { id }, data: clean(data) });
  revalidatePath("/mj/livre");
}

export async function deleteBookEntry(id: string): Promise<void> {
  await requireMj();
  await prisma.bookEntry.delete({ where: { id } });
  revalidatePath("/mj/livre");
}

export type GiveResult = { ok: true; message: string } | { ok: false; message: string };

/**
 * Gives a book entry to a character. A potion already carried gains one dose;
 * otherwise a potion at 1. A spell becomes a one-line grimoire, an item a
 * one-line piece of equipment, refused when no line is free.
 * Returns a message instead of throwing: a production build hides thrown messages.
 */
export async function giveBookEntry(entryId: string, characterId: string): Promise<GiveResult> {
  await requireMj();
  const entry = await prisma.bookEntry.findUniqueOrThrow({ where: { id: entryId } });
  const pj = await prisma.character.findUniqueOrThrow({ where: { id: characterId }, include: { items: true } });

  if (entry.category === "creature") return { ok: false, message: "Une créature ne se donne pas" };

  if (entry.category === "potion") {
    const same = pj.items.find((i) => i.kind === "potion" && i.name.trim().toLowerCase() === entry.name.trim().toLowerCase());
    if (same) {
      const uses = (same.uses ?? 1) + 1;
      await prisma.item.update({ where: { id: same.id }, data: { uses } });
      refreshPages(characterId);
      return { ok: true, message: `${pj.name} avait déjà « ${same.name} » : quantité passée à ${uses}.` };
    }
    await prisma.item.create({
      data: { characterId, name: entry.name, kind: "potion", slots: 0, uses: 1, description: entry.description },
    });
    refreshPages(characterId);
    return { ok: true, message: `« ${entry.name} » est dans les potions de ${pj.name}.` };
  }

  if (freeSlots(pj.items, pj.fatigue) < 1) return { ok: false, message: `${pj.name} n'a plus de ligne libre : rien n'a été donné.` };
  await prisma.item.create({
    data: {
      characterId,
      name: entry.name,
      kind: entry.category === "sort" ? "grimoire" : "equipement",
      slots: 1,
      description: entry.description,
    },
  });
  refreshPages(characterId);
  return { ok: true, message: `« ${entry.name} » est dans l'inventaire de ${pj.name}.` };
}

// The sheet and the MJ page show the new item
function refreshPages(characterId: string) {
  revalidatePath(`/character/${characterId}`);
  revalidatePath("/mj");
}

