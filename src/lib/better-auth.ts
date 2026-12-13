// Sign-in with a 6-digit code sent by email (Better Auth, emailOTP plugin). Sign-up is closed: only an
// invited address receives a code. Created on the first request, so the build needs neither base nor secret.
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { after } from "next/server";
import { prisma } from "./prisma";
import { loginCodeMail } from "./emails";
import { sendMail } from "./mail";

const THIRTY_DAYS = 60 * 60 * 24 * 30;
const CODE_LIMIT = { window: 60, max: 20 };

// Vercel previews: their address is not BETTER_AUTH_URL (production), so allow it explicitly
function trustedOrigins(): string[] {
  return [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter(Boolean).map((host) => `https://${host}`);
}

function create() {
  return betterAuth({
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    session: { expiresIn: THIRTY_DAYS, updateAge: 60 * 60 * 24 },
    trustedOrigins: trustedOrigins(),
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
