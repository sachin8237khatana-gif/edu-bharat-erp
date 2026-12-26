import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { blankSlide, THEMES, type Slide, type SlideKind, type Theme } from "@/lib/edubharat/studio";
import { Area, Btn, Field, Pick } from "./bits";
import { fail, shrink, useT } from "./use-load";

const points = (body: string) => body.split("\n").map((line) => line.trim()).filter(Boolean);

/** One slide at any size: every length is a share of the slide's own width, so a phone, a TV and paper look the same. */
export function SlideView({ slide, theme, answer = false, className = "" }: { slide: Slide; theme: Theme; answer?: boolean; className?: string }) {
  const [dark, light] = THEMES[theme];
  const rows = points(slide.body);
  const size = (long: number) => (rows.join("").length > long ? "text-[2.7cqw]" : "text-[3.5cqw]");
  const list = (items: string[], look: string) => <ul className={`grid gap-[1.5cqw] ${look}`}>{items.map((line, index) => <li key={index} className="grid grid-cols-[2.6cqw_1fr] leading-snug"><span aria-hidden className="mt-[1.35cqw] block h-[1.1cqw] w-[1.1cqw] rounded-full" style={{ background: dark }} />{line}</li>)}</ul>;
  const head = slide.title ? <h2 className="text-[5.2cqw] leading-tight font-bold text-balance" style={{ color: dark }}>{slide.title}</h2> : null;
  return (
    <div className={`slide @container relative aspect-video w-full overflow-hidden bg-white text-[#17224d] ${className}`}>
      {slide.kind === "title" ? (
        <div className="absolute inset-0 grid content-center gap-[2.4cqw] px-[8cqw] text-white" style={{ background: dark }}>
          {slide.image ? <img src={slide.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" /> : null}
          <h2 className="relative text-[8.4cqw] leading-[1.05] font-bold text-balance">{slide.title}</h2>
          {rows.map((line, index) => <p key={index} className="relative text-[3.4cqw] leading-snug text-white/90">{line}</p>)}
        </div>
      ) : slide.kind === "question" ? (
        <div className="absolute inset-0 grid content-center gap-[3cqw] px-[8cqw]" style={{ background: light }}>
          <h2 className="text-[5.8cqw] leading-tight font-bold text-balance" style={{ color: dark }}>{slide.title}</h2>
          {rows.length ? <ol className="grid grid-cols-2 gap-x-[4cqw] gap-y-[1.6cqw] text-[3.4cqw]">{rows.map((line, index) => <li key={index}><strong style={{ color: dark }}>{"ABCDEF"[index] ?? index + 1}.</strong> {line}</li>)}</ol> : null}
          {slide.side ? <p className={`rounded-[1.4cqw] px-[3cqw] py-[1.8cqw] text-[3.6cqw] font-semibold text-white ${answer ? "" : "invisible"}`} style={{ background: dark }}>{slide.side}</p> : null}
        </div>
      ) : slide.kind === "photo" ? (
        <div className="absolute inset-0 grid grid-cols-2">
          <div className="grid content-center gap-[2.6cqw] p-[5cqw]">{head}{list(rows, rows.join("").length > 160 ? "text-[2.4cqw]" : "text-[2.9cqw]")}</div>
          {slide.image ? <img src={slide.image} alt="" className="h-full min-h-0 w-full object-cover" /> : <div className="grid place-items-center text-[3cqw]" style={{ background: light, color: dark }}><ImagePlus aria-hidden className="h-[9cqw] w-[9cqw]" /></div>}
        </div>
      ) : (
        <div className="absolute inset-0 grid content-start gap-[3cqw] px-[6cqw] pt-[6cqw]">
          {head}
          {slide.kind === "two" ? <div className="grid grid-cols-2 gap-[5cqw]">{list(rows, "text-[2.9cqw]")}{list(points(slide.side), "text-[2.9cqw]")}</div> : list(rows, size(330))}
        </div>
      )}
    </div>
  );
}

/** Full screen, turned sideways where the phone allows it. An iPhone keeps the page as it is. */
export async function wideScreen() {
  try {
    await document.documentElement.requestFullscreen?.();
    await (screen.orientation as ScreenOrientation & { lock?: (way: string) => Promise<void> }).lock?.("landscape");
  } catch { /* The slides still fill the page without it. */ }
}

/** The whole screen for the class: tap, swipe or arrow keys. A question waits one tap before it shows the answer. */
export function Present({ slides, theme, start = 0, onAt, onClose }: { slides: Slide[]; theme: Theme; start?: number; onAt?: (at: number) => void; onClose: () => void }) {
  const { t } = useT();
  const [at, setAt] = useState(start);
  const [answer, setAnswer] = useState(false);
  const x = useRef(0);
  const slide = slides[at];
  const go = useCallback((by: number) => {
    if (by > 0 && slide?.kind === "question" && slide.side && !answer) { setAnswer(true); return; }
    const next = Math.max(0, Math.min(slides.length - 1, at + by));
    if (next !== at) { setAt(next); setAnswer(false); onAt?.(next); }
  }, [answer, at, onAt, slide, slides.length]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(event.key)) { event.preventDefault(); go(1); }
      if (["ArrowLeft", "PageUp"].includes(event.key)) { event.preventDefault(); go(-1); }
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, onClose]);
  useEffect(() => {
    void wideScreen();
    return () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); };
  }, []);
  if (!slide) return null;
  const round = "grid h-12 w-12 place-items-center rounded-full text-white/90 disabled:opacity-30";
  return (
    <div role="dialog" aria-modal="true" aria-label={t("Slides", "स्लाइड")} className="fixed inset-0 z-50 flex flex-col bg-[#0b1020]">
      <button type="button" aria-label={t("Next slide", "अगली स्लाइड")} className="grid min-h-0 flex-1 place-items-center" onClick={() => go(1)} onTouchStart={(event) => { x.current = event.touches[0]!.clientX; }} onTouchEnd={(event) => { const by = event.changedTouches[0]!.clientX - x.current; if (Math.abs(by) > 50) { event.preventDefault(); go(by < 0 ? 1 : -1); } }}>
        <span className="block w-full max-w-[calc((100dvh-4rem)*16/9)] text-left"><SlideView slide={slide} theme={theme} answer={answer} /></span>
      </button>
      <div className="flex h-16 shrink-0 items-center justify-between px-3">
        <button type="button" aria-label={t("Close slides", "स्लाइड बंद करें")} className={round} onClick={onClose}><X aria-hidden className="h-6 w-6" /></button>
        <span className="font-semibold text-white tabular-nums">{at + 1} / {slides.length}</span>
        <span className="flex"><button type="button" aria-label={t("Slide before", "पिछली स्लाइड")} className={round} disabled={!at} onClick={() => go(-1)}><ChevronLeft aria-hidden className="h-7 w-7" /></button><button type="button" aria-label={t("Forward", "आगे")} className={round} disabled={at === slides.length - 1 && (answer || !slide.side)} onClick={() => go(1)}><ChevronRight aria-hidden className="h-7 w-7" /></button></span>
      </div>
    </div>
  );
}

export function SlidesEditor({ slides, setSlides, theme }: { slides: Slide[]; setSlides: (slides: Slide[]) => void; theme: Theme }) {
  const { t } = useT();
  const [at, setAt] = useState(0);
  const index = Math.min(at, slides.length - 1);
  const slide = slides[index]!;
  const set = (next: Partial<Slide>) => setSlides(slides.map((row, n) => (n === index ? { ...row, ...next } : row)));
  const swap = (by: number) => { const next = [...slides]; const [row] = next.splice(index, 1); next.splice(index + by, 0, row!); setSlides(next); setAt(index + by); };
  const kinds: [SlideKind, string][] = [["title", t("Opening", "शुरुआत")], ["points", t("Points", "बिंदु")], ["photo", t("Points and photo", "बिंदु और फ़ोटो")], ["two", t("Two columns", "दो कॉलम")], ["question", t("Question", "प्रश्न")]];
  return (
    <div>
      <SlideView slide={slide} theme={theme} answer className="rounded-xl shadow-lift" />
      <div className="no-bar -mx-4 my-3 flex gap-2 overflow-x-auto px-4 py-1" role="tablist" aria-label={t("All slides", "सभी स्लाइड")}>
        {slides.map((row, n) => <button key={n} type="button" role="tab" aria-selected={n === index} aria-label={t(`Slide ${n + 1}`, `स्लाइड ${n + 1}`)} onClick={() => setAt(n)} className={`w-24 shrink-0 overflow-hidden rounded-lg text-left ${n === index ? "ring-2 ring-blue ring-offset-2 ring-offset-bg" : "border border-line"}`}><SlideView slide={row} theme={theme} /></button>)}
        <button type="button" aria-label={t("Add a slide", "स्लाइड जोड़ें")} disabled={slides.length >= 60} onClick={() => { const next = [...slides]; next.splice(index + 1, 0, blankSlide("points")); setSlides(next); setAt(index + 1); }} className="grid w-16 shrink-0 place-items-center rounded-lg border border-dashed border-muted text-muted"><Plus aria-hidden className="h-6 w-6" /></button>
      </div>
      <div className="grid gap-2">
        <Pick label={t("This slide shows", "इस स्लाइड में")} items={kinds} value={slide.kind} onChange={(kind) => set({ kind: kind as SlideKind })} />
        <Field label={slide.kind === "question" ? t("Question", "प्रश्न") : t("Heading", "शीर्षक")} maxLength={160} value={slide.title} onChange={(event) => set({ title: event.target.value })} />
        <Area label={slide.kind === "question" ? t("Choices, one on each line. Leave empty if none.", "विकल्प, हर लाइन में एक। न हों तो ख़ाली छोड़ें।") : slide.kind === "two" ? t("Left column, one point on each line", "बायाँ कॉलम, हर लाइन में एक बिंदु") : t("One point on each line", "हर लाइन में एक बिंदु")} maxLength={1500} value={slide.body} onChange={(event) => set({ body: event.target.value })} />
        {slide.kind === "two" ? <Area label={t("Right column", "दायाँ कॉलम")} maxLength={1500} value={slide.side} onChange={(event) => set({ side: event.target.value })} /> : null}
        {slide.kind === "question" ? <Field label={t("Answer, shown on the next tap", "जवाब, अगले टैप पर दिखेगा")} maxLength={600} value={slide.side} onChange={(event) => set({ side: event.target.value })} /> : null}
        {slide.kind === "photo" || slide.kind === "title" ? (
          <div className="flex gap-2">
            <label className="relative inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 font-semibold"><ImagePlus aria-hidden className="h-5 w-5" />{slide.image ? t("Change photo", "फ़ोटो बदलें") : t("Add photo", "फ़ोटो जोड़ें")}
              <input type="file" accept="image/*" aria-label={t("Slide photo", "स्लाइड की फ़ोटो")} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void shrink(file, 1100, 250_000).then((image) => set({ image })).catch(fail); }} />
            </label>
            {slide.image ? <Btn kind="ghost" onClick={() => set({ image: "" })}>{t("Remove photo", "फ़ोटो हटाएँ")}</Btn> : null}
          </div>
        ) : null}
        <div className="flex gap-2">
          <Btn kind="line" aria-label={t("Move slide earlier", "स्लाइड पहले करें")} disabled={!index} onClick={() => swap(-1)}><ArrowUp aria-hidden className="h-5 w-5" /></Btn>
          <Btn kind="line" aria-label={t("Move slide later", "स्लाइड बाद में करें")} disabled={index === slides.length - 1} onClick={() => swap(1)}><ArrowDown aria-hidden className="h-5 w-5" /></Btn>
          <Btn kind="ghost" className="ml-auto text-berry!" disabled={slides.length < 2} onClick={() => { setSlides(slides.filter((_, n) => n !== index)); setAt(Math.max(0, index - 1)); }}><Trash2 aria-hidden className="h-5 w-5" />{t("Remove slide", "स्लाइड हटाएँ")}</Btn>
        </div>
      </div>
    </div>
  );
}

/** Only for paper: each slide on its own sheet. The browser's "Save as PDF" makes the file. */
export function PrintSlides({ slides, theme }: { slides: Slide[]; theme: Theme }) {
  return <div aria-hidden className="print-slides hidden">{slides.map((slide, index) => <SlideView key={index} slide={slide} theme={theme} answer />)}</div>;
}
