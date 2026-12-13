import { toNextJsHandler } from "better-auth/next-js";
import { beforeAll, describe, expect, it, vi } from "vitest";

// A disabled path answers before the router and the hook refuses before the endpoint: no database call. The
// accepted sign-in test uses the local base (an unknown address: its code is stored, then deleted).
vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-only-for-vitest-0123456789");
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

let auth: typeof import("./better-auth").auth;
let trustedOrigins: typeof import("./better-auth").trustedOrigins;
beforeAll(async () => {
  ({ auth, trustedOrigins } = await import("./better-auth"));
});

function post(path: string, body: unknown): Promise<Response> {
  return toNextJsHandler(auth()).POST(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify(body),
    }),
  );
}

describe("better-auth", () => {
  it("refuse l'envoi d'un code qui n'est pas de connexion", async () => {
    await expect(auth().api.sendVerificationOTP({ body: { email: "a@example.com", type: "email-verification" } })).rejects.toMatchObject({
      status: "BAD_REQUEST",
    });
  });

  it("laisse passer un code de connexion (adresse inconnue : rien n'est envoyé)", async () => {
    await expect(auth().api.sendVerificationOTP({ body: { email: "inconnu-vitest@example.com", type: "sign-in" } })).resolves.toEqual({ success: true });
  });

  it.each([
    "/email-otp/check-verification-otp",
    "/email-otp/verify-email",
    "/email-otp/request-password-reset",
    "/forget-password/email-otp",
    "/email-otp/reset-password",
    "/email-otp/request-email-change",
    "/email-otp/change-email",
  ])("la route inutilisée %s répond 404", async (path) => {
    const res = await post(path, { email: "a@example.com", otp: "000000" });
    expect(res.status).toBe(404);
  });

  it("fait confiance aux adresses Vercel : déploiement, branche et production", () => {
    vi.stubEnv("VERCEL_URL", "jdr-abc.vercel.app");
    vi.stubEnv("VERCEL_BRANCH_URL", "jdr-git-dev.vercel.app");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "jdr.vercel.app");
    expect(trustedOrigins()).toEqual(["https://jdr-abc.vercel.app", "https://jdr-git-dev.vercel.app", "https://jdr.vercel.app"]);
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("VERCEL_BRANCH_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(trustedOrigins()).toEqual([]);
  });
});
