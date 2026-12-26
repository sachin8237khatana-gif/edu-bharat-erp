import { ArrowLeft, PenLine, Play, Presentation, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { classSort } from "@/lib/edubharat/power";
import { blankSlide, readBoard, readSlides, slidesFromText, THEMES, type BoardPage, type Slide, type Theme } from "@/lib/edubharat/studio";
import { draftSlides, lessonShelf, openLesson, removeLesson, saveLesson } from "@/lib/edubharat/studio-api";
import { Badge, Btn, Card, Empty, Field, Fold, PageTitle, Pick, SectionTitle, Tabs, Waiting } from "./bits";
import { BoardEditor, BoardPicture, ShareChoice } from "./board";
import { clock } from "./inbox";
import { useCampus } from "./provider";
import { Present, PrintSlides, SlidesEditor, SlideView } from "./slides";
import { fail, useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

type Kind = "board" | "deck";
const themeOf = (value: string): Theme => (value in THEMES ? (value as Theme) : "green");

function useClasses() {
  const { ws, school } = useCampus();
  return [...new Set(ws.learners.filter((row) => row.schoolId === school?.id).map((row) => row.classLabel))].sort(classSort);
}

function Back({ onClick }: { onClick: () => void }) {
  const { t } = useT();
  return <button type="button" onClick={onClick} className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-blue"><ArrowLeft aria-hidden className="h-5 w-5" />{t("Back", "वापस")}</button>;
}

/** A teacher's boards or slides: make one, open an old one, and choose whether the class can see it. */
export function LessonDesk({ kind }: { kind: Kind }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, reload } = useLoad(`${schoolId}-${kind}`, () => lessonShelf({ data: { schoolId } }));
  const close = () => { setOpen(null); void reload(); };
  if (open !== null) return kind === "board" ? <BoardPageDesk key={open} id={open} onBack={close} /> : <SlidesPageDesk key={open} id={open} onBack={close} />;
  const rows = kind === "board" ? data?.boards : data?.decks;
  return (
    <div>
      <PageTitle title={kind === "board" ? t("Whiteboard", "व्हाइटबोर्ड") : t("Slides", "स्लाइड")} eyebrow={kind === "board" ? t("Write on a phone, tablet or smart TV. The class can watch it live.", "फ़ोन, टैबलेट या स्मार्ट टीवी पर लिखें। कक्षा लाइव देख सकती है।") : t("Write them, or let AI make a first draft", "ख़ुद लिखें, या एआई से पहला ड्राफ़्ट बनवाएँ")} />
      <Btn className="mb-3 min-h-14 w-full" onClick={() => setOpen("")}>{kind === "board" ? <PenLine aria-hidden className="h-5 w-5" /> : <Presentation aria-hidden className="h-5 w-5" />}{kind === "board" ? t("Open a new board", "नया बोर्ड खोलें") : t("Make new slides", "नई स्लाइड बनाएँ")}</Btn>
      {error ? <Empty>{error}</Empty> : !rows ? <Waiting label={tr("Opening your lessons")} /> : rows.length ? (
        <div className="overflow-hidden rounded-card bg-surface shadow-lift">
          {rows.map((row) => (
            <button key={row.id} type="button" onClick={() => setOpen(row.id)} className="flex min-h-16 w-full items-center gap-3 border-b border-line px-4 py-2 text-left last:border-0 active:bg-sunk">
              <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.title}</span><span className="block text-sm text-muted">{t("Class", "कक्षा")} {row.classLabel}{"slides" in row ? `, ${row.slides} ${t("slides", "स्लाइड")}` : ""}, {clock(row.at, hi)}</span></span>
              {"live" in row && row.live ? <Badge tone="red">{t("Live", "लाइव")}</Badge> : row.shared ? <Badge tone="green">{t("Class can see", "कक्षा देख सकती है")}</Badge> : <Badge>{t("Only staff", "सिर्फ़ स्टाफ़")}</Badge>}
            </button>
          ))}
        </div>
      ) : <Empty>{kind === "board" ? t("No board is saved yet.", "अभी कोई बोर्ड सहेजा नहीं है।") : t("No slides yet.", "अभी कोई स्लाइड नहीं है।")}</Empty>}
    </div>
  );
}

function BoardPageDesk({ id: first, onBack }: { id: string; onBack: () => void }) {
  const { school } = useCampus();
  const { t } = useT();
  const labels = useClasses();
  const schoolId = school!.id;
  const [id, setId] = useState(first);
  const [ready, setReady] = useState(!first);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [klass, setKlass] = useState(labels[0] ?? "");
  const [shared, setShared] = useState(false);
  const [live, setLive] = useState(false);
  const [pages, setPages] = useState<BoardPage[]>([{ bg: "plain", ink: [] }]);
  const [saved, setSaved] = useState("");
  const { busy, run } = useBusy();
  useEffect(() => {
    if (!first) return;
    void openLesson({ data: { schoolId, kind: "board", id: first } }).then((row) => {
      const body = readBoard(row.body);
      setTitle(row.title); setKlass(row.classLabel); setShared(row.shared); setPages(body.length ? body : [{ bg: "plain", ink: [] }]); setSaved(JSON.stringify(body)); setReady(true);
    }).catch((reason: Error) => setError(reason.message));
  }, [first, schoolId]);
  const body = JSON.stringify(pages);
  const dirty = body !== saved && pages.some((page) => page.ink.length);
  const job = useRef<Promise<string>>(Promise.resolve(first));
  // Saves go one after another, so the first one makes the board and the rest update that same board.
  const send = (over: { live?: boolean; shared?: boolean } = {}) => {
    const now = { title: title || t("Whiteboard", "व्हाइटबोर्ड"), classLabel: klass, shared: over.shared ?? shared, live: over.live ?? live, body };
    const next = job.current.catch(() => id).then(async (known) => { const done = await saveLesson({ data: { schoolId, kind: "board", id: known, ...now } }); setId(done.id); setSaved(now.body); return done.id; });
    job.current = next;
    return next;
  };
  const latest = useRef(send);
  latest.current = send;
  useEffect(() => {
    if (!live || !dirty) return;
    const timer = window.setTimeout(() => void latest.current().catch((reason) => { setLive(false); fail(reason); }), 1500);
    return () => window.clearTimeout(timer);
  }, [live, dirty, body]);
  useEffect(() => {
    if (!dirty) return;
    const stay = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [dirty]);
  const leave = () => {
    if (live || dirty) {
      if (!live && !window.confirm(t("Leave without saving this board?", "बिना सहेजे बाहर जाएँ?"))) return;
      if (live) { void send({ live: false }).catch(fail).finally(onBack); return; }
    }
    onBack();
  };
  if (error) return <><Back onClick={onBack} /><Empty>{error}</Empty></>;
  if (!ready) return <><Back onClick={onBack} /><Waiting label={tr("Opening the board")} /></>;
  return (
    <div>
      <Back onClick={leave} />
      <BoardEditor pages={pages} setPages={setPages} title={title || tr("board")} />
      <Card className="mt-3">
        <div className="grid grid-cols-[1fr_6.5rem] gap-2">
          <Field label={t("Name of this board", "बोर्ड का नाम")} value={title} maxLength={100} placeholder={t("Fractions, day 1", "भिन्न, दिन 1")} onChange={(event) => setTitle(event.target.value)} />
          <Pick label={t("Class", "कक्षा")} items={labels.map((label) => [label, label] as const)} value={klass} onChange={setKlass} />
        </div>
        <div className="mt-1"><ShareChoice shared={shared} setShared={setShared} live={live} setLive={(on) => { setLive(on); if (on && pages.some((page) => page.ink.length)) void run(() => send({ live: true, shared: true })); }} classLabel={klass} /></div>
        {live ? <p className="mb-2 rounded-xl bg-red-tint p-3 text-sm font-semibold text-berry">{t("Live. The class sees each change after 2 to 5 seconds.", "लाइव। कक्षा को हर बदलाव 2 से 5 सेकंड में दिखता है।")}</p> : null}
        <Btn className="w-full" disabled={busy || !klass || !pages.some((page) => page.ink.length)} onClick={() => void run(async () => { await send(); toast.success(t("Board saved.", "बोर्ड सहेजा।")); })}>{dirty || !id ? t("Save board", "बोर्ड सहेजें") : t("Saved. Save again", "सहेजा हुआ। फिर सहेजें")}</Btn>
        {id ? <Btn className="mt-1 w-full text-berry!" kind="ghost" disabled={busy} onClick={() => { if (window.confirm(t("Remove this board for everyone?", "यह बोर्ड सबके लिए हटाएँ?"))) void run(async () => { await removeLesson({ data: { schoolId, kind: "board", id } }); onBack(); }); }}>{t("Remove this board", "यह बोर्ड हटाएँ")}</Btn> : null}
      </Card>
    </div>
  );
}

function SlidesPageDesk({ id: first, onBack }: { id: string; onBack: () => void }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const labels = useClasses();
  const schoolId = school!.id;
  const [id, setId] = useState(first);
  const [ready, setReady] = useState(!first);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ title: "", subject: "", classLabel: labels[0] ?? "", theme: "green" as Theme, shared: false });
  const [slides, setSlides] = useState<Slide[]>([blankSlide("title"), blankSlide("points")]);
  const [show, setShow] = useState(false);
  const [topic, setTopic] = useState("");
  const [size, setSize] = useState("8");
  const [lang, setLang] = useState<"en" | "hi">(hi ? "hi" : "en");
  const [saved, setSaved] = useState("");
  const { busy, run } = useBusy();
  useEffect(() => {
    if (!first) return;
    void openLesson({ data: { schoolId, kind: "deck", id: first } }).then((row) => {
      const body = readSlides(row.body);
      setForm({ title: row.title, subject: row.subject, classLabel: row.classLabel, theme: themeOf(row.theme), shared: row.shared }); setSlides(body.length ? body : [blankSlide("title")]); setSaved(JSON.stringify(body)); setReady(true);
    }).catch((reason: Error) => setError(reason.message));
  }, [first, schoolId]);
  const body = JSON.stringify(slides);
  const written = slides.some((slide) => slide.title || slide.body || slide.image);
  const leave = () => { if (written && body !== saved && !window.confirm(t("Leave without saving these slides?", "बिना सहेजे बाहर जाएँ?"))) return; onBack(); };
  if (error) return <><Back onClick={onBack} /><Empty>{error}</Empty></>;
  if (!ready) return <><Back onClick={onBack} /><Waiting label={tr("Opening the slides")} /></>;
  return (
    <div className="slides-page">
      <div className="no-print">
        <Back onClick={leave} />
        <Fold title={t("Let AI write a first draft", "एआई से पहला ड्राफ़्ट")} hint={t("Check every line before class", "कक्षा से पहले हर लाइन जाँचें")} open={!first && !written}>
          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-2"><Field label={t("Topic", "विषय-वस्तु")} value={topic} maxLength={300} placeholder={t("Photosynthesis", "प्रकाश संश्लेषण")} onChange={(event) => setTopic(event.target.value)} /></div>
            <Pick label={t("How many slides", "कितनी स्लाइड")} items={["6", "8", "10", "12"].map((n) => [n, n] as const)} value={size} onChange={setSize} />
            <Pick label={t("Language", "भाषा")} items={[["en", tr("English")], ["hi", "हिन्दी"]]} value={lang} onChange={(next) => setLang(next as "en" | "hi")} />
          </div>
          <Btn className="mt-3 w-full" disabled={busy || topic.trim().length < 3 || !form.classLabel} onClick={() => { if (written && !window.confirm(t("Replace the slides below?", "नीचे की स्लाइड बदल दें?"))) return; void run(async () => {
            const { text } = await draftSlides({ data: { schoolId, classLabel: form.classLabel, subject: form.subject, topic, lang, slides: Number(size) } });
            const made = slidesFromText(text);
            if (made.length < 2) throw new Error(t("The AI did not give usable slides. Try again.", "एआई से स्लाइड नहीं बनी। फिर कोशिश करें।"));
            setSlides(made);
            if (!form.title) setForm({ ...form, title: topic });
          }); }}><Sparkles aria-hidden className="h-5 w-5" />{busy ? t("Writing…", "लिख रहे हैं…") : t("Write the slides", "स्लाइड लिखें")}</Btn>
        </Fold>
        <div className="mt-3"><SlidesEditor slides={slides} setSlides={setSlides} theme={form.theme} /></div>
        <Card className="mt-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-2"><Field label={t("Name of these slides", "स्लाइड का नाम")} maxLength={100} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></div>
            <Field label={t("Subject", "विषय")} maxLength={60} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
            <Pick label={t("Class", "कक्षा")} items={labels.map((label) => [label, label] as const)} value={form.classLabel} onChange={(classLabel) => setForm({ ...form, classLabel })} />
          </div>
          <div role="radiogroup" aria-label={t("Colour", "रंग")} className="mt-2 flex gap-1">{(Object.keys(THEMES) as Theme[]).map((theme) => <button key={theme} type="button" role="radio" aria-checked={form.theme === theme} aria-label={theme} onClick={() => setForm({ ...form, theme })} className="grid h-11 w-12 place-items-center"><span className={`block h-8 w-10 rounded-lg ${form.theme === theme ? "ring-2 ring-blue ring-offset-2 ring-offset-surface" : ""}`} style={{ background: THEMES[theme][0] }} /></button>)}</div>
          <ShareChoice shared={form.shared} setShared={(on) => setForm({ ...form, shared: on })} classLabel={form.classLabel} />
          <Btn className="w-full" disabled={busy || !written || !form.classLabel} onClick={() => void run(async () => { const done = await saveLesson({ data: { schoolId, kind: "deck", id, ...form, title: form.title || slides[0]!.title, body } }); setId(done.id); setSaved(body); toast.success(t("Slides saved.", "स्लाइड सहेजी।")); })}>{t("Save slides", "स्लाइड सहेजें")}</Btn>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Btn kind="line" disabled={!written} onClick={() => setShow(true)}><Play aria-hidden className="h-5 w-5" />{t("Show the class", "कक्षा को दिखाएँ")}</Btn>
            <Btn kind="line" disabled={!written} onClick={() => window.print()}>{t("Print or PDF", "प्रिंट या पीडीएफ़")}</Btn>
          </div>
          {id ? <Btn className="mt-1 w-full text-berry!" kind="ghost" disabled={busy} onClick={() => { if (window.confirm(t("Remove these slides for everyone?", "ये स्लाइड सबके लिए हटाएँ?"))) void run(async () => { await removeLesson({ data: { schoolId, kind: "deck", id } }); onBack(); }); }}>{t("Remove these slides", "ये स्लाइड हटाएँ")}</Btn> : null}
        </Card>
      </div>
      <PrintSlides slides={slides} theme={form.theme} />
      {show ? <Present slides={slides} theme={form.theme} onClose={() => setShow(false)} /> : null}
    </div>
  );
}

/** What the teachers showed to this child's class. A live board refreshes by itself. */
export function ClassLessons() {
  const { school, learner } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const [open, setOpen] = useState<{ kind: Kind; id: string } | null>(null);
  const { data, error, reload } = useLoad(`${schoolId}-${learner?.id}`, () => lessonShelf({ data: { schoolId } }));
  if (open) return <Viewer {...open} onBack={() => { setOpen(null); void reload(); }} />;
  const line = (kind: Kind, id: string, title: string, note: string, live = false) => (
    <button key={id} type="button" onClick={() => setOpen({ kind, id })} className="flex min-h-16 w-full items-center gap-3 border-b border-line px-4 py-2 text-left last:border-0 active:bg-sunk">
      {kind === "board" ? <PenLine aria-hidden className="h-6 w-6 shrink-0 text-blue" /> : <Presentation aria-hidden className="h-6 w-6 shrink-0 text-blue" />}
      <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{title}</span><span className="block text-sm text-muted">{note}</span></span>
      {live ? <Badge tone="red">{t("Live now", "अभी लाइव")}</Badge> : null}
    </button>
  );
  return (
    <div>
      <PageTitle title={t("Boards and slides", "बोर्ड और स्लाइड")} eyebrow={learner ? t(`From class ${learner.classLabel} teachers`, `कक्षा ${learner.classLabel} के शिक्षकों से`) : undefined} />
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening lessons")} /> : !data.boards.length && !data.decks.length ? <Empty>{t("No board or slides are shared with this class yet.", "इस कक्षा के लिए अभी कोई बोर्ड या स्लाइड नहीं है।")}</Empty> : (
        <>
          {data.boards.length ? <><SectionTitle title={t("Boards", "बोर्ड")} /><div className="overflow-hidden rounded-card bg-surface shadow-lift">{data.boards.map((row) => line("board", row.id, row.title, clock(row.at, hi), row.live))}</div></> : null}
          {data.decks.length ? <><SectionTitle title={t("Slides", "स्लाइड")} /><div className="overflow-hidden rounded-card bg-surface shadow-lift">{data.decks.map((row) => line("deck", row.id, row.title, [row.subject, `${row.slides} ${t("slides", "स्लाइड")}`].filter(Boolean).join(", ")))}</div></> : null}
        </>
      )}
    </div>
  );
}

function Viewer({ kind, id, onBack }: { kind: Kind; id: string; onBack: () => void }) {
  const { school } = useCampus();
  const { t } = useT();
  const schoolId = school!.id;
  const [row, setRow] = useState<Awaited<ReturnType<typeof openLesson>> | null>(null);
  const [error, setError] = useState("");
  const [at, setAt] = useState("0");
  const [show, setShow] = useState(-1);
  const live = row?.live === true;
  const stamp = useRef("");
  useEffect(() => {
    let stop = false;
    let timer = 0;
    const look = async (again: boolean) => {
      try {
        if (!again || !document.hidden) {
          const next = await openLesson({ data: { schoolId, kind, id, since: stamp.current } });
          if (stop) return;
          stamp.current = next.stamp;
          setRow((old) => (next.body || !old ? next : { ...next, body: old.body }));
          if (!next.live) return;
        }
      } catch (reason) { if (!stop && !again) setError(reason instanceof Error ? reason.message : "This could not be opened."); if (!again) return; }
      if (!stop) timer = window.setTimeout(() => void look(true), 3000);
    };
    void look(false);
    return () => { stop = true; window.clearTimeout(timer); };
  }, [id, kind, schoolId]);
  if (error) return <><Back onClick={onBack} /><Empty>{error}</Empty></>;
  if (!row) return <><Back onClick={onBack} /><Waiting label={tr("Opening the lesson")} /></>;
  if (kind === "board") {
    const pages = readBoard(row.body);
    const index = Math.min(Number(at), pages.length - 1);
    return (
      <div>
        <Back onClick={onBack} />
        <PageTitle title={row.title}>{live ? <Badge tone="red">{t("Live now", "अभी लाइव")}</Badge> : null}</PageTitle>
        {pages.length > 1 ? <Tabs items={pages.map((_, n) => [String(n), `${t("Page", "पन्ना")} ${n + 1}`] as const)} value={String(index)} onChange={setAt} /> : null}
        {pages[index] ? <BoardPicture page={pages[index]} /> : <Empty>{t("The board is empty.", "बोर्ड ख़ाली है।")}</Empty>}
      </div>
    );
  }
  const slides = readSlides(row.body);
  const theme = themeOf(row.theme);
  return (
    <div>
      <Back onClick={onBack} />
      <PageTitle title={row.title} eyebrow={tr(row.subject)}><Btn onClick={() => setShow(0)}><Play aria-hidden className="h-5 w-5" />{t("Full screen", "पूरी स्क्रीन")}</Btn></PageTitle>
      <div className="grid gap-3 sm:grid-cols-2">{slides.map((slide, index) => <button key={index} type="button" aria-label={t(`Open slide ${index + 1}`, `स्लाइड ${index + 1} खोलें`)} onClick={() => setShow(index)} className="overflow-hidden rounded-xl text-left shadow-lift"><SlideView slide={slide} theme={theme} /></button>)}</div>
      {show >= 0 ? <Present slides={slides} theme={theme} start={show} onClose={() => setShow(-1)} /> : null}
    </div>
  );
}
