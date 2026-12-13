import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCharacter } from "@/app/actions/characters";
import { CharacterSheet } from "@/components/CharacterSheet";
import { canDeleteCharacter, canEditCharacter } from "@/lib/permissions";
import { getViewer } from "@/lib/viewer";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  // No session: the page redirects to sign-in; the title must not throw first
  if (!(await getViewer())) return { title: "Personnage" };
  const { id } = await params;
  const character = await getCharacter(id);
  return { title: character?.name || "Personnage" };
}

export default async function CharacterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect("/?login=1");
  const { id } = await params;
  const character = await getCharacter(id);
  if (!character) notFound();
  return (
    <CharacterSheet
      character={character}
      readOnly={!canEditCharacter(viewer, id)}
      canDelete={canDeleteCharacter(viewer)}
    />
  );
}
