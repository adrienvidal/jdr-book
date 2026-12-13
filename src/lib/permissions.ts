// Who may do what (spec table « Rôles : qui peut quoi »). Pure rules: viewer.ts reads the viewer, the
// server actions call the guards.
export type Role = "mj" | "joueur";
export type Viewer = { userId: string; email: string; role: Role; characterId: string | null };

// An unknown role in the base counts as "joueur": the least privilege
export function toRole(value: string): Role {
  return value === "mj" ? "mj" : "joueur";
}

export function isMj(v: Viewer): boolean {
  return v.role === "mj";
}

// A player edits his own character (and its items and portrait) only; the MJ edits all of them
export function canEditCharacter(v: Viewer, characterId: string): boolean {
  return isMj(v) || v.characterId === characterId;
}

// A player creates a character only while he has none; the MJ creates as many as he wants
export function canCreateCharacter(v: Viewer): boolean {
  return isMj(v) || v.characterId === null;
}

export function canDeleteCharacter(v: Viewer): boolean {
  return isMj(v);
}
