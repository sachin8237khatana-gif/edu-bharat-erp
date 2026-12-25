import { ArrowLeft, ArrowRight, Eraser, Star, Volume2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { classStars, kidStars, saveStars } from "@/lib/edubharat/power-api";
import { isSmall } from "@/lib/edubharat/power";
import { Btn, Card, Empty, PageTitle, Pick, Waiting } from "./bits";
import { DECKS, RHYMES, type Deck, type KidCard } from "./kids-data";
import { useCampus } from "./provider";
import { useLoad, useT } from "./use-load";

/** Speaks with the phone's own voice. Nothing is sent to a server. */
let turn = 0;
function speak(parts: readonly (readonly [string, "hi" | "en"])[], onPart?: (index: number) => void, onEnd?: () => void) {
  const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
  if (!synth) { onEnd?.(); return; }
  const mine = ++turn;
  synth.cancel();
  const next = (index: number) => {
    if (mine !== turn) return;
    const part = parts[index];
    if (!part) { onEnd?.(); return; }
    onPart?.(index);
    const words = new SpeechSynthesisUtterance(part[0]);
    words.lang = part[1] === "hi" ? "hi-IN" : "en-IN";
    const voices = synth.getVoices();
    const voice = voices.find((item) => item.lang.replace("_", "-") === words.lang) ?? voices.find((item) => item.lang.startsWith(part[1]));
    if (voice) words.voice = voice;
    words.rate = 0.8;
    words.pitch = 1.1;
    // Some phones never report the end of a sentence. The timer keeps the lesson moving.
    let gone = false;
    const go = () => { if (!gone) { gone = true; clearTimeout(timer); next(index + 1); } };
    const timer = setTimeout(go, 2500 + part[0].length * 160);
    words.onend = go;
    words.onerror = go;
    synth.speak(words);
  };
  next(0);
}
function hush() { turn += 1; if (typeof window !== "undefined") window.speechSynthesis?.cancel(); }

function useVoice() {
  const [state, setState] = useState<"ok" | "none" | "no-hindi">("ok");
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) { setState("none"); return; }
    const look = () => { const all = synth.getVoices(); if (all.length) setState(all.some((voice) => voice.lang.startsWith("hi")) ? "ok" : "no-hindi"); };
    look();
    synth.addEventListener?.("voiceschanged", look);
    return () => { synth.removeEventListener?.("voiceschanged", look); hush(); };
  }, []);
  return state;
}

type Mode = { deck: Deck; mode: "learn" | "find" | "trace" } | null;

export function PlayDesk() {
  const { ws, learner } = useCampus();
  const { t } = useT();
  const voice = useVoice();
  const [open, setOpen] = useState<Mode>(null);
  const [rhyme, setRhyme] = useState("");
  const { data: stars, reload } = useLoad(learner?.id ?? "", () => kidStars());
  const [extra, setExtra] = useState<Record<string, number>>({});
  if (ws.profile.activeRole === "teacher" || ws.profile.activeRole === "school") return <ClassStars />;
  const got = (item: string) => Math.max(extra[item] ?? 0, stars?.find((row) => row.item === item)?.stars ?? 0);
  const win = (item: string, n: number) => { setExtra((old) => ({ ...old, [item]: Math.max(old[item] ?? 0, n) })); void saveStars({ data: { item, stars: n } }).then(reload).catch(() => undefined); };
  const back = () => { hush(); setOpen(null); window.scrollTo(0, 0); };
  if (open?.mode === "learn") return <Learn deck={open.deck} onBack={back} onDone={() => win(`${open.deck.id}-learn`, 3)} />;
  if (open?.mode === "find") return <Find deck={open.deck} onBack={back} onWin={(n) => win(`${open.deck.id}-find`, n)} />;
  if (open?.mode === "trace") return <Trace deck={open.deck} onBack={back} onWin={(n) => win(`${open.deck.id}-trace`, n)} />;
  const total = DECKS.reduce((sum, deck) => sum + got(`${deck.id}-learn`) + got(`${deck.id}-find`) + got(`${deck.id}-trace`), 0);
  return (
    <div>
      <header className="relative -mx-4 -mt-4 mb-4 overflow-hidden md:mx-0 md:mt-0 md:rounded-card">
        <img src="/photos/blocks.webp" alt="" className="h-44 w-full object-cover object-[60%_55%]" />
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-[#17224d] to-transparent px-4 pt-14 pb-3 text-white">
          <h1 className="text-3xl">{t("Listen and play", "सुनो और खेलो")}</h1>
          <p className="flex items-center gap-1.5 text-lg font-semibold"><Star aria-hidden className="h-5 w-5 fill-yellow text-yellow" />{total} {t("stars", "सितारे")}</p>
        </div>
      </header>
      {voice === "none" ? <p className="mb-3 rounded-card bg-yellow-tint p-3 text-sm">{t("This phone's browser cannot speak. Open the app in Chrome.", "इस फ़ोन का ब्राउज़र बोल नहीं सकता। ऐप को Chrome में खोलें।")}</p> : null}
      {voice === "no-hindi" ? <p className="mb-3 rounded-card bg-yellow-tint p-3 text-sm">{t("This phone has no Hindi voice. Add Hindi in the phone's Text-to-speech settings.", "इस फ़ोन में हिंदी आवाज़ नहीं है। फ़ोन की Text-to-speech सेटिंग में हिंदी जोड़ें।")}</p> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {DECKS.map((deck) => (
          <div key={deck.id} className="overflow-hidden rounded-3xl text-white" style={{ background: deck.color }}>
            <button type="button" onClick={() => { setOpen({ deck, mode: "learn" }); window.scrollTo(0, 0); }} className="flex w-full flex-col items-center px-2 pt-4 pb-2 transition active:scale-95">
              <span aria-hidden className="text-5xl leading-none">{deck.art}</span>
              <span className="mt-2 text-xl leading-tight font-bold">{t(deck.en, deck.hi)}</span>
              <Stars n={got(`${deck.id}-learn`)} />
            </button>
            <div className="flex border-t border-white/30 text-sm font-semibold">
              <button type="button" className="min-h-12 flex-1" onClick={() => { setOpen({ deck, mode: "find" }); window.scrollTo(0, 0); }}>{t("Find it", "ढूँढो")}</button>
              {deck.trace ? <button type="button" className="min-h-12 flex-1 border-l border-white/30" onClick={() => { setOpen({ deck, mode: "trace" }); window.scrollTo(0, 0); }}>{t("Write", "लिखो")}</button> : null}
            </div>
          </div>
        ))}
      </div>
      <h2 className="mt-6 mb-2 text-lg">{t("Rhymes", "कविताएँ")}</h2>
      {RHYMES.map((item) => <Rhyme key={item.id} item={item} on={rhyme === item.id} onPlay={(id) => setRhyme(id)} />)}
    </div>
  );
}

function Stars({ n }: { n: number }) {
  return <span className="mt-1 flex" role="img" aria-label={`${n} of 3 stars`}>{[1, 2, 3].map((i) => <Star key={i} aria-hidden className={`h-4 w-4 ${i <= n ? "fill-yellow text-yellow" : "text-white/60"}`} />)}</span>;
}

function Top({ title, step, onBack }: { title: string; step: string; onBack: () => void }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <button type="button" aria-label="Back" onClick={onBack} className="grid h-12 w-12 place-items-center rounded-full bg-surface shadow-lift"><ArrowLeft className="h-6 w-6" /></button>
      <h1 className="flex-1 text-xl">{title}</h1>
      <span className="font-semibold text-muted tabular-nums">{step}</span>
    </div>
  );
}

function Face({ card, big = true }: { card: KidCard; big?: boolean }) {
  if (card.ink) return <span aria-hidden className={`block rounded-full border-4 border-line ${big ? "h-44 w-44" : "h-16 w-16"}`} style={{ background: card.ink }} />;
  return <span className={`block leading-[1.35] font-bold ${big ? "text-[8.5rem]" : "text-6xl"}`}>{card.big}</span>;
}

function Learn({ deck, onBack, onDone }: { deck: Deck; onBack: () => void; onDone: () => void }) {
  const { t } = useT();
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(false);
  const card = deck.cards[at]!;
  const last = at === deck.cards.length - 1;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (last) doneRef.current();
    speak(card.say, undefined, () => { if (auto && !last) setAt((now) => now + 1); else if (auto) setAuto(false); });
    return hush;
  }, [at, auto, card, last]);
  return (
    <div>
      <Top title={t(deck.en, deck.hi)} step={`${at + 1}/${deck.cards.length}`} onBack={onBack} />
      <button type="button" onClick={() => speak(card.say)} aria-label={`${t("Hear", "सुनो")} ${card.word || card.big}`} className="flex min-h-[23rem] w-full flex-col items-center justify-center rounded-3xl bg-surface p-4 text-center shadow-lift active:scale-[0.99]" style={{ color: deck.color }}>
        <Face card={card} />
        {card.art ? <span aria-hidden className={`leading-snug break-all ${card.art.length > 8 ? "text-4xl" : "text-6xl"}`}>{card.art}</span> : null}
        <span className="mt-2 text-3xl font-bold text-ink">{card.word}</span>
        {card.second ? <span className="text-xl text-muted">{card.second}</span> : null}
        <Volume2 aria-hidden className="mt-3 h-7 w-7" />
      </button>
      <div className="mt-3 grid grid-cols-[4rem_1fr_4rem] gap-2">
        <button type="button" aria-label={t("Before", "पिछला")} disabled={!at} onClick={() => setAt(at - 1)} className="grid h-16 place-items-center rounded-2xl bg-surface shadow-lift disabled:opacity-40"><ArrowLeft className="h-7 w-7" /></button>
        <button type="button" onClick={() => setAuto(!auto)} className="h-16 rounded-2xl text-lg font-bold text-white" style={{ background: deck.color }}>{auto ? t("Stop", "रोको") : t("Play all", "सब सुनाओ")}</button>
        <button type="button" aria-label={t("Next", "अगला")} disabled={last} onClick={() => setAt(at + 1)} className="grid h-16 place-items-center rounded-2xl bg-surface shadow-lift disabled:opacity-40"><ArrowRight className="h-7 w-7" /></button>
      </div>
    </div>
  );
}

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}

function Find({ deck, onBack, onWin }: { deck: Deck; onBack: () => void; onWin: (stars: number) => void }) {
  const { hi, t } = useT();
  const [game, setGame] = useState(0);
  const rounds = useMemo(() => shuffle(deck.cards).slice(0, 5).map((card) => ({ card, options: shuffle([card, ...shuffle(deck.cards.filter((item) => item !== card)).slice(0, 3)]) })), [deck, game]);
  const [at, setAt] = useState(0);
  const [wrong, setWrong] = useState<KidCard[]>([]);
  const [right, setRight] = useState(false);
  const [clean, setClean] = useState(0);
  const round = rounds[at];
  const name = (card: KidCard): [string, "hi" | "en"] => (deck.id === "abc" ? [card.big, "en"] : card.big && deck.trace ? [deck.id === "ginti" ? card.word! : card.big, "hi"] : [card.word!, "hi"]);
  const ask = (card: KidCard) => speak(deck.id === "abc" ? [["Find", "en"], name(card)] : [name(card), ["कहाँ है?", "hi"]]);
  useEffect(() => { if (round) ask(round.card); return hush; }, [at, game]);
  if (!round) {
    const stars = clean >= 5 ? 3 : clean >= 3 ? 2 : 1;
    return (
      <div className="text-center">
        <Top title={t(deck.en, deck.hi)} step="" onBack={onBack} />
        <p className="text-7xl" aria-hidden>{"⭐".repeat(stars)}</p>
        <h2 className="mt-3 text-3xl">{t("Well done!", "शाबाश!")}</h2>
        <Btn className="mt-5 min-h-14 w-full text-lg" onClick={() => { setAt(0); setClean(0); setWrong([]); setGame(game + 1); }}>{t("Play again", "फिर खेलो")}</Btn>
      </div>
    );
  }
  const tap = (card: KidCard) => {
    if (right) return;
    if (card !== round.card) { setWrong([...wrong, card]); speak([[hi || deck.id !== "abc" ? "फिर कोशिश करो" : "Try again", hi || deck.id !== "abc" ? "hi" : "en"], name(round.card)]); return; }
    setRight(true);
    const score = clean + (wrong.length ? 0 : 1);
    setClean(score);
    speak([["शाबाश!", "hi"]]);
    setTimeout(() => { setRight(false); setWrong([]); if (at === rounds.length - 1) onWin(score >= 5 ? 3 : score >= 3 ? 2 : 1); setAt(at + 1); }, 1300);
  };
  return (
    <div>
      <Top title={t("Find it", "ढूँढो")} step={`${at + 1}/5`} onBack={onBack} />
      <button type="button" onClick={() => ask(round.card)} className="flex min-h-20 w-full items-center justify-center gap-3 rounded-3xl text-xl font-bold text-white" style={{ background: deck.color }}><Volume2 aria-hidden className="h-8 w-8" />{t("Hear it again", "फिर सुनो")}</button>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {round.options.map((card, index) => (
          <button key={index} type="button" aria-label={card.word || card.big} disabled={wrong.includes(card)} onClick={() => tap(card)} className={`grid min-h-36 place-items-center rounded-3xl border-4 bg-surface shadow-lift transition active:scale-95 disabled:opacity-30 ${right && card === round.card ? "border-green bg-mint" : "border-transparent"}`} style={{ color: deck.color }}><Face card={card} big={false} /></button>
        ))}
      </div>
    </div>
  );
}

function Trace({ deck, onBack, onWin }: { deck: Deck; onBack: () => void; onWin: (stars: number) => void }) {
  const { t } = useT();
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(0);
  const [good, setGood] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mask = useRef({ ink: new Set<number>(), hit: new Set<number>(), on: 0, off: 0 });
  const [stray, setStray] = useState(false);
  const pen = useRef<{ x: number; y: number } | null>(null);
  const card = deck.cards[at]!;
  const SIZE = 600;
  const CELL = 12;
  function paint() {
    const pad = canvas.current?.getContext("2d", { willReadFrequently: true });
    if (!pad) return;
    pad.clearRect(0, 0, SIZE, SIZE);
    pad.fillStyle = "#d5dcec";
    pad.textAlign = "center";
    pad.textBaseline = "alphabetic";
    // Fit the letter's own ink to the box, so a wide क्ष and a thin 1 are both big and centred.
    const face = (size: number) => { pad.font = `800 ${size}px Anek, "Noto Sans Devanagari", sans-serif`; const box = pad.measureText(card.big); return { up: box.actualBoundingBoxAscent, down: box.actualBoundingBoxDescent, left: box.actualBoundingBoxLeft, right: box.actualBoundingBoxRight }; };
    const probe = face(400);
    const { up, down, left, right } = face(Math.floor(400 * Math.min((SIZE * 0.76) / (probe.up + probe.down), (SIZE * 0.8) / (probe.left + probe.right))));
    pad.fillText(card.big, SIZE / 2 + (left - right) / 2, SIZE / 2 + (up - down) / 2);
    const pixels = pad.getImageData(0, 0, SIZE, SIZE).data;
    const ink = new Set<number>();
    for (let y = CELL / 2; y < SIZE; y += CELL) for (let x = CELL / 2; x < SIZE; x += CELL) if (pixels[(Math.floor(y) * SIZE + Math.floor(x)) * 4 + 3]! > 120) ink.add(Math.floor(y / CELL) * 100 + Math.floor(x / CELL));
    mask.current = { ink, hit: new Set(), on: 0, off: 0 };
    setGood(false);
    setStray(false);
  }
  useEffect(() => {
    let live = true;
    void document.fonts.load('800 100px Anek', card.big).catch(() => undefined).then(() => { if (live) paint(); });
    speak(card.say);
    return () => { live = false; hush(); };
  }, [at]);
  function point(event: PointerEvent<HTMLCanvasElement>) { const box = event.currentTarget.getBoundingClientRect(); return { x: ((event.clientX - box.left) / box.width) * SIZE, y: ((event.clientY - box.top) / box.height) * SIZE }; }
  function draw(event: PointerEvent<HTMLCanvasElement>) {
    const from = pen.current;
    const pad = canvas.current?.getContext("2d");
    if (!from || !pad) return;
    const to = point(event);
    pad.strokeStyle = deck.color;
    pad.lineWidth = 42;
    pad.lineCap = "round";
    pad.beginPath(); pad.moveTo(from.x, from.y); pad.lineTo(to.x, to.y); pad.stroke();
    pen.current = to;
    const { ink, hit } = mask.current;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 12));
    for (let i = 0; i <= steps; i += 1) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const y = from.y + ((to.y - from.y) * i) / steps;
      for (let dy = -36; dy <= 36; dy += CELL) for (let dx = -36; dx <= 36; dx += CELL) { const key = Math.floor((y + dy) / CELL) * 100 + Math.floor((x + dx) / CELL); if (ink.has(key)) hit.add(key); }
      // Scribbling over the whole box should not win. Most of the line has to stay on the letter.
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy += 1) for (let dx = -2; dx <= 2; dx += 1) if (ink.has((Math.floor(y / CELL) + dy) * 100 + Math.floor(x / CELL) + dx)) { near = true; break; }
      if (near) mask.current.on += 1; else mask.current.off += 1;
    }
    const { on, off } = mask.current;
    const wild = off > 25 && off > on * 0.2;
    if (wild !== stray && !good) setStray(wild);
    if (!good && !wild && ink.size && hit.size / ink.size > 0.8) {
      setGood(true);
      const n = done + 1;
      setDone(n);
      onWin(n >= 8 ? 3 : n >= 4 ? 2 : 1);
      speak([["शाबाश!", "hi"]]);
    }
  }
  return (
    <div>
      <Top title={t("Write with your finger", "उँगली से लिखो")} step={`${at + 1}/${deck.cards.length}`} onBack={onBack} />
      <canvas ref={canvas} width={SIZE} height={SIZE} role="img" aria-label={`${t("Write", "लिखो")} ${card.big}`} className={`aspect-square w-full max-w-lg touch-none rounded-3xl border-4 bg-white ${good ? "border-green" : "border-line"}`}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); pen.current = point(event); draw(event); }} onPointerMove={draw} onPointerUp={() => { pen.current = null; }} onPointerCancel={() => { pen.current = null; }} />
      <p role="status" className="mt-2 min-h-7 text-center text-xl font-bold text-green">{good ? t("Well done!", "शाबाश!") : stray ? t("Clean it and stay on the letter", "मिटाओ, फिर अक्षर के ऊपर लिखो") : ""}</p>
      <div className="mt-1 grid grid-cols-4 gap-2">
        <button type="button" aria-label={t("Before", "पिछला")} disabled={!at} onClick={() => setAt(at - 1)} className="grid h-16 place-items-center rounded-2xl bg-surface shadow-lift disabled:opacity-40"><ArrowLeft className="h-7 w-7" /></button>
        <button type="button" aria-label={t("Hear", "सुनो")} onClick={() => speak(card.say)} className="grid h-16 place-items-center rounded-2xl bg-surface shadow-lift"><Volume2 className="h-7 w-7" /></button>
        <button type="button" aria-label={t("Clean", "मिटाओ")} onClick={paint} className="grid h-16 place-items-center rounded-2xl bg-surface shadow-lift"><Eraser className="h-7 w-7" /></button>
        <button type="button" aria-label={t("Next", "अगला")} disabled={at === deck.cards.length - 1} onClick={() => setAt(at + 1)} className="grid h-16 place-items-center rounded-2xl text-white disabled:opacity-40" style={{ background: deck.color }}><ArrowRight className="h-7 w-7" /></button>
      </div>
    </div>
  );
}

function Rhyme({ item, on, onPlay }: { item: (typeof RHYMES)[number]; on: boolean; onPlay: (id: string) => void }) {
  const { t } = useT();
  const [line, setLine] = useState(-1);
  return (
    <Card className="mb-3">
      <button type="button" className="flex min-h-14 w-full items-center gap-3 text-left" onClick={() => { if (on) { hush(); onPlay(""); setLine(-1); return; } onPlay(item.id); speak(item.lines.map((text) => [text, item.lang] as const), setLine, () => { setLine(-1); onPlay(""); }); }}>
        <span aria-hidden className="text-4xl">{item.art}</span>
        <span className="flex-1 text-xl font-bold">{item.title}</span>
        <span className="rounded-xl bg-green px-3 py-2 font-semibold text-green-ink">{on ? t("Stop", "रोको") : t("Hear", "सुनो")}</span>
      </button>
      <div className="mt-2 text-lg">{item.lines.map((text, index) => <p key={index} className={`rounded-lg px-2 py-0.5 ${on && index === line ? "bg-yellow font-bold text-[#17224d]" : ""}`}>{text}</p>)}</div>
    </Card>
  );
}

function ClassStars() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId && isSmall(row.classLabel)).map((row) => row.classLabel))];
  const [klass, setKlass] = useState(labels[0] ?? "");
  const { data, error } = useLoad(`${schoolId}-${klass}`, () => classStars({ data: { schoolId, classLabel: klass } }));
  if (!labels.length) return <><PageTitle title={t("Little learners", "नन्हे बच्चे")} /><Empty>{t("This part is for Nursery, LKG, UKG and class 1. No child is in those classes yet.", "यह हिस्सा नर्सरी, एलकेजी, यूकेजी और कक्षा 1 के लिए है। अभी इन कक्षाओं में कोई बच्चा नहीं है।")}</Empty></>;
  return (
    <div>
      <PageTitle title={t("Little learners", "नन्हे बच्चे")} eyebrow={t("Stars each child has won at home", "हर बच्चे ने घर पर कितने सितारे जीते")} />
      <Pick label={t("Class", "कक्षा")} items={labels.map((label) => [label, hi ? `कक्षा ${label}` : `Class ${label}`] as const)} value={klass} onChange={setKlass} />
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label="Counting stars" /> : (
        <Card className="mt-3">{data.map((row, index) => <p key={index} className="flex min-h-11 items-center justify-between gap-3 border-b border-line last:border-0"><span>{row.name}</span><span className="flex items-center gap-1 font-semibold tabular-nums"><Star aria-hidden className="h-4 w-4 fill-yellow text-yellow" />{row.stars}</span></p>)}</Card>
      )}
    </div>
  );
}
