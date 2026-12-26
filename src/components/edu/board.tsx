import { ArrowUpRight, Baseline, Circle, Download, Eraser, Highlighter, Maximize, Minus, PenLine, Plus, Redo2, Square, Trash2, Undo2, X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BOARD, PAPERS, type BoardPage, type Ink, type Paper, type XY } from "@/lib/edubharat/studio";
import { Btn, Check, Field, Pick } from "./bits";
import { wideScreen } from "./slides";
import { useT } from "./use-load";
import { toast } from "./words";

const COLORS = ["#17224d", "#c0273a", "#2549c9", "#14694b", "#d97706", "#7c3aed", "#ffffff"];
const COLOR_NAMES = ["navy", "red", "blue", "green", "orange", "purple", "white"];
type Tool = "pen" | "glow" | "erase" | "line" | "arrow" | "box" | "oval" | "text";

function paper(draw: CanvasRenderingContext2D, bg: Paper) {
  const { w, h } = BOARD;
  draw.fillStyle = bg === "green" ? "#17483a" : "#ffffff";
  draw.fillRect(0, 0, w, h);
  const rule = (step: number, color: string, width: number, both: boolean) => {
    draw.strokeStyle = color;
    draw.lineWidth = width;
    draw.beginPath();
    for (let y = step; y < h; y += step) { draw.moveTo(0, y); draw.lineTo(w, y); }
    if (both) for (let x = step; x < w; x += step) { draw.moveTo(x, 0); draw.lineTo(x, h); }
    draw.stroke();
  };
  if (bg === "ruled") rule(80, "#c4d2f0", 2, false);
  if (bg === "squares") rule(50, "#d5dff3", 1.5, true);
  if (bg === "graph") {
    rule(50, "#d5e6dd", 1.5, true);
    draw.strokeStyle = "#56617f";
    draw.lineWidth = 3;
    draw.beginPath();
    draw.moveTo(0, h / 2); draw.lineTo(w, h / 2); draw.moveTo(w / 2, 0); draw.lineTo(w / 2, h);
    draw.stroke();
    draw.fillStyle = "#56617f";
    draw.font = "22px Anek, sans-serif";
    for (let n = -15; n <= 15; n += 1) if (n && n % 2 === 0) draw.fillText(String(n), w / 2 + n * 50 - 8, h / 2 + 26);
    for (let n = -9; n <= 9; n += 1) if (n && n % 2 === 0) draw.fillText(String(n), w / 2 + 8, h / 2 - n * 50 + 8);
  }
}

function stroke(draw: CanvasRenderingContext2D, item: Ink) {
  draw.save();
  draw.strokeStyle = item.c;
  draw.fillStyle = item.c;
  draw.lineCap = "round";
  draw.lineJoin = "round";
  if (item.t === "text") {
    draw.font = `600 ${item.s}px Anek, sans-serif`;
    draw.textBaseline = "top";
    item.x.split("\n").forEach((line, index) => draw.fillText(line, item.at[0], item.at[1] + index * item.s * 1.25));
  } else if (item.t === "pen" || item.t === "glow") {
    if (item.t === "glow") { draw.globalAlpha = 0.35; draw.lineCap = "butt"; }
    draw.lineWidth = item.w;
    draw.beginPath();
    const [first, ...rest] = item.p;
    draw.moveTo(first![0], first![1]);
    if (!rest.length) draw.lineTo(first![0] + 0.1, first![1]);
    rest.forEach((at, index) => { const next = rest[index + 1]; if (next) draw.quadraticCurveTo(at[0], at[1], (at[0] + next[0]) / 2, (at[1] + next[1]) / 2); else draw.lineTo(at[0], at[1]); });
    draw.stroke();
  } else {
    const { a, b } = item;
    draw.lineWidth = item.w;
    draw.beginPath();
    if (item.t === "box") draw.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
    else if (item.t === "oval") draw.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[0] - b[0]) / 2, Math.abs(a[1] - b[1]) / 2, 0, 0, Math.PI * 2);
    else {
      draw.moveTo(a[0], a[1]); draw.lineTo(b[0], b[1]);
      if (item.t === "arrow") {
        const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
        for (const side of [-0.45, 0.45]) { draw.moveTo(b[0], b[1]); draw.lineTo(b[0] - Math.cos(angle + side) * (18 + item.w * 3), b[1] - Math.sin(angle + side) * (18 + item.w * 3)); }
      }
    }
    draw.stroke();
  }
  draw.restore();
}

export function drawPage(canvas: HTMLCanvasElement, page: BoardPage, extra?: Ink | null) {
  const draw = canvas.getContext("2d");
  if (!draw) return;
  draw.setTransform(canvas.width / BOARD.w, 0, 0, canvas.height / BOARD.h, 0, 0);
  paper(draw, page.bg);
  for (const item of page.ink) stroke(draw, item);
  if (extra) stroke(draw, extra);
}

/** How far a tap is from an item, so the eraser removes the line it touches. */
function touches(item: Ink, at: XY, reach: number): boolean {
  const near = (p: XY, q: XY) => {
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const part = Math.max(0, Math.min(1, ((at[0] - p[0]) * dx + (at[1] - p[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(at[0] - p[0] - part * dx, at[1] - p[1] - part * dy) < reach;
  };
  if (item.t === "text") return at[0] > item.at[0] - reach && at[0] < item.at[0] + Math.max(...item.x.split("\n").map((line) => line.length)) * item.s * 0.55 + reach && at[1] > item.at[1] - reach && at[1] < item.at[1] + item.x.split("\n").length * item.s * 1.25 + reach;
  if (item.t === "pen" || item.t === "glow") return item.p.some((p, index) => near(p, item.p[index + 1] ?? p));
  const { a, b } = item;
  if (item.t === "box") { const c: XY = [b[0], a[1]], d: XY = [a[0], b[1]]; return near(a, c) || near(c, b) || near(b, d) || near(d, a); }
  if (item.t === "oval") {
    const rx = Math.abs(a[0] - b[0]) / 2 || 1, ry = Math.abs(a[1] - b[1]) / 2 || 1;
    return Math.abs(Math.hypot((at[0] - (a[0] + b[0]) / 2) / rx, (at[1] - (a[1] + b[1]) / 2) / ry) - 1) * Math.min(rx, ry) < reach;
  }
  return near(a, b);
}

function useCanvas(page: BoardPage, extra: React.RefObject<Ink | null> | null) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = useCallback(() => { if (canvas.current) drawPage(canvas.current, page, extra?.current); }, [page, extra]);
  useEffect(() => {
    paint();
    // The first paint can come before the font, which matters for Hindi text.
    void document.fonts?.ready.then(paint);
  }, [paint]);
  return { canvas, paint };
}

export function BoardPicture({ page, className = "" }: { page: BoardPage; className?: string }) {
  const { canvas } = useCanvas(page, null);
  return <canvas ref={canvas} width={BOARD.w} height={BOARD.h} className={`aspect-[8/5] w-full rounded-card bg-white shadow-lift ${className}`} />;
}

export function savePng(canvas: HTMLCanvasElement, name: string) {
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${name.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60) || "board"}.png`;
  link.click();
}

/** The writing surface: pen, highlighter, shapes and text on up to 40 pages, with undo. Fills the screen on a smart TV or a turned phone. */
export function BoardEditor({ pages, setPages, title }: { pages: BoardPage[]; setPages: (pages: BoardPage[]) => void; title: string }) {
  const { t } = useT();
  const [at, setAt] = useState(0);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState(COLORS[0]!);
  const [width, setWidth] = useState(6);
  const [words, setWords] = useState("");
  const [full, setFull] = useState(false);
  const index = Math.min(at, pages.length - 1);
  const page = pages[index]!;
  const wet = useRef<Ink | null>(null);
  const { canvas, paint } = useCanvas(page, wet);
  const past = useRef(new Map<number, Ink[][]>());
  const undone = useRef(new Map<number, Ink[][]>());
  const [, tick] = useState(0);
  const down = useRef<{ id: number; pen: boolean } | null>(null);
  const penSeen = useRef(false);
  const latest = useRef(page);
  latest.current = page;

  function change(next: Partial<BoardPage>, remember = true) {
    if (remember && next.ink) {
      past.current.set(index, [...(past.current.get(index) ?? []), latest.current.ink].slice(-60));
      undone.current.set(index, []);
    }
    latest.current = { ...latest.current, ...next };
    const fresh = latest.current;
    setPages(pages.map((row, n) => (n === index ? fresh : row)));
  }
  function step(from: Map<number, Ink[][]>, to: Map<number, Ink[][]>) {
    const list = from.get(index) ?? [];
    const ink = list.at(-1);
    if (!ink) return;
    from.set(index, list.slice(0, -1));
    to.set(index, [...(to.get(index) ?? []), page.ink]);
    change({ ink }, false);
    tick((n) => n + 1);
  }
  const place = (event: React.PointerEvent): XY => {
    const box = canvas.current!.getBoundingClientRect();
    return [Math.round(((event.clientX - box.left) / box.width) * BOARD.w), Math.round(((event.clientY - box.top) / box.height) * BOARD.h)];
  };
  function erase(point: XY) {
    const ink = latest.current.ink.filter((item) => !touches(item, point, 22));
    if (ink.length !== latest.current.ink.length) change({ ink });
  }
  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    const pen = event.pointerType === "pen";
    if (pen) penSeen.current = true;
    // With a stylus in use, the hand resting on the glass must not draw.
    if (down.current || (penSeen.current && !pen && event.pointerType === "touch") || event.button > 0) return;
    event.preventDefault();
    const point = place(event);
    if (tool === "text") {
      if (!words.trim()) { toast(t("Write the words below first, then tap the board.", "पहले नीचे शब्द लिखें, फिर बोर्ड दबाएँ।")); return; }
      change({ ink: [...page.ink, { t: "text", c: color, s: 28 + width * 5, at: point, x: words.trim() }] });
      setWords("");
      return;
    }
    canvas.current!.setPointerCapture(event.pointerId);
    down.current = { id: event.pointerId, pen };
    if (tool === "erase") { erase(point); return; }
    wet.current = tool === "pen" || tool === "glow" ? { t: tool, c: color, w: tool === "glow" ? 30 + width * 2 : width, p: [point] } : { t: tool, c: color, w: width, a: point, b: point };
    paint();
  }
  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (down.current?.id !== event.pointerId) return;
    const point = place(event);
    if (tool === "erase") { erase(point); return; }
    const item = wet.current;
    if (!item) return;
    if (item.t === "pen" || item.t === "glow") {
      const before = item.p.at(-1)!;
      if (Math.hypot(point[0] - before[0], point[1] - before[1]) < 3) return;
      item.p.push(point);
    } else if (item.t !== "text") item.b = point;
    paint();
  }
  function end(event: React.PointerEvent<HTMLCanvasElement>) {
    if (down.current?.id !== event.pointerId) return;
    down.current = null;
    const item = wet.current;
    wet.current = null;
    if (item && (item.t === "pen" || item.t === "glow" || (item.t !== "text" && Math.hypot(item.a[0] - item.b[0], item.a[1] - item.b[1]) > 6))) change({ ink: [...page.ink, item] });
    else paint();
  }
  const tools: [Tool, string, LucideIcon][] = [["pen", t("Pen", "पेन"), PenLine], ["glow", t("Highlighter", "हाइलाइटर"), Highlighter], ["erase", t("Eraser", "रबर"), Eraser], ["line", t("Line", "रेखा"), Minus], ["arrow", t("Arrow", "तीर"), ArrowUpRight], ["box", t("Box", "आयत"), Square], ["oval", t("Circle", "वृत्त"), Circle], ["text", t("Text", "शब्द"), Baseline]];
  const round = "grid h-11 w-11 shrink-0 place-items-center rounded-xl";
  return (
    <div className={full ? "fixed inset-0 z-50 flex flex-col overflow-auto bg-bg p-2" : ""}>
      <div className="no-bar -mx-1 flex gap-1 overflow-x-auto px-1 pb-2" role="toolbar" aria-label={t("Board tools", "बोर्ड के औज़ार")}>
        {tools.map(([id, label, Icon]) => <button key={id} type="button" aria-label={label} aria-pressed={tool === id} onClick={() => setTool(id)} className={`${round} ${tool === id ? "bg-navy text-white" : "bg-surface shadow-lift"}`}><Icon aria-hidden className="h-5 w-5" /></button>)}
        <span aria-hidden className="mx-1 w-px shrink-0 bg-line" />
        <button type="button" aria-label={t("Undo", "वापस")} disabled={!past.current.get(index)?.length} onClick={() => step(past.current, undone.current)} className={`${round} bg-surface shadow-lift disabled:opacity-40`}><Undo2 aria-hidden className="h-5 w-5" /></button>
        <button type="button" aria-label={t("Redo", "फिर से")} disabled={!undone.current.get(index)?.length} onClick={() => step(undone.current, past.current)} className={`${round} bg-surface shadow-lift disabled:opacity-40`}><Redo2 aria-hidden className="h-5 w-5" /></button>
        <button type="button" aria-label={full ? t("Leave full screen", "छोटी स्क्रीन") : t("Full screen", "पूरी स्क्रीन")} onClick={() => { setFull(!full); if (!full) void wideScreen(); else if (document.fullscreenElement) void document.exitFullscreen(); }} className={`${round} bg-surface shadow-lift`}>{full ? <X aria-hidden className="h-5 w-5" /> : <Maximize aria-hidden className="h-5 w-5" />}</button>
      </div>
      <canvas
        ref={canvas} width={BOARD.w} height={BOARD.h} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        aria-label={t("Whiteboard", "व्हाइटबोर्ड")} className={`aspect-[8/5] w-full touch-none rounded-card bg-white shadow-lift ${full ? "mx-auto max-w-[calc((100dvh-9rem)*1.6)]" : ""}`} style={{ cursor: "crosshair" }}
      />
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <div role="radiogroup" aria-label={t("Ink colour", "स्याही का रंग")} className="flex">
          {COLORS.map((value, n) => <button key={value} type="button" role="radio" aria-checked={color === value} aria-label={COLOR_NAMES[n]} onClick={() => setColor(value)} className="grid h-11 w-10 place-items-center"><span className={`block h-7 w-7 rounded-full border border-line ${color === value ? "ring-2 ring-blue ring-offset-2 ring-offset-bg" : ""}`} style={{ background: value }} /></button>)}
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm text-muted">{t("Size", "मोटाई")}<input type="range" min={2} max={24} value={width} onChange={(event) => setWidth(Number(event.target.value))} className="w-28" /></label>
      </div>
      {tool === "text" ? <Field label={t("Words to place. Tap the board where they go.", "शब्द लिखें, फिर बोर्ड पर जगह दबाएँ।")} value={words} maxLength={400} onChange={(event) => setWords(event.target.value)} /> : null}
      <div className="mt-2 grid grid-cols-[1fr_auto] items-end gap-2">
        <Pick label={t("Paper", "पन्ना")} items={PAPERS.map((id) => [id, { plain: t("White", "सफ़ेद"), ruled: t("Ruled", "लाइन वाला"), squares: t("Squares", "चौखाना"), graph: t("Graph with axes", "ग्राफ़"), green: t("Green board", "हरा बोर्ड") }[id]] as const)} value={page.bg} onChange={(bg) => { change({ bg: bg as Paper }); if (bg === "green" && color === COLORS[0]) setColor("#ffffff"); }} />
        <Btn kind="line" onClick={() => { if (canvas.current) savePng(canvas.current, `${title}-${index + 1}`); }}><Download aria-hidden className="h-5 w-5" />{t("Picture", "तस्वीर")}</Btn>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <Btn kind="line" disabled={index === 0} onClick={() => setAt(index - 1)}>{t("Before", "पिछला")}</Btn>
        <span className="text-center font-semibold tabular-nums">{t("Page", "पन्ना")} {index + 1} / {pages.length}</span>
        {index < pages.length - 1 ? <Btn kind="line" onClick={() => setAt(index + 1)}>{t("Next", "अगला")}</Btn> : <Btn kind="line" disabled={pages.length >= 40} onClick={() => { setPages([...pages, { bg: page.bg, ink: [] }]); setAt(pages.length); }}><Plus aria-hidden className="h-5 w-5" />{t("Page", "पन्ना")}</Btn>}
      </div>
      <button type="button" className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-berry disabled:opacity-40" disabled={!page.ink.length && pages.length < 2} onClick={() => {
        if (page.ink.length) change({ ink: [] });
        else { past.current.clear(); undone.current.clear(); setPages(pages.filter((_, n) => n !== index)); setAt(Math.max(0, index - 1)); }
      }}><Trash2 aria-hidden className="h-4 w-4" />{page.ink.length ? t("Clear this page", "यह पन्ना साफ़ करें") : t("Remove this page", "यह पन्ना हटाएँ")}</button>
    </div>
  );
}

export function ShareChoice({ shared, setShared, live, setLive, classLabel }: { shared: boolean; setShared: (on: boolean) => void; live?: boolean; setLive?: (on: boolean) => void; classLabel: string }) {
  const { t } = useT();
  return (
    <>
      <Check label={t(`Class ${classLabel} can open it`, `कक्षा ${classLabel} इसे खोल सके`)} on={shared} onChange={(on) => { setShared(on); if (!on) setLive?.(false); }} />
      {setLive ? <Check label={t("Show it live while I write", "लिखते समय लाइव दिखाएँ")} on={Boolean(live)} onChange={(on) => { setLive(on); if (on) setShared(true); }} /> : null}
    </>
  );
}
