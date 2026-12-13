// Public base URL of the site, for absolute links (invitation emails, Open Graph cards).
// Order: NEXT_PUBLIC_SITE_URL, then BETTER_AUTH_URL, then the Vercel production domain.

// null when no variable is set (local dev without .env values).
export function findSiteUrl(): string | null {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = process.env.NEXT_PUBLIC_SITE_URL || process.env.BETTER_AUTH_URL || (vercel ? `https://${vercel}` : "");
  return url ? url.replace(/\/+$/, "") : null;
}

// For links that must point to the real site: throws when the URL is unknown.
export function siteUrl(): string {
  const url = findSiteUrl();
  if (!url) throw new Error("URL du site inconnue : définir NEXT_PUBLIC_SITE_URL, BETTER_AUTH_URL ou VERCEL_PROJECT_PRODUCTION_URL");
  return url;
}
