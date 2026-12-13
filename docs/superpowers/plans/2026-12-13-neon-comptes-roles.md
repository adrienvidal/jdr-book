# Neon, comptes par joueur et rôles : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the database and portraits from Supabase to Neon and Cloudflare R2 without losing any data, then replace the shared password with per-player accounts (email code) and two roles, joueur and MJ.

**Architecture:** Two lots, each shipped and verified on its own. Lot 1 changes infrastructure only: same Prisma schema, a copy script that reads Supabase and writes Neon, a field-by-field check. Lot 2 copies the Better Auth setup of viloris-studio (emailOTP, closed sign-up) and adds a single server-side permission layer that every server action calls first.

**Tech Stack:** Next.js 16.2 App Router, TypeScript strict, Prisma 6, Neon Postgres, Cloudflare R2 (aws4fetch), Better Auth 1.7 (emailOTP plugin), nodemailer (Google SMTP), Vitest, Docker for the local database.

**Spec:** `docs/superpowers/specs/2026-12-13-neon-comptes-roles-design.md`. Read it first.

## Global Constraints

- npm only (`npm`, `npx`), one lockfile.
- **Supabase is read-only for the whole project.** No script, test or command writes to it. It is not deleted.
- **Tests never run against production.** From Task 1 on, `.env` points to the local Docker database. Today `npm test` writes to the production Supabase base: Task 1 ends that.
- Context7 (`resolve-library-id` then `query-docs`) before writing code with Better Auth or Neon.
- Storage module copied from viloris-studio `app/scripts/stockage.mjs` (aws4fetch, S3 API). Variables: `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_PUBLIC_URL` (public `https://pub-….r2.dev`).
- Reference implementation for auth: `/Users/adrienvidal/Workspace/apps/viloris-studio/app/src/serveur/auth.ts`, `courrier.ts`, `utilisateur.ts`, `src/app/api/auth/[...all]/route.ts`, `src/app/connexion/Formulaire.tsx`, `scripts/acces.ts`. Read only, never modify.
- Email code: 6 digits, `expiresIn: 600`, `allowedAttempts: 3`, `storeOTP: "hashed"`, `disableSignUp: true`.
- Session: `expiresIn` 30 days, `updateAge` 1 day.
- Rate limit applies only to sending and verifying the code, not to every `/api/auth` route.
- Emails: SMTP `smtp.gmail.com:465`, user `SMTP_USER` (contact@viloris.io), sender display name `Carnet Cairn`. Without `SMTP_PASS` in development, print the email in the terminal.
- Emails are addresses normalized with `trim().toLowerCase()` everywhere.
- Roles: `"mj"` | `"joueur"`, default `"joueur"`.
- Exact French copy: `Ta fiche`, `Fiche de <nom> · lecture seule`, email subject for the code `<code> · ton code Carnet Cairn`, invitation subject `Tu es invité au Carnet Cairn`.
- Migrations are additive only. No existing column is renamed, dropped or changed.
- Commits in English, ending with the attribution lines of the session.

## Review Focus

1. A player calls `updateItem` or `deleteItem` with the id of an item that belongs to another player's character: refused (test in Task 9).
2. The MJ invites `Kezac@Gmail.com ` and the player types `kezac@gmail.com`: same account (test in Task 10).
3. The copy script is run a second time on a Neon base that already holds data: it stops before writing anything (test in Task 3).
4. The MJ deletes a player's character: the player can create a new one, and only one (test in Task 9).
5. A player whose account was revoked still has a valid session cookie: every action refuses (test in Task 9, `getViewer` returns null when the user no longer exists).

---

# Lot 1 : passage sur Neon

### Task 1: Local database in Docker

**Files:**
- Create: `docker-compose.yml`, `.env.local.example`
- Modify: `.env.example`, `README.md` (section « Base locale »)

- [ ] **Step 1:** `docker-compose.yml` with one service `db`, image `postgres:16`, port `5433:5432`, user/password/db `jdr`, named volume `jdr-db`.
- [ ] **Step 2:** Move the production URLs out of `.env` into `.env.prod-source` (git-ignored, used only by the copy script). `.env` gets `DATABASE_URL` and `DIRECT_URL` = `postgresql://jdr:jdr@localhost:5433/jdr`. Keep a copy of the old `.env` in the scratchpad before touching it.
- [ ] **Step 3:** Run `docker compose up -d && npx prisma migrate deploy`. Expected: 5 migrations applied.
- [ ] **Step 4:** Run `npm test`. Expected: all tests pass, against the local base.
- [ ] **Step 5:** Commit `chore(db): local Postgres in Docker for dev and tests`.

### Task 2: Portraits on Cloudflare R2

**Files:**
- Create: `src/lib/storage.ts`, `src/lib/storage.test.ts`
- Modify: `src/app/actions/upload.ts`, `next.config.ts`, `.env.example`, `package.json`

**Interfaces:**
- Produces: `uploadPortraitFile(path: string, file: Blob, contentType: string): Promise<string>` (returns the public URL).

- [ ] **Step 1: Failing tests** in `storage.test.ts`, with `fetch` stubbed and fake R2 variables:
  - `uploadPortraitFile envoie au bon chemin et rend l'URL publique` → one `PUT` to `<R2_ENDPOINT>/<R2_BUCKET>/<path>` with `Content-Type` and `Cache-Control: public, max-age=31536000, immutable`; returns `<R2_PUBLIC_URL>/<path>`.
  - `R2_ENDPOINT accepté avec ou sans le bucket au bout` → same URL both ways.
  - `un refus de R2 lève une erreur` → status 403 rejects with a message containing `403`.
  - `variables absentes : erreur claire` → rejects with `Stockage R2 non configuré`.
- [ ] **Step 2:** Run `npx vitest run src/lib/storage.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** `npm i aws4fetch`, implement `uploadPortraitFile` from viloris-studio `stockage.mjs` `envoyer` (TypeScript, only what is needed). Paths are unique (timestamp), hence the long cache. `upload.ts` calls it instead of `supabaseAdmin()`. Path stays `portraits/<id>-<timestamp>.webp`.
- [ ] **Step 4:** `next.config.ts`: add `remotePatterns` entry `https://*.r2.dev/**`. Keep the Supabase entry until Task 6.
- [ ] **Step 5:** Run `npm test` and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6:** Commit `feat(upload): store portraits on Cloudflare R2`.

### Task 3: Copy and check script

**Files:**
- Create: `scripts/migrate-to-neon.ts`, `scripts/migrate-lib.ts`, `scripts/migrate-lib.test.ts`
- Modify: `package.json` (`tsx` in devDependencies, scripts `"migrate:neon": "tsx scripts/migrate-to-neon.ts"` and `"db:copie-locale": "tsx scripts/migrate-to-neon.ts --local"`), `vitest.config.ts` (include `scripts/**/*.test.ts`)

**Interfaces:**
- Produces (in `migrate-lib.ts`, pure functions):
  - `diffRows(table: string, source: Record<string, unknown>[], target: Record<string, unknown>[], ignore: string[]): string[]` — returns one message per difference (missing id, extra id, field differs). Rows match by `id`. Dates compare by `getTime()`.
  - `assertTargetEmpty(counts: Record<string, number>): void` — throws `Neon n'est pas vide : <table>=<n>` when any count is above 0.

- [ ] **Step 1: Failing tests:**
  - `diffRows ne signale rien pour deux copies identiques` → `[]`.
  - `diffRows signale un objet manquant` → contains `Item <id> absent de la cible`.
  - `diffRows signale un champ modifié` → contains `Character <id>.pv`.
  - `diffRows ignore les champs demandés` (`imageUrl` differs, ignored) → `[]`.
  - `assertTargetEmpty refuse une cible non vide` → throws with `Character=4`.
- [ ] **Step 2:** Run `npx vitest run scripts/migrate-lib.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `migrate-lib.ts`. Run the tests. Expected: PASS.
- [ ] **Step 4:** Implement `migrate-to-neon.ts`:
  - two `PrismaClient` with `datasourceUrl`: source `SOURCE_DATABASE_URL`, target `TARGET_DATABASE_URL`. Refuse to start if the two are equal, or if the source host does not contain `supabase`.
  - Modes: default = copy then check; `--check` = check only.
  - Copy: `assertTargetEmpty`, then in one target transaction `createMany` for `Campaign`, `Character`, `Item`, `Note`, keeping `id`, `createdAt`, `updatedAt`. `updatedAt` is `@updatedAt`: write it explicitly in `createMany` data so Prisma keeps the source value.
  - Portraits: for each non-null `imageUrl` / `mjImageUrl`, download it (`fetch`), upload it with `uploadPortraitFile` under the same file name, then update the target row with the new URL.
  - Check: `diffRows` on the 4 tables with `ignore: ["imageUrl", "mjImageUrl"]`; each new portrait URL answers HTTP 200; print counts per table; exit code 1 on any difference.
  - Never call a write method on the source client.
- [ ] **Step 5:** Rehearsal on two local bases: create a second Docker database `jdr_target`, run the script from local `jdr` (seeded with a few rows, `SOURCE` host check bypassed by `--allow-local-source` for this rehearsal only) to `jdr_target`. Expected: `0 différence`. Run it again. Expected: stops with `Neon n'est pas vide`.
- [ ] **Step 6:** Mode `--local`: source = `DATABASE_URL` of `.env.prod-source` (Supabase now, Neon later, read-only), target = `.env` `DATABASE_URL`, refused unless its host is `localhost`. Empties the 4 local tables first (target only), copies rows, keeps portrait URLs unchanged (no upload), then runs the check. Run `npm run db:copie-locale`. Expected: `Campaign=1 Character=4 Item=45 Note=3`, `0 différence`; the local `next dev` shows Coltar with his portrait.
- [ ] **Step 7:** Commit `feat(scripts): copy Supabase data to Neon with field-by-field check`.

### Task 4: Neon project and rehearsal on a Neon branch

Manual operations. Adrien provides the Neon account and the R2 bucket; Claude runs the commands.

**Where Tasks 4 and 5 run.** Lot 1 ships the schema of commit `2ef066f` (5 migrations). Branch `dev` already holds Lot 2 and its 6th migration (`add_auth_and_roles`), which must not reach Neon before Task 13. So every command of Tasks 4 and 5 runs from a `lot1` git worktree at that commit, never from the main checkout. The worktree lives inside the project, in the git-ignored `.superpowers/` folder:

```bash
git -C /Users/adrienvidal/Workspace/apps/jdr-book worktree add /Users/adrienvidal/Workspace/apps/jdr-book/.superpowers/lot1 2ef066f
cp /Users/adrienvidal/Workspace/apps/jdr-book/.env.prod-source /Users/adrienvidal/Workspace/apps/jdr-book/.superpowers/lot1/.env.prod-source
npm --prefix /Users/adrienvidal/Workspace/apps/jdr-book/.superpowers/lot1 ci
ls /Users/adrienvidal/Workspace/apps/jdr-book/.superpowers/lot1/prisma/migrations   # expected: 5 migration folders
```

`.env.prod-source` is git-ignored, so the worktree does not have it until it is copied. It has no `.env` either (git-ignored), so Prisma finds no URL by itself: **every `prisma migrate deploy` passes both `DATABASE_URL` and `DIRECT_URL` inline** (Prisma Migrate connects through `directUrl`, so `DATABASE_URL` alone would migrate the local base).

- [ ] **Step 1:** Create the Neon project `jdr-book`, region `aws-eu-central-1` (Frankfurt, closest to the players), production branch `main`, plus a branch `dev` from `main`. Note the pooled and direct URLs.
- [ ] **Step 2:** Adrien creates, in the Cloudflare account used by viloris-studio, the bucket `jdr-book-portraits`, enables its public `r2.dev` URL, and creates an API token limited to this bucket (read and write). He puts the 5 R2 variables in `.env.prod-source`.
- [ ] **Step 3:** From the `lot1` worktree: `DATABASE_URL=<neon dev pooled> DIRECT_URL=<neon dev direct> npx prisma migrate deploy`. Expected: 5 migrations.
- [ ] **Step 4:** From the `lot1` worktree: `TARGET_DATABASE_URL=<neon dev direct> npm run migrate:neon` (source: `.env.prod-source`) copies production Supabase to the Neon `dev` branch. Expected: counts `Campaign=1 Character=4 Item=45 Note=3`, `0 différence`, 5 portraits HTTP 200.
- [ ] **Step 5:** Point the local `next start` (port 3100) at Neon `dev` and open the 4 sheets and `/mj`: portraits shown, items and notes identical to production.

### Task 5: Production switch

Outside a game evening. Adrien confirms the moment.

- [ ] **Step 1:** From the `lot1` worktree, on the Neon `main` branch, still empty: `DATABASE_URL=<neon main pooled> DIRECT_URL=<neon main direct> npx prisma migrate deploy` (expected: 5 migrations), then `TARGET_DATABASE_URL=<neon main direct> npm run migrate:neon`. Expected: same counts as Task 4, `0 différence`.
- [ ] **Step 2:** On Vercel, Production: set `DATABASE_URL` and `DIRECT_URL` to Neon `main`, add the 5 R2 variables. Preview (branch `dev`): Neon `dev`. Keep the old Supabase values in the session file for rollback.
- [ ] **Step 3:** Merge and deploy. Check in production: the 4 sheets, a portrait, `/mj` notes. Edit one sheet field and put it back.
- [ ] **Step 4:** From the `lot1` worktree: `TARGET_DATABASE_URL=<neon main direct> npm run migrate:neon -- --check` (Supabase against Neon `main`). Expected: only the field edited and restored in Step 3 may show an `updatedAt` difference.
- [ ] **Step 5:** Rollback, only if Step 3 fails: put the Supabase values back on Vercel and redeploy.
- [ ] **Step 6:** Note in the session file the id of the production deployment that runs Lot 1 on Neon. It is the Instant Rollback target of Task 13.

### Task 6: Remove Supabase from the code

After Adrien validates Lot 1 in real use. The Supabase project itself stays for one month.

- [ ] **Step 1:** Delete `src/lib/supabase.ts`, uninstall `@supabase/supabase-js`, remove the Supabase `remotePatterns` entry and the Supabase variables from `.env.example` and Vercel.
- [ ] **Step 2:** `npm test`, `npx tsc --noEmit`, `npm run build`. Expected: PASS.
- [ ] **Step 3:** Commit `chore: remove Supabase`.

---

# Lot 2 : comptes et rôles

### Task 7: Schema for accounts and roles

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_add_auth_and_roles/migration.sql` (generated)

- [ ] **Step 1:** Add the models `User`, `Session`, `Account`, `Verification`, `RateLimit`, copied from viloris-studio (`@@map("user")` etc.). `User` gets `role String @default("joueur")` and `character Character?`.
- [ ] **Step 2:** `Character` gets `userId String? @unique` and `user User? @relation(fields: [userId], references: [id], onDelete: SetNull)`.
- [ ] **Step 3:** `npx prisma migrate dev --name add_auth_and_roles` on the local base.
- [ ] **Step 4:** Read the generated SQL. Expected: only `CREATE TABLE`, `CREATE INDEX`, `ALTER TABLE "Character" ADD COLUMN "userId"`, the foreign key. No `DROP`, no `ALTER COLUMN`.
- [ ] **Step 5:** `npm test`. Expected: PASS. Commit `feat(db): accounts, sessions and roles tables`.

### Task 8: Better Auth, emails and route

**Files:**
- Create: `src/lib/better-auth.ts`, `src/lib/mail.ts`, `src/lib/emails.ts`, `src/lib/emails.test.ts`, `src/app/api/auth/[...all]/route.ts`
- Modify: `package.json`, `.env.example`

**Interfaces:**
- Produces:
  - `auth(): Auth` (lazy singleton, as in viloris-studio).
  - `sendMail(to: string, mail: Mail): Promise<void>` where `type Mail = { subject: string; text: string; html: string }`.
  - `loginCodeMail(code: string): Mail`, `inviteMail(link: string): Mail`.
  - `normalizeEmail(email: string): string`.

- [ ] **Step 1: Failing tests** in `emails.test.ts`:
  - `le code figure dans l'objet` → `loginCodeMail("482913").subject === "482913 · ton code Carnet Cairn"`.
  - `l'invitation porte le lien` → `inviteMail(url).subject === "Tu es invité au Carnet Cairn"` and `text` contains `url`.
  - `l'invitation parle de l'écran d'accueil` → `text` contains `Si Cairn est sur ton écran d'accueil, ouvre-le et entre ton adresse. Sinon, touche ce lien.`.
  - `normalizeEmail` → `" Kezac@Gmail.com "` gives `"kezac@gmail.com"`.
- [ ] **Step 2:** Run them. Expected: FAIL. Implement `emails.ts` (sober text and HTML, parchment colours). Run. Expected: PASS.
- [ ] **Step 3:** `npm i better-auth@1.7 nodemailer && npm i -D @types/nodemailer`. Implement `mail.ts` from viloris-studio `courrier.ts`, sender `Carnet Cairn <SMTP_USER>`.
- [ ] **Step 4:** Implement `better-auth.ts` from viloris-studio `auth.ts` with the Global Constraints values, `emailOTP.sendVerificationOTP` sending `loginCodeMail`, `backgroundTasks` with `after`, `trustedOrigins` from `VERCEL_URL` / `VERCEL_BRANCH_URL`. Rate limit: check in Context7 how Better Auth 1.7 sets per-path rules (`customRules`) and apply `{ window: 60, max: 20 }` only to `/email-otp/send-verification-otp` and `/sign-in/email-otp`.
- [ ] **Step 5:** Route `api/auth/[...all]` identical to viloris-studio.
- [ ] **Step 6:** Manual check, local: insert a user by hand, `POST /api/auth/email-otp/send-verification-otp`. Expected: the email with the code in its subject prints in the terminal. An unknown email: same HTTP response, nothing printed.
- [ ] **Step 7:** Commit `feat(auth): email code sign-in with Better Auth`.

### Task 9: Viewer, permissions and secured actions

**Files:**
- Create: `src/lib/permissions.ts`, `src/lib/permissions.test.ts`, `src/lib/viewer.ts`
- Modify: `src/app/actions/characters.ts`, `notes.ts`, `campaign.ts`, `upload.ts`, and their tests

**Interfaces:**
- Produces:
  - `type Role = "mj" | "joueur"`; `type Viewer = { userId: string; email: string; role: Role; characterId: string | null }`.
  - In `permissions.ts` (pure): `isMj(v: Viewer): boolean`, `canEditCharacter(v: Viewer, characterId: string): boolean`, `canCreateCharacter(v: Viewer): boolean`, `canDeleteCharacter(v: Viewer): boolean`.
  - In `viewer.ts`: `getViewer(): Promise<Viewer | null>` (React `cache`, reads the Better Auth session then the user and its character; returns `null` if the user no longer exists), `requireViewer(): Promise<Viewer>`, `requireMj(): Promise<Viewer>`, `requireCharacterAccess(characterId: string): Promise<Viewer>`, `requireItemAccess(itemId: string): Promise<Viewer>`. Each `require*` throws `new Error("Accès refusé")`.

- [ ] **Step 1: Failing tests** in `permissions.test.ts`, one per row of the spec's « qui peut quoi » table: a joueur edits his character (true), another one (false); the MJ edits any (true); a joueur with a character cannot create (false), without one can (true); only the MJ deletes.
- [ ] **Step 2:** Run, FAIL. Implement `permissions.ts`. Run, PASS.
- [ ] **Step 3: Failing action tests.** In the existing action tests, `vi.mock("@/lib/viewer")` and set `getViewer` per test. Add:
  - `un joueur ne modifie pas la fiche d'un autre` → `updateCharacter(otherId, …)` rejects `Accès refusé`, row unchanged.
  - `un joueur ne touche pas l'objet d'un autre` → `updateItem(otherItemId, …)` and `deleteItem(otherItemId)` reject.
  - `un joueur ne supprime aucune fiche` → `deleteCharacter(ownId)` rejects.
  - `un joueur n'écrit pas de note MJ` → `createNote()` rejects; `listNotes()` rejects.
  - `une fiche créée par un joueur lui appartient` → `createCharacter("Bran")` sets `userId`; a second call rejects.
  - `après suppression par le MJ, le joueur recrée une fiche` → MJ deletes, joueur creates, passes.
  - `sans session, tout est refusé` → `getViewer` returns null, every action rejects.
  - Existing tests run as MJ.
- [ ] **Step 4:** Run, FAIL. Add the `require*` call as the first line of each server action, per the spec table: list/get = `requireViewer`; update, items, portrait = `requireCharacterAccess` / `requireItemAccess`; create = `requireViewer` + `canCreateCharacter`, sets `userId` for a joueur; delete, notes, campaign writes, MJ portrait = `requireMj`. `getCampaign` stays readable by any viewer.
- [ ] **Step 5:** Run `npm test`. Expected: PASS. Commit `feat(auth): role checks in every server action`.

### Task 10: Player management and first MJ

**Files:**
- Create: `src/app/actions/players.ts`, `src/app/actions/players.test.ts`, `scripts/create-mj.ts`
- Modify: `package.json` (`"mj": "tsx scripts/create-mj.ts"`)

**Interfaces:**
- Consumes: `requireMj`, `normalizeEmail`, `sendMail`, `inviteMail`.
- Produces: `listPlayers(): Promise<{ id: string; email: string; characterId: string | null; characterName: string | null }[]>`, `invitePlayer(email: string, characterId: string | null): Promise<void>`, `assignCharacter(characterId: string, userId: string | null): Promise<void>`, `revokePlayer(userId: string): Promise<void>`.

- [ ] **Step 1: Failing tests:**
  - `inviter crée un joueur et rattache sa fiche` → user role `joueur`, `emailVerified: true`, email normalized, character `userId` set, `sendMail` called once with the invitation subject.
  - `inviter deux fois la même adresse est refusé` (case and spaces differ) → rejects `Adresse déjà invitée`.
  - `on ne rattache pas une fiche qui a déjà un joueur` → rejects `Fiche déjà rattachée`.
  - `retirer un joueur garde sa fiche` → user deleted, sessions deleted, character still there with `userId` null.
  - `un joueur ne gère pas les joueurs` → each function rejects `Accès refusé`.
- [ ] **Step 2:** Run, FAIL. Implement. User id `randomUUID()`, name = part before `@`, as in viloris-studio `scripts/acces.ts`. Invitation link: `${NEXT_PUBLIC_SITE_URL}/?login=1&email=<encoded email>`. `revalidatePath("/mj")` and `/table` after each write.
- [ ] **Step 3:** Run, PASS.
- [ ] **Step 4:** `scripts/create-mj.ts <email>`: upsert user with role `mj`, `emailVerified: true`. Running it twice changes nothing.
- [ ] **Step 5:** Commit `feat(mj): invite players and attach their sheet`.

### Task 11: Sign-in screen, middleware, old auth removed

**Files:**
- Modify: `src/components/LandingEnter.tsx`, `src/app/page.tsx`, `src/app/login/page.tsx`, `src/middleware.ts`
- Delete: `src/lib/auth.ts`, `src/lib/auth.test.ts`, `src/app/actions/session.ts`, `jose` dependency

- [ ] **Step 1:** The landing modal becomes two steps, client from `better-auth/react` with `emailOTPClient()`, as in viloris-studio `Formulaire.tsx`: email (prefilled from `?email=`), then code. Code input: `inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength={6}`. Same message whether the email is known or not: « Si cette adresse est invitée, un code vient de partir. » On success, the opening video plays then goes to `/table`, as today.
- [ ] **Step 2:** `middleware.ts`: public paths stay, plus `/api/auth`. The check becomes `getSessionCookie(req)` from `better-auth/cookies` (presence only; the real check is in `viewer.ts`).
- [ ] **Step 3:** Remove the old auth files, `APP_PASSWORD` and `AUTH_SECRET` from `.env.example`, uninstall `jose`. `npx tsc --noEmit` and `npm test`. Expected: PASS.
- [ ] **Step 4:** Browser check, local (`next build` + `next start -p 3100`): sign in with the code printed in the terminal, at 390 px: numeric keyboard attribute present, video plays, `/table` opens. An old `app_auth` cookie alone sends back to the landing.
- [ ] **Step 5:** Commit `feat(auth): email code sign-in screen, shared password removed`.

### Task 12: Display by role

**Files:**
- Modify: `src/app/table/page.tsx`, `src/app/character/[id]/page.tsx`, `src/app/character/new/page.tsx`, `src/app/mj/page.tsx`, `src/components/CharacterSheet.tsx`, `src/components/InventoryEditor.tsx`, `src/components/PotionsCard.tsx`, `src/components/PortraitUpload.tsx`
- Create: `src/components/PlayersPanel.tsx`

- [ ] **Step 1:** Table page: the viewer's character first, with a `Ta fiche` badge. The MJ card is hidden for a joueur. The « Ajouter un personnage » button is hidden when `canCreateCharacter` is false.
- [ ] **Step 2:** Character page: `readOnly = !canEditCharacter(viewer, id)`. Passed down to `CharacterSheet`, `InventoryEditor`, `PotionsCard`, `PortraitUpload`: no input, no button, no ± counter; values shown as text. A line at the top: `Fiche de <nom> · lecture seule`. Delete button only for the MJ.
- [ ] **Step 3:** New character page: a joueur who already has a character is redirected to it.
- [ ] **Step 4:** `/mj`: `requireMj` failure → `notFound()`. New `PlayersPanel`: invite form (email + select among characters without owner, plus « Aucune, il la créera »), list of players with their character, a select to re-attach, « Retirer l'accès » behind the existing `AlertDialog`.
- [ ] **Step 5:** Browser check at 320, 390 and 1440 px with a local MJ and a local joueur: joueur sees `Ta fiche` first, the other sheets read-only with no control, `/mj` gives 404; MJ invites a player with a sheet, the invitation email prints in the terminal, the link opens the landing with the email filled. No overflow.
- [ ] **Step 6:** Commit `feat(ui): read-only sheets, own sheet first, players panel`.

### Task 13: Ship Lot 2

Adrien confirms the moment, a few days before a game.

- [ ] **Step 0:** If Task 6 (or any other fix) landed on `main` after Lot 1, merge `main` into `dev` first, then run `npm test`, `npx tsc --noEmit` and `npm run build`.
- [ ] **Step 0b:** Read the Lot 1 production deployment id from the session file (Task 5 Step 6). Check in Vercel that this deployment uses Neon. Without it, do not ship.
- [ ] **Step 1:** Vercel variables, Production and Preview: `BETTER_AUTH_SECRET` (new, strong), `BETTER_AUTH_URL`, `SMTP_USER`, `SMTP_PASS` (same values as viloris-studio), and `NEXT_PUBLIC_SITE_URL` (the public address of the site; it builds the invitation links). Without `NEXT_PUBLIC_SITE_URL`, the links fall back to `BETTER_AUTH_URL`, then to `https://$VERCEL_PROJECT_PRODUCTION_URL`. On Preview, set `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` to the preview address, or invitations sent from the preview point to production.
- [ ] **Step 2:** Neon `dev`, from the main checkout on branch `dev` (6 migrations): `DATABASE_URL=<neon dev pooled> DIRECT_URL=<neon dev direct> npx prisma migrate deploy` (expected: the 6th migration, `add_auth_and_roles`, applied), then `DATABASE_URL=<neon dev pooled> DIRECT_URL=<neon dev direct> npm run mj -- <Adrien's email>`. Deploy `dev`, full run on the preview: real email received, code in the notification, sign-in, invitation, read-only.
- [ ] **Step 3:** Neon `main`, same way: `DATABASE_URL=<neon main pooled> DIRECT_URL=<neon main direct> npx prisma migrate deploy` (additive, expected: `add_auth_and_roles` applied, 6 in all), `DATABASE_URL=<neon main pooled> DIRECT_URL=<neon main direct> npm run mj -- <Adrien's email>`, then merge to `main`.
- [ ] **Step 4:** Check counts again: `Character=4`, `Item=45` (or more if the players added some), `Note=3`.
- [ ] **Step 5:** Adrien signs in, invites the 4 players with their sheets. Write the session file.
- [ ] **Rollback, only if sign-in fails in production:** in Vercel, Instant Rollback to the Lot 1 deployment noted in the session file (Task 5 Step 6). It must be a deployment built against Neon. Never roll back to a deployment older than Lot 1: it reads Supabase, which no longer receives the players' changes. The shared password works again (the migration is additive, `APP_PASSWORD` and `AUTH_SECRET` stay on Vercel until Lot 2 has run one game evening without trouble). Fix, then ship again.
