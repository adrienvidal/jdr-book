import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { listBook } from "@/app/actions/book";
import { combatPcs } from "@/app/actions/combat";
import { CombatView } from "@/components/CombatView";
import { DiceRoller } from "@/components/DiceRoller";
import { Button } from "@/components/ui/button";
import { isMj } from "@/lib/permissions";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Combat" };

export default async function CombatPage({ searchParams }: { searchParams: Promise<{ ajout?: string }> }) {
  const viewer = await getViewer();
  if (!viewer) redirect("/?login=1");
  if (!isMj(viewer)) notFound();
  const [pcs, book, { ajout }] = await Promise.all([combatPcs(), listBook(), searchParams]);
  const creatures = book
    .filter((e) => e.category === "creature")
    .map((e) => ({ id: e.id, name: e.name, pv: e.pv, attaques: e.attaques }));
  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-5 px-4 pb-28 pt-3 sm:px-6">
      <Button asChild variant="ghost" className="-ml-2 sm:text-base">
        <Link href="/mj">
          <ArrowLeft /> Page MJ
        </Link>
      </Button>
      <CombatView pcs={pcs} creatures={creatures} ajout={ajout ?? null} />
      <DiceRoller />
    </main>
  );
}
