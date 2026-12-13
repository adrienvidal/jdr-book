// Pure part of `npm run invitations`: reads the list "email => sheet or MJ" and checks it against the base.
import { normalizeEmail } from "../src/lib/emails";

export type Entry = { email: string; role: "mj" | "joueur"; characterId: string | null };
export type Character = { id: string; name: string };

// One line per account: "email => MJ" or "email => start of the sheet name". Blank lines and # comments are skipped.
export function parseList(text: string, characters: Character[]): Entry[] {
  const errors: string[] = [];
  const entries: Entry[] = [];
  for (const [i, raw] of text.split("\n").entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const parts = line.split("=>");
    if (parts.length !== 2) {
      errors.push(`ligne ${i + 1} : format attendu « email => fiche » ou « email => MJ »`);
      continue;
    }
    const email = normalizeEmail(parts[0]);
    const target = parts[1].trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push(`ligne ${i + 1} : adresse invalide « ${parts[0].trim()} »`);
    if (target.toLowerCase() === "mj") {
      entries.push({ email, role: "mj", characterId: null });
      continue;
    }
    const found = characters.filter((c) => c.name.toLowerCase().startsWith(target.toLowerCase()));
    if (found.length !== 1) {
      errors.push(`ligne ${i + 1} : « ${target} » désigne ${found.length} fiche(s), il en faut une seule`);
      continue;
    }
    entries.push({ email, role: "joueur", characterId: found[0].id });
  }
  const emails = entries.map((e) => e.email);
  for (const e of new Set(emails)) if (emails.filter((x) => x === e).length > 1) errors.push(`adresse en double : ${e}`);
  const sheets = entries.flatMap((e) => (e.characterId ? [e.characterId] : []));
  for (const s of new Set(sheets)) {
    if (sheets.filter((x) => x === s).length > 1) errors.push(`fiche donnée deux fois : ${characters.find((c) => c.id === s)?.name}`);
  }
  if (entries.filter((e) => e.role === "mj").length !== 1) errors.push("il faut exactement un MJ");
  if (errors.length) throw new Error(errors.join("\n"));
  return entries;
}
