// Pure helpers for the copy script (scripts/migrate-to-neon.ts). No database access here.

type Row = Record<string, unknown>;

// Short, readable form of a value for a difference message.
function show(value: unknown): string {
  if (value === undefined) return "(absent)";
  const text = value instanceof Date ? value.toISOString() : JSON.stringify(value);
  return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (a instanceof Date || b instanceof Date) return false;
  return a === b;
}

// Compares two copies of a table, row by row (matched by id) and field by field.
// Returns one message per difference; an empty list means identical copies.
export function diffRows(table: string, source: Row[], target: Row[], ignore: string[]): string[] {
  const messages: string[] = [];
  const targetById = new Map(target.map((row) => [String(row.id), row]));
  const sourceIds = new Set(source.map((row) => String(row.id)));

  for (const row of source) {
    const id = String(row.id);
    const copy = targetById.get(id);
    if (!copy) {
      messages.push(`${table} ${id} absent de la cible`);
      continue;
    }
    const fields = new Set([...Object.keys(row), ...Object.keys(copy)]);
    for (const field of fields) {
      if (ignore.includes(field)) continue;
      // A column the source does not have (added to the schema since) must keep its default, null, in the target.
      if (!(field in row)) {
        if (copy[field] !== null) messages.push(`${table} ${id}.${field} : absent de la source, cible ${show(copy[field])}`);
        continue;
      }
      if (!sameValue(row[field], copy[field])) {
        messages.push(`${table} ${id}.${field} : source ${show(row[field])}, cible ${show(copy[field])}`);
      }
    }
  }
  for (const row of target) {
    if (!sourceIds.has(String(row.id))) messages.push(`${table} ${String(row.id)} en trop dans la cible`);
  }
  return messages;
}

// Stops the copy when the target already holds data: a second run must never write.
export function assertTargetEmpty(counts: Record<string, number>): void {
  const filled = Object.entries(counts).filter(([, n]) => n > 0);
  if (filled.length > 0) {
    throw new Error(`Neon n'est pas vide : ${filled.map(([table, n]) => `${table}=${n}`).join(" ")}`);
  }
}

// Supabase is read-only for the whole project: it can never be a copy target, in any mode.
export function assertTargetNotSupabase(targetUrl: string): void {
  if (new URL(targetUrl).hostname.includes("supabase")) throw new Error("La cible ne peut pas être Supabase");
}

// Local copy (--local): the user table is not copied, so a sheet attached to a player would break the foreign
// key. Sheets arrive without owner, and the check ignores this one field.
export const LOCAL_IGNORED_FIELDS = ["userId"];

export function withoutOwners<T extends Row>(characters: T[]): (T & { userId: null })[] {
  return characters.map((c) => ({ ...c, userId: null }));
}
