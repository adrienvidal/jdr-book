// Local development shortcuts (role switch without an email code) exist only off Vercel, on the local base.
// Both checks: a Vercel deployment always has VERCEL set, and production never uses a localhost base.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

export function isLocalDev(env: Record<string, string | undefined> = process.env): boolean {
  if (env.VERCEL) return false;
  try {
    return LOCAL_HOSTS.has(new URL(env.DATABASE_URL ?? "").hostname);
  } catch {
    return false;
  }
}
