import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Plus, Shield, UserPlus } from "lucide-react";
import { listCharacters } from "@/app/actions/characters";
import { getCampaign } from "@/app/actions/campaign";
import { Button } from "@/components/ui/button";
import { CardLoader } from "@/components/CardLoader";
import { canCreateCharacter, isMj } from "@/lib/permissions";
import { getViewer } from "@/lib/viewer";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "La table" };

export default async function Home() {
  const viewer = await getViewer();
  if (!viewer) redirect("/?login=1");
  const [all, campaign] = await Promise.all([listCharacters(), getCampaign()]);
  // The viewer's own sheet first: at the table, it is the one he opens a hundred times
  const own = all.find((c) => c.id === viewer.characterId);
  const characters = own ? [own, ...all.filter((c) => c !== own)] : all;
  const empty = characters.length === 0;
  const mj = isMj(viewer);
  const canCreate = canCreateCharacter(viewer);

  // Le contenu monte en fondu : à l'arrivée depuis la landing, le voile de
  // sortie est du même parchemin que ce fond, si bien que la table se pose
  // dans la continuité de la vidéo au lieu d'apparaître d'un coup.
  return (
    <main className="animate-in fade-in duration-500 min-h-screen p-4 sm:p-8 md:p-10 max-w-5xl mx-auto">
      <header className="flex flex-wrap items-end justify-between gap-4 mb-6 sm:mb-8 border-b border-line pb-4 sm:pb-5">
        {/* Le wordmark ramène à l'écran de démarrage (convention : le logo est
            le lien d'accueil). La session est conservée — la landing détecte le
            cookie et propose « Commencer » en retour direct. */}
        <Link href="/" aria-label="Retour à l'écran d'accueil" className="group">
          <h1 className="font-cairn text-4xl sm:text-6xl leading-none transition-colors group-hover:text-primary">
            Cairn
          </h1>
          <p className="text-muted-foreground mt-1 sm:mt-2 text-sm tracking-wide">
            Carnet de campagne
          </p>
        </Link>
        {canCreate && (
          <Button asChild size="lg">
            <Link href="/character/new">
              <Plus /> Ajouter un personnage
            </Link>
          </Button>
        )}
      </header>

      {empty ? (
        <div className="rounded-xl border-2 border-dashed border-line bg-card/40 py-16 px-6 text-center">
          <UserPlus className="mx-auto mb-3 size-8 text-muted-foreground" />
          <p className="font-cairn text-2xl">Aucun personnage pour l&apos;instant</p>
          <p className="text-muted-foreground text-sm mt-1 mb-5">
            {canCreate ? "Créez le premier aventurier de la table." : "Le meneur de jeu n'a encore créé aucune fiche."}
          </p>
          {canCreate && (
            <Button asChild>
              <Link href="/character/new">
                <Plus /> Créer un personnage
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <section>
          <SectionHeading>Personnages</SectionHeading>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-5">
            {characters.map((c) => (
              <Link
                key={c.id}
                href={`/character/${c.id}`}
                className={`group relative aspect-[9/16] rounded-lg border bg-[#ddd2b4] overflow-hidden shadow-sm hover:shadow-md hover:border-primary transition-all focus-visible:border-primary ${
                  c === own ? "border-2 border-primary" : "border-line"
                }`}
              >
                <Image
                  src={c.imageUrl || "/default-character.webp"}
                  alt={c.name}
                  fill
                  priority
                  sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
                  className="object-cover sepia-[.12] group-hover:sepia-0 transition-[filter]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3 pb-2.5 pt-10">
                  <span className="block text-center font-cairn text-lg sm:text-xl text-parch truncate drop-shadow-sm">
                    {c.name || "Sans nom"}
                  </span>
                </div>
                {c === own && (
                  // Top right: the top-left corner belongs to the card loader
                  <span className="absolute right-2 top-2 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow-sm ring-1 ring-black/10">
                    Ta fiche
                  </span>
                )}
                <CardLoader />
              </Link>
            ))}
          </div>
        </section>
      )}

      {mj && (
      <section className="mt-8 sm:mt-10">
        <SectionHeading moss icon={<Shield className="size-5 text-moss shrink-0" />}>
          Meneur de jeu
        </SectionHeading>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-5">
          <Link
            href="/mj"
            className="group relative aspect-[9/16] rounded-lg border-2 border-moss/60 bg-[#d9dcc3] overflow-hidden shadow-sm ring-1 ring-inset ring-moss/15 hover:shadow-md hover:border-moss transition-all focus-visible:border-moss"
          >
            <Image
              src={campaign.mjImageUrl || "/default-character.webp"}
              alt="Meneur de jeu"
              fill
              priority
              sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
              className="object-cover sepia-[.12] group-hover:sepia-0 transition-[filter]"
            />
            <div className="absolute right-2 top-2 rounded-full bg-moss/85 p-1.5 shadow-sm ring-1 ring-black/10">
              <Shield className="size-4 text-moss-fg" />
            </div>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#20281a]/90 via-[#20281a]/45 to-transparent px-3 pb-2.5 pt-10 text-center">
              <span className="block font-cairn text-lg sm:text-xl text-moss-fg leading-none drop-shadow-sm truncate">
                {campaign.mjTitle}
              </span>
              <span className="mt-1 block text-[11px] uppercase tracking-wide text-moss-fg/75">
                Meneur de jeu
              </span>
            </div>
            {/* Posé en haut à GAUCHE dans toutes les cartes : c'est le seul coin
                libre ici, l'écusson du meneur occupant déjà la droite. */}
            <CardLoader />
          </Link>
        </div>
      </section>
      )}
    </main>
  );
}

function SectionHeading({
  children,
  moss = false,
  icon,
}: {
  children: React.ReactNode;
  moss?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center gap-3 sm:mb-4">
      {icon}
      <h2
        className={`font-cairn text-xl leading-none sm:text-2xl ${
          moss ? "text-moss" : "text-foreground"
        }`}
      >
        {children}
      </h2>
      <div className={`h-px flex-1 ${moss ? "bg-moss/25" : "bg-line"}`} />
    </div>
  );
}
