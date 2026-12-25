import { useEffect } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";

const HOLD = "eb-hold";
const FRESH_MS = 3 * 60 * 1000;

type Hold = { path: string; at: number };

function readHold(): Hold | null {
  try {
    const raw = localStorage.getItem(HOLD);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Hold;
    if (!parsed?.path || !parsed.path.startsWith("/")) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeHold(path: string) {
  try {
    localStorage.setItem(HOLD, JSON.stringify({ path, at: Date.now() } satisfies Hold));
  } catch {
    // Private mode can reject storage. The page still works.
  }
}

function here() {
  return window.location.pathname + window.location.search;
}

function isWorkspace(path: string) {
  return path.startsWith("/app") || path.startsWith("/super-admin");
}

/** Keep the open desk when Android backgrounds the tab and then pops history. */
export function HoldPlace() {
  const router = useRouter();
  const path = useRouterState({
    select: (state) => state.location.pathname + state.location.searchStr,
  });

  useEffect(() => {
    if (!isWorkspace(path)) return;
    if (path === "/app" || path === "/app?") {
      const saved = readHold();
      if (saved && saved.path.startsWith("/app?") && Date.now() - saved.at < FRESH_MS) {
        void router.navigate({ href: saved.path, replace: true });
        return;
      }
    }
    writeHold(path);
  }, [path, router]);

  useEffect(() => {
    let away = false;
    let timer = 0;
    const markAway = () => {
      away = true;
      window.clearTimeout(timer);
    };
    const markBack = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        away = false;
      }, 1500);
    };
    const restore = () => {
      const saved = readHold();
      if (!saved || Date.now() - saved.at > FRESH_MS || !isWorkspace(saved.path)) return;
      if (here() === saved.path) return;
      void router.navigate({ href: saved.path, replace: true });
    };
    const onPop = () => {
      if (away) restore();
    };
    const onShow = () => {
      const wasAway = away;
      markBack();
      if (wasAway) restore();
    };
    const onBoot = () => {
      const saved = readHold();
      if (!saved || Date.now() - saved.at > FRESH_MS || !isWorkspace(saved.path)) return;
      const current = here();
      if (current === "/" || current === "/login" || current.startsWith("/login?")) restore();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") markAway();
      else markBack();
    };
    onBoot();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", markAway);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", markAway);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("popstate", onPop);
    };
  }, [router]);

  return null;
}
