import { useState } from "react";

/**
 * What a person has typed on a login page, kept for this tab only. People leave the page to copy a password or read a
 * code, and a phone short of memory may then load the page again. A password or a code is never written here.
 */
const AHEAD = "eb-login:";
const FRESH_MS = 20 * 60 * 1000;

export function readDraft<T>(key: string): T | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(AHEAD + key) ?? "null") as { at: number; value: T } | null;
    return saved && Date.now() - saved.at < FRESH_MS ? saved.value : null;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, value: unknown) {
  try { sessionStorage.setItem(AHEAD + key, JSON.stringify({ at: Date.now(), value })); } catch { /* The page still works from memory. */ }
}

export function clearDrafts() {
  try { for (const key of Object.keys(sessionStorage)) if (key.startsWith(AHEAD)) sessionStorage.removeItem(key); } catch { /* Nothing was kept. */ }
}

/** useState that survives a reload of this tab. */
export function useDraft<T>(key: string, start: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => readDraft<T>(key) ?? start);
  return [value, (next) => { setValue(next); writeDraft(key, next); }];
}
