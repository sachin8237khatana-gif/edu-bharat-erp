import { useEffect, useSyncExternalStore } from "react";
import { toast as raw } from "sonner";
import { fillWords, findWords, type Words } from "@/lib/edubharat/words";

/**
 * Hindi for the app's own words. tr("Save settings") gives the English back, or the Hindi when the reader chose Hindi.
 * The Hindi list is large, so a phone downloads it only when it is needed. Until it arrives the English shows.
 * The language here belongs to one browser tab. The server never sets it, so two readers cannot mix.
 */
let lang: "en" | "hi" = "en";
let list: Words | null = null;
let coming: Promise<void> | null = null;
let turn = 0;
const watchers = new Set<() => void>();
const watch = (tell: () => void) => { watchers.add(tell); return () => { watchers.delete(tell); }; };

function bring() {
  coming ??= import("./words-hi").then((file) => { list = file.default; turn += 1; watchers.forEach((tell) => tell()); }).catch(() => { coming = null; });
  return coming;
}

/** Sets the language for tr() below this component, and draws again when the Hindi list arrives. */
export function useWords(next: "en" | "hi") {
  if (typeof window !== "undefined") lang = next;
  useEffect(() => { if (next === "hi" && !list) void bring(); }, [next]);
  return useSyncExternalStore(watch, () => turn, () => 0);
}

/** {0}, {1} in the text stand for the values that follow. */
export function tr(text: string, ...values: unknown[]): string {
  return fillWords((lang === "hi" && list ? findWords(list, text) : null) ?? text, values);
}

/** A finished sentence from the app's own code, such as an error. Numbers and names inside it are kept. */
export function trLine(text: string): string {
  return (lang === "hi" && list ? findWords(list, text, "all") : null) ?? text;
}

/** A saved notice or activity line. It may be a person's own words, so only the app's known lines are changed. */
export function trNote(text: string): string {
  return (lang === "hi" && list ? findWords(list, text, "note") : null) ?? text;
}

type Extra = Parameters<typeof raw>[1];
const said = (text: unknown) => (typeof text === "string" ? trLine(text) : (text as string));
/** The same small messages as sonner, in the reader's language. */
export const toast = Object.assign((text: string, extra?: Extra) => raw(said(text), extra), {
  success: (text: string, extra?: Extra) => raw.success(said(text), extra),
  error: (text: string, extra?: Extra) => raw.error(said(text), extra),
  info: (text: string, extra?: Extra) => raw.info(said(text), extra),
});
