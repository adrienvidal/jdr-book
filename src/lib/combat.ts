/**
 * The MJ's turn order in a fight. Pure functions over a plain state, kept in
 * the MJ's browser (localStorage): nothing is shared, nothing is in the database.
 */
import type { Die } from "@/lib/dice3d";

export type Combatant = {
  id: string;
  name: string;
  /** A player character: its PV come from its sheet. */
  pc: boolean;
  pv: number;
  max: number | null;
  attaques: string;
  /** The bestiary entry a creature comes from (absent on fights saved before it existed). */
  entryId?: string;
};
export type Fight = { list: Combatant[]; turn: number; round: number };
export type Pc = { id: string; name: string; pv: number; pvMax: number | null };
export type Creature = { id?: string; name: string; pv: number | null; attaques: string };

const pcRow = (p: Pc): Combatant => ({ id: p.id, name: p.name, pc: true, pv: p.pv, max: p.pvMax, attaques: "" });

/** A new fight: the characters first, as Cairn has it. */
export function newFight(pcs: Pc[]): Fight {
  return { list: pcs.map(pcRow), turn: 0, round: 1 };
}

/** Fresh PV from the sheets; a new character joins after the others, a deleted one leaves. */
export function syncPcs(f: Fight, pcs: Pc[]): Fight {
  const byId = new Map(pcs.map((p) => [p.id, p]));
  const current = f.list[f.turn]?.id;
  const list = f.list
    .filter((c) => !c.pc || byId.has(c.id))
    .map((c) => (c.pc ? { ...c, ...pcRow(byId.get(c.id)!) } : c));
  const lastPc = list.reduce((k, c, i) => (c.pc ? i : k), -1);
  const added = pcs.filter((p) => !f.list.some((c) => c.id === p.id)).map(pcRow);
  list.splice(lastPc + 1, 0, ...added);
  return keepTurn({ ...f, list }, current);
}

// The turn follows the combatant, not the position
function keepTurn(f: Fight, id: string | undefined): Fight {
  const turn = f.list.findIndex((c) => c.id === id);
  return { ...f, turn: turn >= 0 ? turn : Math.min(f.turn, Math.max(0, f.list.length - 1)) };
}

/** "Squelette 12" → "Squelette": the creature's name in the bestiary. */
export const baseName = (name: string) => name.replace(/ \d+$/, "");

/** Adds n creatures at the end, numbered after those of the same name already there. */
export function addCreatures(f: Fight, c: Creature, n: number, now = Date.now()): Fight {
  const base = c.name.trim();
  const taken = f.list.filter((x) => !x.pc && baseName(x.name) === base).length;
  const pv = c.pv ?? 0;
  const added = Array.from({ length: n }, (_, k): Combatant => ({
    id: `c${now}-${taken + k + 1}`,
    name: `${base} ${taken + k + 1}`,
    pc: false,
    pv,
    max: pv,
    attaques: c.attaques,
    ...(c.id ? { entryId: c.id } : {}),
  }));
  return { ...f, list: [...f.list, ...added] };
}

/** Moves a combatant to a position (drag and drop). The turn stays on the same combatant. */
export function moveTo(f: Fight, id: string, to: number): Fight {
  const i = f.list.findIndex((c) => c.id === id);
  const j = Math.max(0, Math.min(to, f.list.length - 1));
  if (i < 0 || i === j) return f;
  const list = f.list.slice();
  list.splice(j, 0, ...list.splice(i, 1));
  return keepTurn({ ...f, list }, f.list[f.turn]?.id);
}

/** A fight is on once a creature is in it. */
export const isFighting = (f: Fight) => f.list.some((c) => !c.pc);

/** PV of a creature, never under 0. At 0 it is out of the fight. */
export function hurt(f: Fight, id: string, delta: number): Fight {
  return { ...f, list: f.list.map((c) => (c.id === id && !c.pc ? { ...c, pv: Math.max(0, c.pv + delta) } : c)) };
}

export function remove(f: Fight, id: string): Fight {
  const current = f.list[f.turn]?.id;
  return keepTurn({ ...f, list: f.list.filter((c) => c.id !== id) }, current === id ? f.list[f.turn + 1]?.id : current);
}

export const isOut = (c: Combatant) => !c.pc && c.pv <= 0;

/** Next turn: skips creatures out of the fight, counts a round on each wrap. */
export function next(f: Fight): Fight {
  if (!f.list.some((c) => !isOut(c))) return f;
  let { turn, round } = f;
  do {
    turn++;
    if (turn >= f.list.length) {
      turn = 0;
      round++;
    }
  } while (isOut(f.list[turn]));
  return { ...f, turn, round };
}

/** "Morsure (d6), Griffes d8", "Épée (d6) ou arc (d6)" → attacks, each with its die when one is written. */
export function parseAttacks(s: string): { label: string; die: Die | null }[] {
  return s
    .split(/[,;\n]| ou /)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((label) => {
      const m = label.match(/\bd(4|6|8|10|12|20)\b/i);
      return { label, die: m ? (Number(m[1]) as Die) : null };
    });
}
