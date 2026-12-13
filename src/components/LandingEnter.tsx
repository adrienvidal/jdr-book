"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RATE_LIMITED, SEND_FAILED, sendCodeError } from "@/lib/send-code";

const authClient = createAuthClient({ plugins: [emailOTPClient()] });

// `focus-ring-parch` : le bouton est rouille sur une scène nocturne, et
// l'anneau de focus par défaut est rouille lui aussi — invisible des deux
// côtés du bord. Sur la landing seulement, l'anneau passe au parchemin.
// `h-14` explicite : `size="lg"` pose `h-9` et l'ancien `py-6` posait une
// hauteur concurrente, la taille rendue ne tenait qu'à l'ordre des classes.
// Une seule source de hauteur, et 56px passent la cible tactile de 44px.
// Le relief et l'ombre viennent de `.btn-wax` (voir globals.css).
const START_CLASSES =
  "btn-wax focus-ring-parch h-14 px-10 text-lg tracking-[0.04em] focus-visible:ring-parch/40";

// Source de la vidéo d'ouverture selon le viewport, comme la boucle de fond :
// paysage sur desktop, portrait sur mobile. L'attribut `media` de <source>
// n'étant pas honoré dans <video>, on choisit ici pour ne charger qu'une seule
// source. À n'appeler que côté client (matchMedia).
function startVideoSrc() {
  return window.matchMedia("(min-width: 640px)").matches
    ? "/landing-desk-start.mp4"
    : "/landing-mobile-start.mp4";
}

// Effacement du bloc du bas, puis fondu vers /table. Deux durées, deux rôles :
// on ne les confond pas dans une constante commune.
const CLEAR_MS = 450;
const LEAVE_MS = 550;

type Phase = "idle" | "clearing" | "playing" | "leaving";

// Bloc du bas de la landing : le bouton « Commencer », la signature, et la
// cérémonie d'entrée qu'ils déclenchent.
//
// Séquence : clic → (e-mail puis code si besoin) → le bouton et la signature
// s'effacent → la vidéo d'ouverture couvre l'écran → à la fin, fondu vers le
// parchemin de /table.
//
// Le bloc entier vit ici parce que la séquence le fait disparaître d'un seul
// tenant : le découper entre serveur et client obligerait à faire remonter
// l'état de phase.
export function LandingEnter({
  authed,
  openLogin = false,
  email = "",
}: {
  authed: boolean;
  openLogin?: boolean;
  email?: string;
}) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [open, setOpen] = useState(openLogin);

  // On fige la valeur du premier rendu : si un rafraîchissement serveur
  // repassait `authed` à true en pleine cérémonie, la branche du bouton
  // basculerait sous l'utilisateur et démonterait la modale.
  const [wasAuthed] = useState(authed);

  // Précharge à l'intention (survol, focus, ouverture de la modale) plutôt
  // qu'au montage : la boucle de fond télécharge déjà, inutile d'y ajouter
  // 900 Ko pour un visiteur qui ne fait que regarder.
  const arm = useCallback(() => {
    const el = video.current;
    if (el && !el.src) el.src = startVideoSrc();
    router.prefetch("/table");
  }, [router]);

  const leave = useCallback(() => {
    setPhase("leaving");
    setTimeout(() => router.push("/table"), LEAVE_MS);
  }, [router]);

  const begin = useCallback(() => {
    // « Réduire les animations » : pas de cérémonie, on entre directement.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.push("/table");
      return;
    }
    arm();
    setPhase("clearing");
    setTimeout(() => setPhase("playing"), CLEAR_MS);
  }, [arm, router]);

  // Code accepté : la modale se referme et la cérémonie prend la suite. La
  // connexion ne redirige pas elle-même, pour laisser la vidéo se jouer avant
  // /table.
  const signedIn = useCallback(() => {
    setOpen(false);
    begin();
  }, [begin]);

  useEffect(() => {
    if (phase !== "playing") return;
    const el = video.current;
    if (!el) return;

    // La cérémonie est déclenchée par un clic (activation utilisateur), donc
    // l'autoplay avec son est autorisé. Si un navigateur le refuse quand même
    // (iOS strict, lecture différée hors du geste), on rejoue en muet plutôt
    // que de sauter la cérémonie ; ce n'est qu'en dernier recours — décodage
    // en échec — qu'on abandonne la vidéo et qu'on entre.
    el.muted = false;
    el.play().catch(() => {
      el.muted = true;
      void el.play().catch(leave);
    });

    // Même filet pour un flux qui cale : `ended` ne viendrait jamais.
    const budget = ((Number.isFinite(el.duration) && el.duration) || 5) * 1000 + 3000;
    const stall = setTimeout(leave, budget);
    return () => clearTimeout(stall);
  }, [phase, leave]);

  const gone = phase !== "idle";

  return (
    <>
      <div
        className={`transition-opacity duration-[450ms] ${gone ? "pointer-events-none opacity-0" : "opacity-100"}`}
        // Une fois la séquence lancée, le bloc n'est plus une cible : ni au
        // clavier, ni pour un lecteur d'écran qui le lirait par-dessus la vidéo.
        inert={gone || undefined}
      >
        {wasAuthed ? (
          <Button asChild size="lg" className={START_CLASSES}>
            {/* Reste un vrai lien : clic milieu, « ouvrir dans un onglet » et
                prefetch continuent de marcher. Le clic simple joue la vidéo. */}
            <Link
              href="/table"
              onPointerEnter={arm}
              onFocus={arm}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                begin();
              }}
            >
              Commencer
            </Link>
          </Button>
        ) : (
          <LoginDialog
            open={open}
            onOpenChange={(next) => {
              if (next) arm();
              setOpen(next);
            }}
            initialEmail={email}
            onSignedIn={signedIn}
            onArm={arm}
          />
        )}
        {/* Signature discrète : assez lisible pour être lue, assez effacée
            pour ne pas disputer l'attention au bouton juste au-dessus.
            Opacité mesurée sur le rendu réel, pas calculée : à 11 px
            l'antialiasing dilue les glyphes, si bien que le contraste perçu
            tombe bien sous le calcul théorique (/55 calculait 5,0:1 mais ne
            mesurait que 3,66:1 à l'écran). /70 est l'opacité qui passe AA
            une fois rendue. Baisser cette valeur redemande une mesure. */}
        <p className="mt-6 text-[11px] tracking-wide text-parch/70">
          Site réalisé par{" "}
          <a
            href="https://viloris.io"
            target="_blank"
            rel="noreferrer"
            className="focus-ring-parch rounded-sm underline underline-offset-2 transition-colors hover:text-parch"
          >
            Viloris.io
          </a>
        </p>
      </div>

      {/* Vidéo d'ouverture : plein cadre, par-dessus toute la landing.
          Montée en fondu pour ne pas couper net sur le titre.
          `scale-105` comme la boucle de fond et l'image de base : la vidéo
          d'ouverture est cadrée à l'identique de la boucle, sans cette même
          échelle le fondu passerait de 105 % à 100 % — un dézoom visible. */}
      {/* Pas de `muted` ici (contrairement à la boucle de fond) : la cérémonie
          a du son. On l'active à la lecture — voir l'effet ci-dessus — pour
          garder le repli muet quand l'autoplay sonore est refusé. */}
      <video
        ref={video}
        playsInline
        preload="none"
        aria-hidden
        tabIndex={-1}
        onEnded={leave}
        onError={() => {
          if (phase === "clearing" || phase === "playing") leave();
        }}
        className={`fixed inset-0 z-40 h-full w-full scale-105 object-cover object-center transition-opacity duration-500 ${
          phase === "playing" || phase === "leaving"
            ? "opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      />

      {/* Fondu de sortie vers le parchemin — la couleur de fond de /table, si
          bien que le voile ne se lève pas sur un saut de couleur : seul le
          contenu de la table apparaît. */}
      <div
        aria-hidden
        className={`bg-background pointer-events-none fixed inset-0 z-50 transition-opacity duration-[550ms] ${
          phase === "leaving" ? "opacity-100" : "opacity-0"
        }`}
      />
    </>
  );
}

type Step = "email" | "code";


// Modale de connexion, en deux temps : l'adresse, puis le code reçu par
// e-mail. La réponse est la même qu'une adresse soit invitée ou non, pour ne
// pas révéler qui l'est. Le succès remonte à LandingEnter, qui joue la vidéo.
function LoginDialog({
  open,
  onOpenChange,
  initialEmail,
  onSignedIn,
  onArm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialEmail: string;
  onSignedIn: () => void;
  onArm: () => void;
}) {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  // Trop d'essais sur ce code : seul un nouveau code débloque, d'où le bouton
  // de retour à l'adresse à la place du bouton « Entrer ».
  const [locked, setLocked] = useState(false);
  const [pending, setPending] = useState(false);

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError("");
    // Une panne réseau ou une réponse en erreur : le code n'est pas parti, on
    // reste sur l'adresse (la réponse est 200 pour toute adresse, invitée ou non).
    const failure = await authClient.emailOtp
      .sendVerificationOtp({ email: email.trim().toLowerCase(), type: "sign-in" })
      .then(({ error }) => sendCodeError(error))
      .catch(() => SEND_FAILED);
    setPending(false);
    if (failure) {
      setError(failure);
      return;
    }
    setCode("");
    setLocked(false);
    setStep("code");
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError("");
    const { error } = await authClient.signIn.emailOtp({
      email: email.trim().toLowerCase(),
      otp: code.replace(/\s/g, ""),
    });
    if (!error) {
      onSignedIn();
      return;
    }
    setPending(false);
    if (error.code === "TOO_MANY_ATTEMPTS") {
      setLocked(true);
      setError("Trop d'essais. Demande un nouveau code.");
    } else if (error.status === 429) {
      setError(RATE_LIMITED);
    } else {
      setError("Code incorrect ou expiré.");
    }
  }

  function backToEmail() {
    setStep("email");
    setCode("");
    setError("");
    setLocked(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="lg" className={START_CLASSES} onPointerEnter={onArm}>
          Commencer
        </Button>
      </DialogTrigger>
      <DialogContent className="text-center">
        <DialogTitle className="text-center">Cairn JDR</DialogTitle>
        {step === "email" ? (
          <>
            <DialogDescription className="text-center">
              Entre ton adresse : tu recevras un code pour rejoindre la table.
            </DialogDescription>
            <form onSubmit={requestCode} className="mt-2 space-y-4 text-left">
              <div className="space-y-1.5">
                <Label htmlFor="email">Adresse e-mail</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="nom@exemple.fr"
                  autoFocus
                  suppressHydrationWarning
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={!!error}
                />
                <FieldError message={error} />
              </div>
              <PendingButton pending={pending} pendingLabel="Envoi…">
                Recevoir mon code
              </PendingButton>
            </form>
          </>
        ) : (
          <>
            <DialogDescription className="text-center">
              Code envoyé à{" "}
              <span className="break-all font-medium text-foreground">{email.trim().toLowerCase()}</span>.
              Il n&apos;arrive que si cette adresse est invitée.
            </DialogDescription>
            <form onSubmit={signIn} className="mt-2 space-y-4 text-left">
              <div className="space-y-1.5">
                <Label htmlFor="code">Code à 6 chiffres</Label>
                <Input
                  id="code"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  autoFocus
                  value={code}
                  // No maxLength: it would cut a pasted « 123 456 » before the filter runs
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  aria-invalid={!!error}
                  className="text-center text-lg tracking-[0.4em]"
                />
                <FieldError message={error} />
              </div>
              {locked ? (
                <Button type="button" size="lg" className="w-full" onClick={backToEmail}>
                  Demander un nouveau code
                </Button>
              ) : (
                <>
                  <PendingButton pending={pending} pendingLabel="Ouverture…">
                    Entrer
                  </PendingButton>
                  <button
                    type="button"
                    onClick={backToEmail}
                    className="text-muted-foreground w-full text-center text-sm underline underline-offset-2"
                  >
                    Changer d&apos;adresse ou renvoyer le code
                  </button>
                </>
              )}
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Même rendu que SubmitButton, mais piloté par un état local : la connexion
// passe par le client Better Auth, pas par une action de formulaire.
function PendingButton({
  pending,
  pendingLabel,
  children,
}: {
  pending: boolean;
  pendingLabel: string;
  children: React.ReactNode;
}) {
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full">
      {pending && <Loader2 className="animate-spin" />}
      {pending ? pendingLabel : children}
    </Button>
  );
}

function FieldError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="text-destructive text-sm" role="alert">
      {message}
    </p>
  );
}
