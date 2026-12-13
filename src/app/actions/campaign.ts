"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireMj, requireViewer } from "@/lib/viewer";

const ID = "main";

// Singleton de campagne : renvoie l'enregistrement, le crée au besoin. Lisible par tout viewer connecté.
export async function getCampaign() {
  await requireViewer();
  return prisma.campaign.upsert({ where: { id: ID }, update: {}, create: { id: ID } });
}

// Titre affiché sur le hero MJ et la card MJ de l'accueil (éditable comme un nom de perso).
export async function updateCampaignTitle(title: string): Promise<void> {
  await requireMj();
  await prisma.campaign.upsert({
    where: { id: ID },
    update: { mjTitle: title },
    create: { id: ID, mjTitle: title },
  });
  revalidatePath("/mj");
  revalidatePath("/table");
}
