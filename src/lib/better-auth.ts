// Sign-in with a 6-digit code sent by email (Better Auth, emailOTP plugin). Sign-up is closed: only an
// invited address receives a code. Created on the first request, so the build needs neither base nor secret.
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { after } from "next/server";
import { prisma } from "./prisma";
import { loginCodeMail } from "./emails";
import { sendMail } from "./mail";

const THIRTY_DAYS = 60 * 60 * 24 * 30;
const CODE_LIMIT = { window: 60, max: 20 };

// emailOTP routes we do not use. Left open, they would tell an invited address from an unknown one (a stored
// code locks after 3 wrong tries, a missing one never does) and write to `verification` with no limit.
const UNUSED_PATHS = [
  "/email-otp/check-verification-otp",
  "/email-otp/verify-email",
  "/email-otp/request-password-reset",
  "/forget-password/email-otp",
  "/email-otp/reset-password",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
];

// Vercel addresses: a preview is not BETTER_AUTH_URL, and the production domain must pass even if
// BETTER_AUTH_URL is missing or different. A player who still has the old `app_auth` cookie sends a cookie,
// which makes Better Auth check the request origin against this list.
export function trustedOrigins(): string[] {
  return [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter(Boolean)
    .map((host) => `https://${host}`);
}

function create() {
  return betterAuth({
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    session: { expiresIn: THIRTY_DAYS, updateAge: 60 * 60 * 24 },
    trustedOrigins: trustedOrigins(),
    disabledPaths: UNUSED_PATHS,
    hooks: {
      // Only sign-in codes exist. Any other type would store a code without sending it, for invited addresses only.
      // Accepted residual signal: 3 wrong codes on /sign-in/email-otp lock an invited address, not an unknown
      // one. It is noisy (the real player gets an email) and capped by CODE_LIMIT.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/email-otp/send-verification-otp" && ctx.body?.type !== "sign-in") {
          throw new APIError("BAD_REQUEST", { message: "Seul un code de connexion peut être demandé." });
        }
      }),
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      // Better Auth takes the first matching key, in order: the two code routes get the limit, every other
      // route is left unlimited
      customRules: {
        "/email-otp/send-verification-otp": CODE_LIMIT,
        "/sign-in/email-otp": CODE_LIMIT,
        "/**": false,
      },
    },
    advanced: {
      // Vercel gives the visitor address in x-real-ip; without it, the whole site would share one counter
      ipAddress: { ipAddressHeaders: ["x-real-ip", "x-forwarded-for"] },
      // The email is sent in the background: a known address does not answer slower than an unknown one
      // (otherwise the response time would tell who is invited)
      backgroundTasks: { handler: (promise) => after(promise) },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 3,
        disableSignUp: true,
        storeOTP: "hashed",
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "sign-in") return;
          await sendMail(email, loginCodeMail(otp)).catch((e: unknown) => console.error(`[connexion] code non envoyé à ${email} :`, e));
        },
      }),
      nextCookies(),
    ],
  });
}

type Auth = ReturnType<typeof create>;
const globalForAuth = globalThis as unknown as { auth?: Auth };

export function auth(): Auth {
  globalForAuth.auth ??= create();
  return globalForAuth.auth;
}
