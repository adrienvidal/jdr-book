import Link from "next/link";
import { redirect } from "next/navigation";
import { createCharacterForm } from "@/app/actions/characters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/SubmitButton";
import { NO_AUTOFILL } from "@/lib/no-autofill";
import { canCreateCharacter } from "@/lib/permissions";
import { getViewer } from "@/lib/viewer";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Nouveau personnage" };

export default async function NewCharacter() {
  const viewer = await getViewer();
  if (!viewer) redirect("/?login=1");
  // A player has one character: he lands on it instead of a form the server would refuse
  if (!canCreateCharacter(viewer)) redirect(viewer.characterId ? `/character/${viewer.characterId}` : "/table");
  return (
    <main className="min-h-screen grid place-items-center p-4 sm:p-6">
      <Card className="w-full max-w-sm border-2 bg-card/70">
        <CardHeader className="text-center">
          <CardTitle className="font-cairn text-3xl">Nouveau personnage</CardTitle>
          <p className="text-muted-foreground text-sm">Donnez-lui un nom pour commencer</p>
        </CardHeader>
        <CardContent>
          <form action={createCharacterForm} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="characterName">Nom</Label>
              <Input
                {...NO_AUTOFILL}
                id="characterName"
                name="characterName"
                placeholder="Nom du personnage"
                autoFocus
                required
              />
            </div>
            <SubmitButton className="w-full" pendingLabel="Création…">
              Créer
            </SubmitButton>
            <Link
              href="/table"
              className="block text-center text-sm text-muted-foreground hover:text-primary underline"
            >
              ← Retour à l&apos;accueil
            </Link>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
