"use client";
import { useEffect, useRef, useState } from "react";
import { Dices, X } from "lucide-react";
import { DICE, type Die, type Frame, neighbor, render3d, restM, rollM, SOLIDS, tipM } from "@/lib/dice3d";
import { cn } from "@/lib/utils";

type Roll = { total: number; detail: string };

const BONUS_MAX = 5;
const ROLL_MS = 900;
const CHIP_MS = 520;
const TIP_MS = 450;

const OPEN_EVENT = "mj-dice";
/** Opens the MJ's die already set (a creature's attack in combat). */
export function openDice(die: Die, bonus = 0) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { die, bonus } }));
}

function signed(b: number): string {
  if (b > 0) return `+${b}`;
  if (b < 0) return `−${-b}`;
  return "0";
}

/** "d20 : 14 + 2": the raw roll and the bonus, as the MJ reads it aloud. */
function describe(die: Die, raw: number, bonus: number): string {
  if (bonus === 0) return `d${die} : ${raw}`;
  return `d${die} : ${raw} ${bonus > 0 ? "+" : "−"} ${Math.abs(bonus)}`;
}
const still = (die: Die, top: number, raw: number) => render3d(die, restM(die, top), { [top]: raw });

/**
 * The MJ's die: the players keep their real dice. The die rolls to the raw
 * result; with a bonus, a chip drops on it and it tips onto a neighbour face
 * showing the total, even an impossible one (21, 0). A click on the die ends it.
 * The last 5 rolls live in the page only, nothing in the database.
 */
export function DiceRoller() {
  const [open, setOpen] = useState(false);
  const [die, setDie] = useState<Die>(20);
  const [bonus, setBonus] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [chip, setChip] = useState<string | null>(null);
  const [raw, setRaw] = useState(20);
  const [frame, setFrame] = useState<Frame>(() => still(20, 0, 20));
  const [last, setLast] = useState<Roll | null>(null);
  const [history, setHistory] = useState<Roll[]>([]);
  const [request, setRequest] = useState<{ die: Die; bonus: number } | null>(null);
  const raf = useRef(0);
  const skip = useRef<(() => void) | null>(null);

  // Keeps the shown roll: it moves to the history instead of vanishing
  function archive(roll: Roll | null) {
    if (roll) setHistory((h) => [roll, ...h].slice(0, 5));
  }

  function pickDie(n: Die, b = 0) {
    if (rolling) return;
    archive(last);
    setChip(null);
    setDie(n);
    setBonus(b);
    setRaw(n);
    setLast(null);
    setFrame(still(n, 0, n));
  }

  useEffect(() => {
    function onOpen(e: Event) {
      setRequest((e as CustomEvent<{ die: Die; bonus: number }>).detail);
      setOpen(true);
    }
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen);
      cancelAnimationFrame(raf.current);
    };
  }, []);

  // A die asked from outside (an attack in combat) is set with the current state at hand
  useEffect(() => {
    if (!request) return;
    pickDie(request.die, request.bonus);
    setRequest(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function roll() {
    if (rolling) return;
    const r = 1 + Math.floor(Math.random() * die);
    const total = r + bonus;
    const top = Math.floor(Math.random() * SOLIDS[die].faces.length);
    const top2 = neighbor(die, top);
    const spin = () => (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 6);
    const sx = spin(), sy = spin();
    const detail = describe(die, r, bonus);
    const t0 = performance.now();

    const end = () => {
      cancelAnimationFrame(raf.current);
      skip.current = null;
      setRolling(false);
      setChip(null);
      setRaw(r);
      setFrame(bonus ? render3d(die, restM(die, top2), { [top]: r, [top2]: total }, top2) : still(die, top, r));
      archive(last);
      setLast({ total, detail });
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return end();

    skip.current = end;
    setRolling(true);
    const tick = (now: number) => {
      const ms = now - t0;
      if (ms < ROLL_MS) {
        const t = ms / ROLL_MS;
        const bounce = -Math.abs(Math.cos(t * Math.PI * 2.5)) * 40 * Math.pow(1 - t, 2);
        setFrame(render3d(die, rollM(die, top, t, sx, sy), { [top]: r }, -1, bounce));
      } else if (!bonus) return end();
      else if (ms < ROLL_MS + CHIP_MS) {
        setChip(signed(bonus));
        setRaw(r);
        setFrame(still(die, top, r));
      } else if (ms < ROLL_MS + CHIP_MS + TIP_MS) {
        const u = (ms - ROLL_MS - CHIP_MS) / TIP_MS;
        setChip(null);
        setFrame(render3d(die, tipM(die, top, top2, u), { [top]: r, [top2]: total }, u > 0.5 ? top2 : -1, -Math.sin(u * Math.PI) * 10));
      } else return end();
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  let text = "Prêt à lancer";
  if (rolling) text = "…";
  else if (last) {
    let call = "";
    if (die === 20 && raw === 20) call = "Vingt naturel ! ";
    if (die === 20 && raw === 1) call = "Un naturel… ";
    text = `${call}${last.detail} → ${last.total}`;
  }

  return (
    <>
      {open && (
        <section
          aria-label="Lancer un dé"
          className="fixed right-4 bottom-24 z-50 flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-3.5 rounded-2xl border border-line bg-card p-4 shadow-2xl sm:right-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-cairn text-2xl leading-none">Lancer un dé</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-accent">
              <X className="size-4" />
            </button>
          </div>

          <div role="radiogroup" aria-label="Dé" className="grid grid-cols-6 gap-1">
            {DICE.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={n === die}
                disabled={rolling}
                onClick={() => n !== die && pickDie(n)}
                className={cn(
                  "h-11 rounded-lg text-[0.95rem] transition-colors",
                  n === die ? "bg-primary text-primary-foreground" : "border border-input hover:bg-accent",
                )}
              >
                d{n}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[0.8rem] uppercase tracking-[0.1em] text-muted-foreground">Bonus / malus</span>
            <span className="flex items-center gap-2">
              <button type="button" aria-label="Malus" disabled={rolling || bonus <= -BONUS_MAX} onClick={() => setBonus(bonus - 1)} className="size-11 rounded-lg border border-input bg-background text-xl hover:bg-accent disabled:opacity-40">
                −
              </button>
              <span className="w-9 text-center text-xl font-semibold tabular-nums" aria-live="polite">
                {signed(bonus)}
              </span>
              <button type="button" aria-label="Bonus" disabled={rolling || bonus >= BONUS_MAX} onClick={() => setBonus(bonus + 1)} className="size-11 rounded-lg border border-input bg-background text-xl hover:bg-accent disabled:opacity-40">
                +
              </button>
            </span>
          </div>

          <button type="button" onClick={roll} disabled={rolling} className="h-12 rounded-lg bg-primary text-lg text-primary-foreground transition-opacity disabled:opacity-60">
            Lancer le d{die}
          </button>

          <div className="flex flex-col items-center gap-1.5">
            <div className="relative flex h-[150px] w-full items-center justify-center">
              {chip && (
                <span className="dice-chip absolute top-0 left-1/2 z-10 rounded-full bg-[#4c5a3c] px-3 py-1 font-cairn text-[26px] leading-none text-primary-foreground">
                  {chip}
                </span>
              )}
              <svg
                width="200"
                height="150"
                viewBox="0 0 200 150"
                role="img"
                aria-label={rolling ? "Le dé roule" : `Dé ${die} : ${raw}`}
                onClick={() => skip.current?.()}
                className={cn("overflow-visible", rolling && "cursor-pointer")}
              >
                <ellipse cx="100" cy="138" rx={frame.shadowRx} ry="7" fill="rgba(34,29,21,.22)" />
                {frame.faces.map((f, i) => (
                  <g key={i}>
                    <polygon points={f.pts} fill={f.fill} stroke="#4a1f16" strokeWidth="1.2" strokeLinejoin="round" />
                    <text x={f.x} y={f.y} fontSize={f.fs} fill={f.gold ? "#f2c45a" : f.forced ? "#f4eede" : "rgba(244,238,222,.45)"} textAnchor="middle" dominantBaseline="central" className="font-cairn">
                      {f.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
            <span aria-live="polite" className="min-h-5 text-[0.95rem] text-muted-foreground">
              {text}
            </span>
          </div>

          {history.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-line/70 pt-2.5">
              <span className="text-xs uppercase tracking-[0.1em] text-muted-foreground">Jets précédents</span>
              {history.map((h, i) => (
                <div key={i} className="flex justify-between text-[0.95rem]">
                  <span className="text-muted-foreground">{h.detail}</span>
                  <strong className="font-semibold tabular-nums">{h.total}</strong>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Fermer le dé" : "Lancer un dé"}
        title="Lancer un dé"
        className="fixed right-4 bottom-4 z-50 grid size-[60px] place-items-center rounded-full bg-primary text-primary-foreground shadow-xl transition-transform hover:scale-105 sm:right-6 sm:bottom-6"
      >
        <Dices className="size-7" />
      </button>
    </>
  );
}
