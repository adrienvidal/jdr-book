import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { listCharacters } from "@/app/actions/characters";
import { listPlayers } from "@/app/actions/players";
import { PlayersPanel } from "@/components/PlayersPanel";
import { isMj } from "@/lib/permissions";
import { getViewer } from "@/lib/viewer";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Réglages de la table" };

// What the MJ does once a campaign (invite, attach a sheet, remove access), kept off the game page
export default async function MjSettingsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/?login=1");
  // A player does not learn that this page exists
  if (!isMj(viewer)) notFound();
  const [characters, players] = await Promise.all([listCharacters(), listPlayers()]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-6 px-4 pb-10 pt-3 sm:px-6">
      <Button asChild variant="ghost" className="-ml-2 sm:text-base">
        <Link href="/mj">
          <ArrowLeft /> Page MJ
        </Link>
      </Button>
      <h1 className="font-cairn text-4xl leading-none sm:text-5xl">Réglages de la table</h1>
      <PlayersPanel
        players={players}
        sheets={characters.map((c) => ({ id: c.id, name: c.name, userId: c.userId }))}
      />
    </main>
  );
}
