"use server";
import { revalidatePath } from "next/cache";
import { uploadPortraitFile } from "@/lib/storage";
import { prisma } from "@/lib/prisma";
import { updateCharacter } from "@/app/actions/characters";
import { requireCharacterAccess, requireMj } from "@/lib/viewer";

// Envoie un fichier dans le dossier « portraits » de R2 et renvoie son URL publique.
async function uploadToBucket(prefix: string, file: File): Promise<string> {
  const ext = file.name.split(".").pop() ?? "webp";
  const path = `portraits/${prefix}-${Date.now()}.${ext}`;
  return uploadPortraitFile(path, file, file.type || "image/webp");
}

export async function uploadPortrait(characterId: string, formData: FormData): Promise<void> {
  await requireCharacterAccess(characterId);
  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return;
  const url = await uploadToBucket(characterId, file);
  await updateCharacter(characterId, { imageUrl: url });
}

export async function uploadMjPortrait(formData: FormData): Promise<void> {
  await requireMj();
  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return;
  const url = await uploadToBucket("mj", file);
  await prisma.campaign.upsert({
    where: { id: "main" },
    update: { mjImageUrl: url },
    create: { id: "main", mjImageUrl: url },
  });
  revalidatePath("/table");
  revalidatePath("/mj");
}
