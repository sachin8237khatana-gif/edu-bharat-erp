import { useEffect, useRef } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { hasSavedWorkspace } from "./saved-workspace";

const HOLD = "eb-hold";
const FRESH_MS = 3 * 60 * 1000;
/** Just after a person returns to the app, a step back is the phone's doing and not theirs. */
const RETURN_MS = 1500;

type Hold = { path: string; at: number };

function readHold(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(HOLD) ?? "null") as Hold | null;
    return saved && worthHolding(saved.path) && Date.now() - saved.at < FRESH_MS ? saved.path : null;
  } catch {
    return null;
  }
}

export function writeHold(path: string) {
  try { localStorage.setItem(HOLD, JSON.stringify({ path, at: Date.now() } satisfies Hold)); } catch { /* Private mode can refuse storage. */ }
}

function dropHold() {
  try { localStorage.removeItem(HOLD); } catch { /* Nothing was kept. */ }
}

const here = () => window.location.pathname + window.location.search;
/** A desk, or a login with the kind of person already chosen. */
const worthHolding = (path: unknown): path is string => typeof path === "string" && (/^\/(app|super-admin)(\?|\/|$)/.test(path) || /^\/login\?.*\bas=/.test(path));
const installed = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/**
 * Keeps the open screen when Android puts the app in the background and then steps back in its history. It acts only in
 * the moment after a return, and in the installed app, which always opens on the first page. A person who leaves a
 * screen on purpose is never sent back to it.
 */
export function HoldPlace() {
  const router = useRouter();
  const path = useRouterState({ select: (state) => state.location.pathname + state.location.searchStr });

  const opened = useRef(false);
  const left = useRef<{ path: string | null; at: number }>({ path: null, at: 0 });
  useEffect(() => {
    const first = !opened.current;
    opened.current = true;
    left.current = { path: readHold(), at: Date.now() };
    if (!worthHolding(path)) {
      // When the app opens on the first page, the step below still needs the last screen.
      if (!first || path !== "/") dropHold();
      return;
    }
    if (path === "/app" || path === "/app?") {
      const saved = readHold();
      if (saved?.startsWith("/app?")) {
        void router.navigate({ href: saved, replace: true });
        return;
      }
    }
    writeHold(path);
  }, [path, router]);

  useEffect(() => {
    let away = false;
    let timer = 0;
    const markAway = () => { away = true; window.clearTimeout(timer); };
    const markBack = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { away = false; }, RETURN_MS);
      const saved = readHold();
      if (saved && saved === here()) writeHold(saved);
    };
    const restore = (saved: string | null) => { if (saved && here() !== saved) void router.navigate({ href: saved, replace: true }); };
    // The screen that was open is one step ahead. Going forward keeps the person's own steps back as they were.
    let returning = false;
    const undo = (saved: string | null) => {
      if (!saved || here() === saved) return;
      returning = true;
      window.history.forward();
      window.setTimeout(() => { returning = false; restore(saved); }, 350);
    };
    // The router may already have drawn the earlier screen by now, and the effect above written its place over the held one.
    const onPop = () => { if (away && !returning) undo(Date.now() - left.current.at < 150 ? left.current.path : readHold()); };
    const onVisibility = () => { if (document.visibilityState === "hidden") markAway(); else markBack(); };

    if (here() === "/") {
      const saved = readHold();
      if (installed() && saved) restore(saved);
      else if (installed() && hasSavedWorkspace()) void router.navigate({ to: "/app", search: {}, replace: true });
      else dropHold();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", markAway);
    window.addEventListener("pageshow", markBack);
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", markAway);
      window.removeEventListener("pageshow", markBack);
      window.removeEventListener("popstate", onPop);
    };
  }, [router]);

  // After an update the old page asks for files that are gone. One reload brings the new ones.
  useEffect(() => {
    const onStale = (event: Event) => {
      // Without a network a reload would take away the screen that still works.
      if (!navigator.onLine) return;
      try {
        if (Date.now() - Number(sessionStorage.getItem("eb-fresh") ?? 0) < 60_000) return;
        sessionStorage.setItem("eb-fresh", String(Date.now()));
      } catch { return; }
      event.preventDefault();
      window.location.reload();
    };
    window.addEventListener("vite:preloadError", onStale);
    return () => window.removeEventListener("vite:preloadError", onStale);
  }, []);

  return null;
}
