import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const PUBLIC = ["/", "/login", "/opengraph-image", "/icon", "/apple-icon"];
// Better Auth routes: sending and checking the code happen before any session exists
const PUBLIC_PREFIXES = ["/api/auth/"];

// Presence of the session cookie only, without a database call. The real check (valid session, user still
// there, role) is getViewer() in src/lib/viewer.ts, called by every page and server action.
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.includes(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  if (!getSessionCookie(req)) return NextResponse.redirect(new URL("/?login=1", req.url));

  return NextResponse.next();
}

export const config = {
  // Exclut les internes Next et les assets statiques du dossier public (sinon
  // l'optimiseur next/image, qui va chercher l'image sans cookie d'auth, se fait
  // rediriger vers /login → image invalide). Les vidéos en font partie : la
  // landing est publique, son fond doit se charger sans cookie.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|mp4|webm)$).*)",
  ],
};
