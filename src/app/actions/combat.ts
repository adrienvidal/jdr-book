"use server";
import { prisma } from "@/lib/prisma";
import { requireMj } from "@/lib/viewer";

/** The characters' PV, read again every few seconds by the MJ's combat page. */
export async function combatPcs() {
  await requireMj();
  return prisma.character.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, pv: true, pvMax: true } });
}
