import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { listBook } from "@/app/actions/book";
import { listCharacters } from "@/app/actions/characters";
import { BookView } from "@/components/BookView";
import { DiceRoller } from "@/components/DiceRoller";
import { Button } from "@/components/ui/button";
import { isMj } from "@/lib/permissions";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Livre du MJ" };

export default async function LivrePage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/?login=1");
  if (!isMj(viewer)) notFound();
  const [entries, characters] = await Promise.all([listBook(), listCharacters()]);
  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-5 px-4 pb-28 pt-3 sm:px-6">
      <Button asChild variant="ghost" className="-ml-2 sm:text-base">
        <Link href="/mj">
          <ArrowLeft /> Page MJ
        </Link>
      </Button>
      <BookView entries={entries} characters={characters.map((c) => ({ id: c.id, name: c.name }))} />
      <DiceRoller />
    </main>
  );
}
