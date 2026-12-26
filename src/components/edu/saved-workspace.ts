import type { Workspace } from "@/lib/edubharat/types";

/** The last workspace this phone showed. It opens the app at once while the new one is on its way, and offline. */
const KEY = "eb-ws-v2";
type Saved = { user: string; ws: Workspace };

export function readSavedWorkspace(): Saved | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    return saved?.user && saved.ws?.profile ? saved : null;
  } catch {
    return null;
  }
}

export function hasSavedWorkspace(): boolean {
  try { return localStorage.getItem(KEY) !== null; } catch { return false; }
}

export function saveWorkspace(user: string, ws: Workspace) {
  try {
    localStorage.removeItem("eb-ws-v1");
    const raw = JSON.stringify({ user, ws } satisfies Saved);
    // An older copy of a school that has outgrown the phone's storage would only show old marks.
    if (raw.length < 1_500_000) localStorage.setItem(KEY, raw); else localStorage.removeItem(KEY);
  } catch {
    dropSavedWorkspace();
  }
}

export function dropSavedWorkspace() {
  try { localStorage.removeItem(KEY); localStorage.removeItem("eb-ws-v1"); } catch { /* Nothing was kept. */ }
}
