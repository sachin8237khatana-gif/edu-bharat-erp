import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Scene, type SceneName } from "./art";
import { Mark } from "./bits";
import { useWords } from "./words";

export type Say = (en: string, hindi: string) => string;
type Lang = "en" | "hi";
const KEY = "eb-home-lang";

/** The language chosen on this phone, or null when nobody has chosen yet. */
export function chosenLang(): Lang | null {
  try { const saved = localStorage.getItem(KEY); return saved === "hi" || saved === "en" ? saved : null; } catch { return null; }
}
export function keepLang(next: Lang) {
  try { localStorage.setItem(KEY, next); } catch { /* Only a convenience. */ }
}

/** English or Hindi for the pages before sign-in. The choice is kept on this phone only. */
export function useSay() {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => { if ((chosenLang() ?? (navigator.language.toLowerCase().startsWith("hi") ? "hi" : "en")) === "hi") setLang("hi"); }, []);
  useWords(lang);
  const hi = lang === "hi";
  const t: Say = (en, hindi) => (hi ? hindi : en);
  const choose = (next: Lang) => { setLang(next); keepLang(next); };
  return { lang, hi, t, choose };
}
export type Speech = ReturnType<typeof useSay>;

/** Both languages side by side, the chosen one filled in. */
export function LangSwitch({ lang, choose, className = "bg-surface shadow-lift" }: { lang: Lang; choose: (next: Lang) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Language / भाषा" className={`flex shrink-0 rounded-full p-1 text-ink ${className}`}>
      {([["en", "EN", "English"], ["hi", "हिं", "हिन्दी"]] as const).map(([id, short, name]) => <button key={id} type="button" role="radio" aria-checked={lang === id} aria-label={name} onClick={() => choose(id)} className={`min-h-9 rounded-full px-3 font-semibold ${lang === id ? "bg-[#22346f] text-white" : ""}`}>{short}</button>)}
    </div>
  );
}

export function PublicTop({ say, children }: { say: Speech; children?: ReactNode }) {
  return (
    <header className="relative mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 text-[#17224d]">
      <Link to="/" className="flex min-h-11 items-center gap-2.5"><Mark className="h-9 w-9" /><span className="text-xl font-bold">Edu Bharat</span></Link>
      <LangSwitch lang={say.lang} choose={say.choose} className="ml-auto bg-white/70" />
      {children}
    </header>
  );
}

/** A form page before sign-in: the drawing on top, the words in its sky, the form on a sheet that overlaps it. */
export function PublicPage({ say, scene, title, sub, wide = false, children }: { say: Speech; scene: SceneName; title: string; sub?: string; wide?: boolean; children: ReactNode }) {
  const width = wide ? "max-w-2xl" : "max-w-md";
  return (
    <main lang={say.lang} className="min-h-dvh bg-bg text-ink">
      <div className="relative h-80 overflow-hidden bg-[#bfe3f7] text-[#17224d]">
        <Scene name={scene} className="absolute inset-x-0 bottom-0 h-46 w-full md:h-56" />
        <PublicTop say={say} />
        <div className={`relative mx-auto px-4 pt-1 ${width}`}>
          <h1 className="max-w-[19rem] text-[2.2rem] leading-[1.08] font-bold">{title}</h1>
          {sub ? <p className="mt-2 max-w-[13rem] text-lg leading-snug">{sub}</p> : null}
        </div>
      </div>
      <div className={`relative mx-auto -mt-9 px-3 pb-12 ${width}`}>{children}</div>
    </main>
  );
}
