"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Settings, Swords, X } from "lucide-react";
import { Tabs } from "radix-ui";
import { toast } from "sonner";
import { combatPcs } from "@/app/actions/combat";
import { BookPanel, type Entry } from "@/components/BookPanel";
import { CombatPanel } from "@/components/CombatPanel";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { addCreatures, type Creature, type Fight, isFighting, newFight, type Pc, syncPcs } from "@/lib/combat";
import { cn } from "@/lib/utils";

export type Tab = "livre" | "combat";
export type BookCreature = Creature & { id: string };

const TAB_KEY = "jdr-mj-panel";
const FIGHT_KEY = "jdr-combat";
const POLL_MS = 5000;
const PANEL_W = "420px";
// The panel pushes the page from this width; below it, it covers the page
const PUSH_QUERY = "(min-width: 1280px)";

type Value = {
  tab: Tab | null;
  setTab: (t: Tab) => void;
  close: () => void;
  fight: Fight | null;
  setFight: (fn: (f: Fight) => Fight) => void;
  /** Opens a bestiary entry in the book, from the combat. */
  openEntry: (id: string) => void;
  entryRequest: string | null;
  clearEntryRequest: () => void;
  addToFight: (c: BookCreature) => void;
};

const Ctx = createContext<Value | null>(null);

export function useMjPanel(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error("useMjPanel outside MjPanelProvider");
  return v;
}

function loadFight(pcs: Pc[]): Fight {
  try {
    const saved = localStorage.getItem(FIGHT_KEY);
    if (saved) return syncPcs(JSON.parse(saved) as Fight, pcs);
  } catch {
    // a broken save starts a new fight
  }
  return newFight(pcs);
}

/**
 * The MJ's tools during play (book, turn order) in a panel on the right of the
 * MJ page. The open tab and the fight live in this browser only.
 */
export function MjPanelProvider({ pcs, children }: { pcs: Pc[]; children: React.ReactNode }) {
  const [tab, setTabState] = useState<Tab | null>(null);
  // The tab still drawn while the panel slides out
  const [shown, setShown] = useState<Tab>("combat");
  // No slide on the first paint: a reload finds the panel already there
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [fight, setFightState] = useState<Fight | null>(null);
  const [entryRequest, setEntryRequest] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(TAB_KEY);
    if (saved === "livre" || saved === "combat") {
      setTabState(saved);
      setShown(saved);
    }
    setFightState(loadFight(pcs));
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Slides only once the saved tab is painted
  useEffect(() => {
    if (!loaded) return;
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setReady(true));
    });
    return () => cancelAnimationFrame(id);
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;
    if (tab) localStorage.setItem(TAB_KEY, tab);
    else localStorage.removeItem(TAB_KEY);
  }, [tab, loaded]);

  // Tells the die it may slide with the panel: not before, or it slides on every reload
  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.mjReady = "";
    return () => {
      delete document.documentElement.dataset.mjReady;
    };
  }, [ready]);

  useEffect(() => {
    if (fight) localStorage.setItem(FIGHT_KEY, JSON.stringify(fight));
  }, [fight]);

  // The characters' PV come from their sheets: read again while the combat is in view
  useEffect(() => {
    if (tab !== "combat") return;
    const read = async () => {
      try {
        const fresh = await combatPcs();
        setFightState((f) => f && syncPcs(f, fresh));
      } catch {
        // offline for a moment: the next read catches up
      }
    };
    read();
    const t = setInterval(read, POLL_MS);
    return () => clearInterval(t);
  }, [tab]);

  // The die and the pinned tools move left of the panel when it pushes the page
  useEffect(() => {
    const mq = window.matchMedia(PUSH_QUERY);
    const apply = () => document.documentElement.style.setProperty("--mj-panel-offset", tab && mq.matches ? PANEL_W : "0px");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [tab]);
  useEffect(() => () => void document.documentElement.style.removeProperty("--mj-panel-offset"), []);

  const setTab = useCallback((t: Tab) => {
    setTabState(t);
    setShown(t);
  }, []);
  const close = useCallback(() => setTabState(null), []);

  // Escape closes the panel, unless it closes a menu or a list first (Radix marks that key as handled)
  useEffect(() => {
    if (!tab) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [tab, close]);

  const value = useMemo<Value>(
    () => ({
      tab,
      setTab,
      close,
      fight,
      setFight: (fn) => setFightState((f) => f && fn(f)),
      openEntry: (id) => {
        setEntryRequest(id);
        setTab("livre");
      },
      entryRequest,
      clearEntryRequest: () => setEntryRequest(null),
      addToFight: (c) => {
        setFightState((f) => f && addCreatures(f, c, 1));
        toast.success(`${c.name} rejoint le combat`);
        setTab("combat");
      },
    }),
    [tab, setTab, close, fight, entryRequest],
  );

  const current = fight && isFighting(fight) ? fight.list[fight.turn] : null;

  return (
    <Ctx.Provider value={value}>
      <PanelState.Provider value={{ shown, ready }}>
        {/* The character whose turn it is, marked on the MJ table too */}
        {current?.pc && (
          <style>{`[data-pc-row="${CSS.escape(current.id)}"]{background:color-mix(in oklab,var(--primary) 10%,transparent);box-shadow:inset 4px 0 0 var(--primary)}`}</style>
        )}
        <div
          style={{ "--mj-panel": tab ? PANEL_W : "0px" } as React.CSSProperties}
          className={cn(
            "min-h-screen xl:pr-[var(--mj-panel)] motion-reduce:transition-none",
            ready && ["transition-[padding]", timing(!!tab)],
          )}
        >
          {children}
        </div>
      </PanelState.Provider>
    </Ctx.Provider>
  );
}

/**
 * Opening is quick then soft, closing shorter. Set only once the page is painted:
 * a duration without its property would animate every property on the first paint.
 */
function timing(open: boolean): string {
  return open ? "duration-[260ms] ease-[cubic-bezier(.22,1,.36,1)]" : "duration-200 ease-[cubic-bezier(.4,0,1,1)]";
}

const PanelState = createContext<{ shown: Tab; ready: boolean }>({ shown: "combat", ready: false });

/** The panel itself: fixed on the right, pushes the page from 1280 px, covers it below. */
export function MjPanelAside({ entries, characters }: { entries: Entry[]; characters: { id: string; name: string }[] }) {
  const { tab, setTab, close, fight } = useMjPanel();
  const { shown, ready } = useContext(PanelState);
  const view = tab ?? shown;
  const creatures = entries
    .filter((e) => e.category === "creature")
    .map((e): BookCreature => ({ id: e.id, name: e.name, pv: e.pv, attaques: e.attaques }));
  const fighting = fight && isFighting(fight);
  const slide = cn(
    "motion-reduce:transition-none",
    ready && ["transition-[translate,opacity]", timing(!!tab)],
  );

  return (
    <>
      {/* Below 1280 px the panel covers the page: a click beside it closes it */}
      <button
        type="button"
        aria-label="Fermer le panneau"
        tabIndex={-1}
        onClick={close}
        className={cn(
          "fixed inset-0 z-40 cursor-default bg-ink/40 xl:hidden",
          slide,
          tab ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />
      <aside
        aria-label="Outils du MJ"
        inert={!tab}
        className={cn(
          "fixed inset-y-0 right-0 z-40 flex h-dvh w-full flex-col border-l border-line bg-card shadow-[-10px_0_30px_rgba(34,29,21,.12)] sm:w-[420px]",
          slide,
          tab ? "translate-x-0" : "translate-x-full motion-reduce:opacity-0",
        )}
      >
        <Tabs.Root value={view} onValueChange={(v) => setTab(v as Tab)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line py-3 pr-3 pl-4">
            <Tabs.List aria-label="Panneau" className="flex gap-1 rounded-full bg-muted p-1">
              <Tabs.Trigger value="livre" className={tabClass}>
                Livre
              </Tabs.Trigger>
              <Tabs.Trigger value="combat" className={tabClass}>
                {fighting && view !== "combat" ? `Combat · R${fight.round}` : "Combat"}
              </Tabs.Trigger>
            </Tabs.List>
            <button
              type="button"
              onClick={close}
              aria-label="Fermer le panneau"
              title="Fermer le panneau (Échap)"
              className="grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>
          <Tabs.Content value="livre" className="panel-fade min-h-0 flex-1 overflow-y-auto p-4 pb-24 outline-none xl:pb-4">
            <BookPanel entries={entries} characters={characters} />
          </Tabs.Content>
          <Tabs.Content value="combat" className="panel-fade min-h-0 flex-1 overflow-y-auto p-4 pb-24 outline-none xl:pb-4">
            <CombatPanel creatures={creatures} />
          </Tabs.Content>
        </Tabs.Root>
      </aside>
    </>
  );
}

const tabClass =
  "h-9 min-w-24 rounded-full px-4 text-base whitespace-nowrap transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground";

/**
 * Book, combat and table settings, under the MJ portrait on the "Personnages"
 * line. Once that line scrolls away, a copy stays pinned at the top right.
 */
export function MjToolButtons({ settingsLabel, nbWaiting }: { settingsLabel: string; nbWaiting: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPinned(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div ref={ref} className="flex shrink-0 items-center gap-2">
        <Tools settingsLabel={settingsLabel} nbWaiting={nbWaiting} />
      </div>
      {pinned && (
        <div className="panel-fade fixed top-3 right-[calc(var(--mj-panel-offset,0px)+1rem)] z-30 flex items-center gap-2 rounded-full bg-background/90 p-1.5 shadow-lg backdrop-blur-sm transition-[right] duration-[260ms] sm:right-[calc(var(--mj-panel-offset,0px)+1.5rem)]">
          <Tools settingsLabel={settingsLabel} nbWaiting={nbWaiting} />
        </div>
      )}
    </>
  );
}

function Tools({ settingsLabel, nbWaiting }: { settingsLabel: string; nbWaiting: number }) {
  const { tab, setTab } = useMjPanel();
  const pill = (on: boolean) =>
    cn(
      "flex h-11 items-center gap-2 rounded-full border px-3.5 text-[0.95rem] transition-colors sm:px-4",
      on ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-accent",
    );
  return (
    <>
      <button type="button" onClick={() => setTab("livre")} aria-pressed={tab === "livre"} className={pill(tab === "livre")}>
        <BookOpen className="size-[18px]" />
        <span className="max-sm:sr-only">Livre du MJ</span>
      </button>
      <button type="button" onClick={() => setTab("combat")} aria-pressed={tab === "combat"} className={pill(tab === "combat")}>
        <Swords className="size-[18px]" />
        <span className="max-sm:sr-only">Combat</span>
      </button>
      {/* Rare gestures (players, invitations) live on their own page; the dot says when one is due */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            href="/mj/reglages"
            aria-label={settingsLabel}
            className="relative grid size-11 place-items-center rounded-full border border-input transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Settings className="size-5" />
            {nbWaiting > 0 && <span aria-hidden className="absolute top-1 right-1 size-2.5 rounded-full bg-[#d0634b] ring-2 ring-background" />}
          </Link>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="end">
          {settingsLabel}
        </TooltipContent>
      </Tooltip>
    </>
  );
}
