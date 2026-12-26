import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { chosenLang } from "@/components/edu/public";
import { trLine } from "@/components/edu/words";

/** A page that could not be drawn says so in the reader's language and offers a way on. */
export function AppErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const hi = (chosenLang() ?? (typeof window !== "undefined" && navigator.language.toLowerCase().startsWith("hi") ? "hi" : "en")) === "hi";
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  // After an update the old page may ask for a file that is gone. Only a full load brings the new one.
  const gone = /dynamically imported module|module script|preload/i.test(message);
  const again = () => { if (gone) window.location.reload(); else { reset(); void router.invalidate(); } };
  return (
    <main lang={hi ? "hi" : "en"} className="grid min-h-dvh place-items-center bg-bg px-6 text-center text-ink">
      <div className="max-w-sm">
        <h1 className="text-[1.75rem] leading-tight">{hi ? "यह पेज नहीं खुला" : "This page did not open"}</h1>
        <p className="mt-2 break-words text-muted">{gone || !message ? (hi ? "नेटवर्क देखें और फिर कोशिश करें।" : "Check the network and try again.") : trLine(message)}</p>
        <button type="button" onClick={again} className="mt-5 min-h-13 w-full rounded-xl bg-green px-5 text-lg font-semibold text-green-ink">{hi ? "फिर कोशिश करें" : "Try again"}</button>
        <a href="/" className="mt-2 inline-flex min-h-11 items-center font-semibold text-blue">{hi ? "पहले पेज पर जाएँ" : "Go to the first page"}</a>
      </div>
    </main>
  );
}
