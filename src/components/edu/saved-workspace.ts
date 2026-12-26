import type { Workspace } from "@/lib/edubharat/types";

/** The last workspace this phone showed. It opens the app at once while the new one is on its way, and offline. */
const KEY = "eb-ws-v2";
type Saved = { user: string; ws: Workspace };

export function readSavedWorkspace(): Saved | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    // A copy of a thousand children freezes the phone while it is read. Open from the server instead.
    if (!raw || raw.length > 500_000) {
      if (raw) localStorage.removeItem(KEY);
      return null;
    }
    const saved = JSON.parse(raw) as Saved | null;
    return saved?.user && saved.ws?.profile ? saved : null;
  } catch {
    return null;
  }
}

export function hasSavedWorkspace(): boolean {
  try { return localStorage.getItem(KEY) !== null; } catch { return false; }
}

export function saveWorkspace(user: string, ws: Workspace) {
  const write = () => {
    try {
      localStorage.removeItem("eb-ws-v1");
      if (ws.learners.length > 400) {
        localStorage.removeItem(KEY);
        return;
      }
      const raw = JSON.stringify({ user, ws } satisfies Saved);
      if (raw.length < 500_000) localStorage.setItem(KEY, raw);
      else localStorage.removeItem(KEY);
    } catch {
      dropSavedWorkspace();
    }
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(write, { timeout: 2500 });
  else setTimeout(write, 1);
}

export function dropSavedWorkspace() {
  try { localStorage.removeItem(KEY); localStorage.removeItem("eb-ws-v1"); } catch { /* Nothing was kept. */ }
}
