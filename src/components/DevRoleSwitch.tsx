"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";
import { devLoginCode, type DevAccount } from "@/app/actions/dev-login";

const authClient = createAuthClient({ plugins: [emailOTPClient()] });

function label(a: DevAccount): string {
  return a.role === "mj" ? "MJ" : `Joueur : ${a.character ?? a.email}`;
}

// The server hands out the sign-in code, the client signs in with it as usual: the new session replaces the old one
export function DevRoleSwitch({ accounts, current }: { accounts: DevAccount[]; current: string | null }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function switchTo(email: string) {
    if (!email || email === current) return;
    setPending(true);
    setError("");
    const { error } = await devLoginCode(email)
      .then((otp) => authClient.signIn.emailOtp({ email, otp }))
      .catch(() => ({ error: true }));
    setPending(false);
    if (error) {
      setError("échec");
      return;
    }
    router.push("/table");
    router.refresh();
  }

  return (
    <div className="pointer-events-auto fixed right-2 bottom-2 z-[60] flex items-center gap-2 rounded-md border border-dashed border-amber-700/60 bg-amber-50/95 px-2 py-1 text-xs text-amber-900 shadow">
      <label htmlFor="dev-role">Rôle local</label>
      {accounts.length === 0 ? (
        <span>lancer npm run comptes:locaux</span>
      ) : (
        <select
          id="dev-role"
          value={current ?? ""}
          disabled={pending}
          onChange={(e) => switchTo(e.target.value)}
          className="rounded border border-amber-700/40 bg-white px-1 py-0.5"
        >
          {!current && <option value="">non connecté</option>}
          {accounts.map((a) => (
            <option key={a.email} value={a.email}>
              {label(a)}
            </option>
          ))}
        </select>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
