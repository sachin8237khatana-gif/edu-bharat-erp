import { ImagePlus, Video } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { followSlides, liveSlides } from "@/lib/edubharat/classwork-api";
import { readSlides, themeOf, type Slide, type Theme } from "@/lib/edubharat/studio";
import { lessonShelf, openLesson } from "@/lib/edubharat/studio-api";
import { addExamDay, addPhoto, askLeave, decideLeave, draftPaper, examList, joinLive, leaveList, liveList, openPhoto, paperList, photoList, planLive, removeExamDay, removePaper, removePhoto, reportCard, savePaper, setLive } from "@/lib/edubharat/power-api";
import { CLASS_ORDER, classSort } from "@/lib/edubharat/power";
import { Area, Badge, Btn, Card, Check, Empty, Field, Fold, PageTitle, Pick, SceneHead, shortDay, Tabs, toneOf, Waiting } from "./bits";
import { useCampus } from "./provider";
import { Sheet } from "./sheet";
import { Present, SlideView } from "./slides";
import { SubjectPick } from "./subjects";
import { fail, shrink, useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

function useClasses() {
  const { ws, school } = useCampus();
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === school?.id).map((row) => row.classLabel))].sort(classSort);
  return labels.length ? labels : CLASS_ORDER;
}
const family = (role: string) => role === "parent" || role === "student";
const inIndia = (iso: string, hi: boolean) => new Date(iso).toLocaleString(hi ? "hi-IN" : "en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/* Live classes */

export function LiveDesk() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const home = family(ws.profile.activeRole);
  const { data, error, reload } = useLoad(schoolId, () => liveList({ data: { schoolId } }), "liveList");
  const { busy, run } = useBusy();
  useEffect(() => { const timer = setInterval(() => { if (!document.hidden) void reload(); }, 60_000); return () => clearInterval(timer); }, [reload]);
  const now = data?.filter((row) => row.status === "live") ?? [];
  const next = data?.filter((row) => row.status === "scheduled").reverse() ?? [];
  const old = data?.filter((row) => row.status === "ended") ?? [];
  const change = (id: string, status: "live" | "ended" | "removed", recording = "") => run(async () => { await setLive({ data: { schoolId, id, status, recording } }); await reload(); });
  return (
    <div>
      <SceneHead scene="teacher" title={t("Live classes", "लाइव कक्षा")}>{home ? t("Join when your teacher starts the class.", "शिक्षक के शुरू करते ही जुड़ें।") : t("Plan it, start it, and the class gets a message.", "तय करें, शुरू करें, कक्षा को सूचना अपने आप जाएगी।")}</SceneHead>
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening live classes")} /> : null}
      {now.map((row) => (
        <div key={row.id} className="mb-3 rounded-card bg-navy p-4 text-white">
          <p className="flex items-center gap-2 text-sm font-semibold"><span aria-hidden className="h-2.5 w-2.5 rounded-full bg-[#ff5b6c]" />{t("Running now", "अभी चल रही है")}{home ? "" : `, ${row.joined}/${row.size} ${t("joined", "जुड़े")}`}</p>
          <h2 className="mt-1 text-xl">{tr(row.subject)}, {t("class", "कक्षा")} {row.classLabel}</h2>
          <p className="text-white/85">{[row.title, row.teacher].filter(Boolean).join(", ")}</p>
          <a href={row.link} target="_blank" rel="noreferrer" onClick={() => { if (home) void joinLive({ data: { id: row.id } }).catch(() => undefined); }} className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-yellow font-bold text-[#17224d]"><Video aria-hidden className="h-5 w-5" />{home ? t("Join the class", "कक्षा में जुड़ें") : t("Open the room", "कमरा खोलें")}</a>
          {home ? <FollowSlides id={row.id} /> : <TeachSlides row={row} schoolId={schoolId} onDone={reload} />}
          {!home ? <button type="button" disabled={busy} onClick={() => void change(row.id, "ended")} className="mt-2 min-h-11 w-full rounded-xl border border-white/50 font-semibold">{t("End this class", "कक्षा ख़त्म करें")}</button> : null}
        </div>
      ))}
      {next.map((row) => (
        <Card key={row.id} className="mb-3">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="text-lg">{tr(row.subject)}{home ? "" : `, ${t("class", "कक्षा")} ${row.classLabel}`}</h2><p className="text-sm text-muted">{[row.title, row.teacher].filter(Boolean).join(", ")}</p></div>
            <Badge tone="blue">{row.minutes} {t("min", "मिनट")}</Badge>
          </div>
          <p className="mt-1 font-semibold">{inIndia(row.startsAt, hi)}</p>
          {!home ? <div className="mt-2 flex gap-2"><Btn disabled={busy} onClick={() => void change(row.id, "live")}>{t("Start now", "अभी शुरू करें")}</Btn><Btn kind="line" disabled={busy} onClick={() => { if (window.confirm(t("Cancel this class?", "यह कक्षा रद्द करें?"))) void change(row.id, "removed"); }}>{t("Cancel", "रद्द करें")}</Btn></div> : null}
        </Card>
      ))}
      {data && !now.length && !next.length ? <Empty>{home ? t("No live class is planned yet.", "अभी कोई लाइव कक्षा तय नहीं है।") : t("Plan the first class below.", "नीचे पहली कक्षा तय करें।")}</Empty> : null}
      {!home ? <PlanLive onDone={reload} open={Boolean(data && !data.length)} /> : null}
      {old.length ? (
        <Fold title={t("Finished classes", "हो चुकी कक्षाएँ")} hint={`${old.length}`}>
          {old.map((row) => (
            <div key={row.id} className="border-b border-line py-3 last:border-0">
              <p className="font-semibold">{tr(row.subject)}{home ? "" : `, ${row.classLabel}`} <span className="font-normal text-muted">{inIndia(row.startsAt, hi)}</span></p>
              {row.recording ? <a className="inline-flex min-h-11 items-center font-semibold text-blue" href={row.recording} target="_blank" rel="noreferrer">{t("Watch the recording", "रिकॉर्डिंग देखें")}</a> : null}
              {!home ? <p className="text-sm text-muted">{row.joined}/{row.size} {t("joined", "जुड़े")}</p> : null}
              {!home && !row.recording ? (
                <form className="mt-1 flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); void change(row.id, "ended", String(new FormData(event.currentTarget).get("rec") ?? "")); }}>
                  <div className="min-w-0 flex-1"><Field label={t("Recording link, such as YouTube", "रिकॉर्डिंग का लिंक, जैसे YouTube")} name="rec" type="url" required /></div>
                  <Btn kind="line" disabled={busy}>{t("Add", "जोड़ें")}</Btn>
                </form>
              ) : null}
            </div>
          ))}
        </Fold>
      ) : null}
    </div>
  );
}

function PlanLive({ onDone, open }: { onDone: () => Promise<void>; open: boolean }) {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const labels = useClasses();
  const [klass, setKlass] = useState(labels[0]!);
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState(() => new Date(Date.now() + 5.5 * 3_600_000 + 1_800_000).toISOString().slice(0, 16));
  const [minutes, setMinutes] = useState("40");
  const [link, setLink] = useState("");
  const { busy, run } = useBusy();
  return (
    <Fold title={t("Plan a class", "कक्षा तय करें")} open={open}>
      <div className="grid grid-cols-2 gap-2">
        <Pick label={t("Class", "कक्षा")} items={labels.map((label) => [label, hi ? `कक्षा ${label}` : `Class ${label}`] as const)} value={klass} onChange={setKlass} />
        <SubjectPick classLabel={klass} value={subject} onChange={setSubject} />
        <div className="col-span-2"><Field label={t("Topic", "पाठ")} value={title} onChange={(event) => setTitle(event.target.value)} /></div>
        <Field label={t("Day and time", "दिन और समय")} type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
        <Field label={t("Minutes", "मिनट")} inputMode="numeric" value={minutes} onChange={(event) => setMinutes(event.target.value)} />
        <div className="col-span-2"><Field label={t("Google Meet, Zoom or YouTube link", "Google Meet, Zoom या YouTube लिंक")} type="url" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://" /></div>
      </div>
      <p className="mt-2 text-sm text-muted">{t("Without a link, a free Jitsi room is made. The teacher signs in there with Google first; students join without a login. It is a public service, not the school's own server.", "लिंक न दें तो मुफ़्त Jitsi कमरा बनता है। शिक्षक पहले वहाँ Google से साइन इन करें, बच्चे बिना लॉगिन जुड़ते हैं। यह बाहर की सेवा है, स्कूल का अपना सर्वर नहीं।")}</p>
      <Btn className="mt-2 w-full" disabled={busy || !subject.trim()} onClick={() => void run(async () => { await planLive({ data: { schoolId: school!.id, classLabel: klass, subject, title, teacher: ws.profile.displayName, startsAt: startsAt.slice(0, 16), minutes: Number(minutes) || 40, link } }); setTitle(""); setLink(""); toast.success(t("Planned. The class has a notice.", "तय हो गई। कक्षा को सूचना गई।")); await onDone(); })}>{t("Plan and tell the class", "तय करें और कक्षा को बताएँ")}</Btn>
    </Fold>
  );
}

/** The teacher's slides beside the video call. Turning a page here turns it on every child's phone. */
function TeachSlides({ row, schoolId, onDone }: { row: Awaited<ReturnType<typeof liveList>>[number]; schoolId: string; onDone: () => Promise<void> }) {
  const { setSection } = useCampus();
  const { t } = useT();
  const { busy, run } = useBusy();
  const { data } = useLoad(`${schoolId}-${row.classLabel}`, () => lessonShelf({ data: { schoolId } }), "lessonShelf");
  const decks = data?.decks.filter((deck) => deck.classLabel === row.classLabel) ?? [];
  const [deckId, setDeckId] = useState(row.deckId);
  const [show, setShow] = useState<{ slides: Slide[]; theme: Theme; start: number } | null>(null);
  const turn = useRef<Promise<unknown>>(Promise.resolve());
  // Pages are sent in the order they were turned, so a slow answer cannot take the class back a slide.
  const onAt = useCallback((no: number) => { turn.current = turn.current.then(() => liveSlides({ data: { schoolId, id: row.id, deckId, on: true, no } })).catch(() => undefined); }, [deckId, row.id, schoolId]);
  const start = () => run(async () => {
    const deck = await openLesson({ data: { schoolId, kind: "deck", id: deckId, since: "" } });
    const no = deckId === row.deckId ? row.slideNo : 0;
    await liveSlides({ data: { schoolId, id: row.id, deckId, on: true, no } });
    setShow({ slides: readSlides(deck.body), theme: themeOf(deck.theme), start: no });
    await onDone();
  });
  return (
    <div className="mt-2 rounded-xl bg-white/12 p-3">
      <p className="font-semibold">{row.slidesOn ? t("Slides are showing in the class", "स्लाइड कक्षा में दिख रही हैं") : t("Teach with slides", "स्लाइड से पढ़ाएँ")}</p>
      {decks.length ? (
        <>
          <select aria-label={t("Slides", "स्लाइड")} value={deckId} onChange={(event) => setDeckId(event.target.value)} className="mt-2 min-h-11 w-full rounded-lg bg-white px-3 text-[#17224d]"><option value="">{t("Choose slides", "स्लाइड चुनें")}</option>{decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.title} ({deck.slides})</option>)}</select>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" disabled={busy || !deckId} onClick={() => void start()} className="min-h-11 rounded-lg bg-white font-semibold text-[#17224d] disabled:opacity-50">{t("Show to the class", "कक्षा को दिखाएँ")}</button>
            {row.slidesOn ? <button type="button" disabled={busy} onClick={() => void run(async () => { await liveSlides({ data: { schoolId, id: row.id, deckId: row.deckId, on: false, no: row.slideNo } }); await onDone(); })} className="min-h-11 rounded-lg border border-white/50 font-semibold">{t("Stop slides", "स्लाइड बंद करें")}</button> : <button type="button" onClick={() => setSection("slides")} className="min-h-11 rounded-lg border border-white/50 font-semibold">{t("Make new slides", "नई स्लाइड बनाएँ")}</button>}
          </div>
        </>
      ) : <button type="button" onClick={() => setSection("slides")} className="mt-2 min-h-11 w-full rounded-lg border border-white/50 font-semibold">{t("Make slides for this class", "इस कक्षा की स्लाइड बनाएँ")}</button>}
      {show ? <Present slides={show.slides} theme={show.theme} start={show.start} onAt={onAt} onClose={() => setShow(null)} /> : null}
    </div>
  );
}

/** The page the teacher is on, on the child's phone. The slides are fetched once; after that only the page number comes. */
function FollowSlides({ id }: { id: string }) {
  const { t } = useT();
  const [now, setNow] = useState<{ slides: Slide[]; theme: Theme; no: number } | null>(null);
  const [big, setBig] = useState(false);
  useEffect(() => {
    let stop = false;
    let timer = 0;
    let have = "";
    let slides: Slide[] = [];
    const look = async () => {
      if (!document.hidden) try {
        const next = await followSlides({ data: { id, have } });
        if (stop) return;
        if (next.on) { if (next.body) slides = readSlides(next.body); have = next.key; setNow({ slides, theme: themeOf(next.theme), no: Math.min(next.no, slides.length - 1) }); } else setNow(null);
      } catch { /* The next look tries again. */ }
      if (!stop) timer = window.setTimeout(() => void look(), 3000);
    };
    void look();
    return () => { stop = true; window.clearTimeout(timer); };
  }, [id]);
  const slide = now?.slides[now.no];
  if (!now || !slide) return null;
  const picture = <SlideView slide={slide} theme={now.theme} />;
  return (
    <div className="mt-3 text-[#17224d]">
      <button type="button" aria-label={t("Make the slide big", "स्लाइड बड़ी करें")} onClick={() => setBig(true)} className="block w-full overflow-hidden rounded-xl text-left">{picture}</button>
      <p className="mt-1.5 text-center text-sm text-white tabular-nums">{t("Slide", "स्लाइड")} {now.no + 1} / {now.slides.length}</p>
      {big ? <div role="dialog" aria-modal="true" aria-label={t("Slides", "स्लाइड")} className="fixed inset-0 z-50 grid place-items-center bg-[#0b1020]" onClick={() => setBig(false)}><span className="block w-full max-w-[calc((100dvh-4rem)*16/9)]">{picture}</span><button type="button" autoFocus className="absolute top-3 right-3 min-h-11 rounded-full bg-white/15 px-4 font-semibold text-white">{t("Close", "बंद करें")}</button></div> : null}
    </div>
  );
}

/* Leave */

export function LeaveDesk() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const role = ws.profile.activeRole;
  const { data, error, reload } = useLoad(schoolId, () => leaveList({ data: { schoolId } }), "leaveList");
  const [from, setFrom] = useState(ws.today);
  const [to, setTo] = useState(ws.today);
  const [reason, setReason] = useState("");
  const { busy, run } = useBusy();
  const away = data?.filter((row) => row.today && row.status === "approved") ?? [];
  const words = { pending: t("Waiting", "बाक़ी"), approved: t("Approved", "मंज़ूर"), refused: t("Not approved", "नामंज़ूर") } as Record<string, string>;
  return (
    <div>
      <PageTitle title={t("Leave", "छुट्टी")} />
      {role === "parent" ? (
        <Card className="mb-3">
          <h2 className="text-lg">{t("Tell the school", "स्कूल को बताएँ")}</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Field label={t("From", "कब से")} type="date" min={ws.today} value={from} onChange={(event) => { setFrom(event.target.value); if (event.target.value > to) setTo(event.target.value); }} />
            <Field label={t("To", "कब तक")} type="date" min={from} value={to} onChange={(event) => setTo(event.target.value)} />
          </div>
          <Area label={t("Reason", "कारण")} value={reason} onChange={(event) => setReason(event.target.value)} />
          <Btn className="mt-2 w-full" disabled={busy || reason.trim().length < 3} onClick={() => void run(async () => { await askLeave({ data: { from, to, reason } }); setReason(""); toast.success(t("Sent to the class teacher.", "कक्षा शिक्षक को भेजा।")); await reload(); })}>{t("Send leave note", "छुट्टी का नोट भेजें")}</Btn>
          <p className="mt-2 text-sm text-muted">{t("Once it is approved, you will not get an absence call for these days.", "मंज़ूर होने के बाद इन दिनों अनुपस्थिति की कॉल नहीं आएगी।")}</p>
        </Card>
      ) : null}
      {!family(role) && away.length ? <p className="mb-3 rounded-card bg-blue-tint p-4">{t("On leave today:", "आज छुट्टी पर:")} <strong>{away.map((row) => `${row.name} (${row.classLabel})`).join(", ")}</strong></p> : null}
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening leave notes")} /> : null}
      {data?.map((row) => (
        <Card key={row.id} className="mb-3">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="text-lg">{row.name} <span className="text-sm text-muted">{row.classLabel}</span></h2><p className="font-semibold">{shortDay(row.from, hi)}{row.to !== row.from ? ` – ${shortDay(row.to, hi)}` : ""}</p></div>
            <Badge tone={row.status === "refused" ? "red" : toneOf(row.status)}>{words[row.status] ?? row.status}</Badge>
          </div>
          <p className="mt-1">{row.reason}</p>
          {!family(role) && row.status === "pending" ? <div className="mt-2 flex gap-2"><Btn onClick={() => void decideLeave({ data: { schoolId, id: row.id, ok: true } }).then(reload).catch(fail)}>{t("Approve", "मंज़ूर करें")}</Btn><Btn kind="line" onClick={() => void decideLeave({ data: { schoolId, id: row.id, ok: false } }).then(reload).catch(fail)}>{t("Do not approve", "मंज़ूर नहीं")}</Btn></div> : null}
        </Card>
      ))}
      {data && !data.length ? <Empty>{t("No leave note yet.", "अभी कोई छुट्टी का नोट नहीं।")}</Empty> : null}
    </div>
  );
}

/* Exams and report cards */

export function ExamsDesk() {
  const { ws, school, learner } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const home = family(ws.profile.activeRole);
  const labels = useClasses();
  const [klass, setKlass] = useState(labels[0]!);
  const [childId, setChildId] = useState(learner?.id ?? "");
  const { data, error, reload } = useLoad(schoolId, () => examList({ data: { schoolId } }), "examList");
  const { busy, run } = useBusy();
  const rows = data?.filter((row) => (home || row.classLabel === klass) && row.day >= ws.today) ?? [];
  const pupils = ws.learners.filter((row) => row.schoolId === schoolId && row.classLabel === klass);
  const chosen = home ? learner?.id ?? "" : pupils.some((row) => row.id === childId) ? childId : pupils[0]?.id ?? "";
  return (
    <div>
      <div className="no-print">
        <PageTitle title={t("Exams and report card", "परीक्षा और रिपोर्ट कार्ड")} />
        {!home ? <Tabs items={labels.map((label) => [label, hi ? `कक्षा ${label}` : `Class ${label}`] as const)} value={klass} onChange={setKlass} /> : null}
        {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening the exam dates")} /> : (
          <Card>
            <h2 className="text-lg">{t("Exam dates", "परीक्षा की तारीख़ें")}</h2>
            {rows.map((row) => (
              <div key={row.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                <span className="w-16 shrink-0 font-bold">{shortDay(row.day, hi)}</span>
                <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{tr(row.subject)}</span><span className="text-sm text-muted">{[row.exam, row.time, `${row.max} ${t("marks", "अंक")}`].filter(Boolean).join(", ")}</span></span>
                {!home ? <Btn kind="ghost" onClick={() => void removeExamDay({ data: { schoolId, id: row.id } }).then(reload).catch(fail)}>{t("Remove", "हटाएँ")}</Btn> : null}
              </div>
            ))}
            {!rows.length ? <p className="mt-1 text-sm text-muted">{t("No exam date is set.", "कोई तारीख़ तय नहीं है।")}</p> : null}
          </Card>
        )}
        {!home ? (
          <Fold title={t("Add an exam date", "परीक्षा की तारीख़ जोड़ें")}>
            <form className="grid grid-cols-2 gap-2" onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const at = (name: string) => String(form.get(name) ?? "");
              void run(async () => { await addExamDay({ data: { schoolId, classLabel: klass, exam: at("exam"), subject: at("subject"), day: at("day"), time: at("time"), max: Number(at("max")) || 100 } }); await reload(); });
            }}>
              <Field label={t("Exam", "परीक्षा")} name="exam" required placeholder={t("Half yearly", "अर्धवार्षिक")} />
              <Field label={t("Subject", "विषय")} name="subject" required />
              <Field label={t("Day", "दिन")} name="day" type="date" min={ws.today} required />
              <Field label={t("Time", "समय")} name="time" type="time" />
              <Field label={t("Marks", "अंक")} name="max" inputMode="numeric" defaultValue="100" />
              <Btn className="self-end" disabled={busy}>{t("Add", "जोड़ें")}</Btn>
            </form>
          </Fold>
        ) : null}
        {!home && pupils.length ? <div className="mt-6"><Pick label={t("Report card of", "किसका रिपोर्ट कार्ड")} items={pupils.map((row) => [row.id, `${row.rollNo ? `${row.rollNo}. ` : ""}${row.name}`] as const)} value={chosen} onChange={setChildId} /></div> : null}
      </div>
      {chosen ? <ReportCard schoolId={schoolId} learnerId={chosen} /> : null}
    </div>
  );
}

function ReportCard({ schoolId, learnerId }: { schoolId: string; learnerId: string }) {
  const { t } = useT();
  const { data, error } = useLoad(learnerId, () => reportCard({ data: { schoolId, learnerId } }));
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Making the report card")} />;
  return (
    <>
      <article className="mt-3 rounded-card border-2 border-[#145a41] bg-white p-4 text-[#17224d]">
        <header className="flex items-start justify-between gap-3 border-b-2 border-[#145a41] pb-3">
          <div><p className="text-xl leading-tight font-bold">{data.school}</p><p className="text-sm">{[data.district, data.board, data.year].filter(Boolean).join(", ")}</p><h2 className="mt-2 text-lg">{t("Report card", "रिपोर्ट कार्ड")}</h2></div>
          {data.image ? <img src={data.image} alt={data.name} className="h-20 w-16 rounded-md object-cover" /> : null}
        </header>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          {[[t("Name", "नाम"), data.name], [t("Class", "कक्षा"), data.classLabel], [t("Roll no.", "रोल नं."), data.rollNo], [t("Born", "जन्म"), data.dob], [t("Guardian", "अभिभावक"), data.father], [t("Mother", "माता"), data.mother]].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="inline text-[#56617f]">{label} </dt><dd className="inline font-semibold">{value}</dd></div>)}
        </dl>
        {data.rows.length ? (
          <table className="mt-3 w-full text-sm">
            <thead><tr className="border-b border-[#145a41] text-left"><th className="py-1.5 font-semibold">{t("Subject and test", "विषय और परीक्षा")}</th><th className="text-right font-semibold">{t("Marks", "अंक")}</th><th className="w-14 text-right font-semibold">{t("Grade", "ग्रेड")}</th></tr></thead>
            <tbody>{data.rows.map((row, index) => <tr key={index} className="border-b border-[#d9e0ec]"><td className="py-1.5"><strong className="font-semibold">{tr(row.subject)}</strong> {row.title}</td><td className="text-right tabular-nums">{row.marks}/{row.max}</td><td className="text-right font-semibold">{row.grade}</td></tr>)}</tbody>
            <tfoot><tr className="font-bold"><td className="py-2">{t("Total", "कुल")}</td><td className="text-right tabular-nums">{data.got}/{data.max}</td><td className="text-right">{data.grade}</td></tr></tfoot>
          </table>
        ) : <p className="mt-3 text-sm">{t("No marks are saved in this class yet.", "इस कक्षा के अंक अभी नहीं चढ़े हैं।")}</p>}
        <p className="mt-2 flex justify-between gap-3 font-semibold">{data.max ? <span>{data.percent}%</span> : <span />}<span>{t("Attendance", "हाज़िरी")} {data.here}/{data.marked}</span></p>
        <footer className="mt-10 flex justify-between text-sm"><span>{t("Class teacher", "कक्षा शिक्षक")}</span><span>{t("Principal", "प्रधानाचार्य")}</span></footer>
      </article>
      <Btn className="no-print mt-3 w-full" onClick={() => window.print()}>{t("Print or save PDF", "प्रिंट या PDF सेव करें")}</Btn>
    </>
  );
}

/* Question papers */

export function PaperDesk() {
  const { school, ws } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const labels = useClasses();
  const { data, error, reload } = useLoad(schoolId, () => paperList({ data: { schoolId } }), "paperList");
  const [form, setForm] = useState({ classLabel: labels.includes("10") ? "10" : labels[0]!, subject: "", topics: "", marks: "40", minutes: "90", lang: ws.profile.language as "en" | "hi", level: "mixed", answers: true });
  const [paper, setPaper] = useState<{ id: string; title: string; body: string } | null>(null);
  const { busy, run } = useBusy();
  const set = (key: "subject" | "topics" | "marks" | "minutes") => (event: { target: { value: string } }) => setForm((old) => ({ ...old, [key]: event.target.value }));
  if (paper) return (
    <div>
      <div className="no-print">
        <PageTitle title={t("Check the paper", "पेपर जाँचें")}><Btn kind="ghost" onClick={() => setPaper(null)}>{t("Back", "वापस")}</Btn></PageTitle>
        <p className="mb-2 rounded-card bg-yellow-tint p-3 text-sm">{t("AI can make mistakes. Read every question and add up the marks before you print.", "एआई ग़लती कर सकता है। छापने से पहले हर सवाल पढ़ें और अंक जोड़कर देखें।")}</p>
        <Field label={t("Title", "शीर्षक")} value={paper.title} onChange={(event) => setPaper({ ...paper, title: event.target.value })} />
        <textarea aria-label={t("Question paper", "प्रश्न पत्र")} className="mt-2 min-h-[60vh] w-full rounded-card border border-line p-3 leading-relaxed" value={paper.body} onChange={(event) => setPaper({ ...paper, body: event.target.value })} />
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn disabled={busy} onClick={() => void run(async () => { const saved = await savePaper({ data: { schoolId, id: paper.id, classLabel: form.classLabel, subject: form.subject, title: paper.title, body: paper.body } }); setPaper({ ...paper, id: saved.id }); toast.success(t("Saved.", "सेव हुआ।")); await reload(); })}>{t("Save", "सेव करें")}</Btn>
          <Btn kind="line" onClick={() => window.print()}>{t("Print or PDF", "प्रिंट या PDF")}</Btn>
        </div>
      </div>
      <div className="print-only"><h1 className="text-center text-xl font-bold">{school?.name}</h1><p className="mb-4 text-center">{paper.title}</p><p className="whitespace-pre-wrap">{paper.body}</p></div>
    </div>
  );
  return (
    <div>
      <SceneHead scene="office" title={t("Question paper maker", "प्रश्न पत्र बनाएँ")}>{t("Write the chapters. AI writes a first draft for you to check.", "पाठ लिखें। एआई पहला ड्राफ़्ट बनाएगा, आप जाँचें।")}</SceneHead>
      <Card>
        <div className="grid grid-cols-2 gap-2">
          <Pick label={t("Class", "कक्षा")} items={labels.map((label) => [label, hi ? `कक्षा ${label}` : `Class ${label}`] as const)} value={form.classLabel} onChange={(classLabel) => setForm({ ...form, classLabel })} />
          <Field label={t("Subject", "विषय")} value={form.subject} onChange={set("subject")} />
          <div className="col-span-2"><Area label={t("Chapters or topics", "पाठ या विषय-वस्तु")} value={form.topics} onChange={set("topics")} /></div>
          <Field label={t("Total marks", "कुल अंक")} inputMode="numeric" value={form.marks} onChange={set("marks")} />
          <Field label={t("Minutes", "मिनट")} inputMode="numeric" value={form.minutes} onChange={set("minutes")} />
          <Pick label={t("Language", "भाषा")} items={[["hi", "हिंदी"], ["en", tr("English")]]} value={form.lang} onChange={(lang) => setForm({ ...form, lang: lang as "en" | "hi" })} />
          <Pick label={t("Level", "स्तर")} items={[["easy", t("Easy", "आसान")], ["mixed", t("Mixed", "मिला-जुला")], ["hard", t("Hard", "कठिन")]]} value={form.level} onChange={(level) => setForm({ ...form, level })} />
        </div>
        <Check label={t("Add the answer key", "उत्तर भी लिखें")} on={form.answers} onChange={(answers) => setForm({ ...form, answers })} />
        <Btn className="mt-2 w-full" disabled={busy || !form.subject.trim() || form.topics.trim().length < 3} onClick={() => void run(async () => { const draft = await draftPaper({ data: { schoolId, ...form, marks: Number(form.marks) || 40, minutes: Number(form.minutes) || 60 } }); setPaper({ id: "", title: `${form.subject}, ${t("class", "कक्षा")} ${form.classLabel}, ${draft.marks} ${t("marks", "अंक")}`, body: draft.body }); window.scrollTo(0, 0); })}>{busy ? t("Writing, up to a minute…", "लिख रहा है, एक मिनट तक…") : t("Write the paper", "पेपर लिखें")}</Btn>
      </Card>
      {error ? <div className="mt-3"><Empty>{error}</Empty></div> : null}
      {data?.length ? (
        <Card className="mt-3">
          <h2 className="text-lg">{t("Saved papers", "सेव किए पेपर")}</h2>
          {data.map((row) => (
            <div key={row.id} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
              <button type="button" className="min-h-11 min-w-0 flex-1 text-left" onClick={() => { setForm({ ...form, classLabel: row.classLabel, subject: row.subject }); setPaper({ id: row.id, title: row.title, body: row.body }); }}><span className="block leading-tight font-semibold">{row.title}</span><span className="text-sm text-muted">{shortDay(row.at, hi)}</span></button>
              <Btn kind="ghost" onClick={() => { if (window.confirm(t("Delete this paper?", "यह पेपर हटाएँ?"))) void removePaper({ data: { schoolId, id: row.id } }).then(reload).catch(fail); }}>{t("Delete", "हटाएँ")}</Btn>
            </div>
          ))}
        </Card>
      ) : null}
    </div>
  );
}

/* Photos */

export function PhotosDesk() {
  const { school } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(schoolId, () => photoList({ data: { schoolId } }), "photoList");
  const [title, setTitle] = useState("");
  const [view, setView] = useState<{ id: string; title: string; image: string } | null>(null);
  const { busy, run } = useBusy();
  const input = "absolute inset-0 h-full w-full cursor-pointer opacity-0";
  return (
    <div>
      <PageTitle title={t("School photos", "स्कूल की तस्वीरें")} />
      {data?.office ? (
        <Card className="mb-3">
          <Field label={t("What is in the photo", "तस्वीर में क्या है")} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("Sports day", "खेल दिवस")} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className={`relative flex min-h-12 items-center justify-center gap-2 rounded-xl bg-green px-3 text-center font-semibold text-green-ink ${busy ? "opacity-45" : ""}`}><ImagePlus aria-hidden className="h-5 w-5 shrink-0" />{busy ? t("Adding…", "जुड़ रही है…") : t("Add photos", "तस्वीरें जोड़ें")}
              <input type="file" accept="image/*" multiple disabled={busy} className={input} aria-label={t("Add photos", "तस्वीरें जोड़ें")} onChange={(event) => { const files = [...(event.target.files ?? [])].slice(0, 10); event.target.value = ""; void run(async () => { for (const file of files) await addPhoto({ data: { schoolId, kind: "gallery", title, image: await shrink(file, 1400, 440_000), thumb: await shrink(file, 360, 55_000, 1) } }); setTitle(""); await reload(); }); }} /></label>
            <label className="relative flex min-h-12 items-center justify-center rounded-xl border border-line px-3 text-center font-semibold">{t("Change the front photo", "सामने की तस्वीर बदलें")}
              <input type="file" accept="image/*" disabled={busy} className={input} aria-label={t("Change the front photo", "सामने की तस्वीर बदलें")} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void run(async () => { await addPhoto({ data: { schoolId, kind: "cover", title: "", image: await shrink(file, 1280, 300_000, 1.4) } }); await qc.invalidateQueries({ queryKey: ["cover"] }); toast.success(t("Everyone in the school sees it on the first screen.", "अब स्कूल में सबको पहली स्क्रीन पर दिखेगी।")); }); }} /></label>
          </div>
          <p className="mt-2 text-sm text-muted">{t("All parents and students of this school can see these. Take the family's permission before you add a child's photo.", "इस स्कूल के सब अभिभावक और विद्यार्थी इन्हें देख सकते हैं। बच्चे की तस्वीर डालने से पहले परिवार से पूछें।")}</p>
        </Card>
      ) : null}
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening the album")} /> : !data.photos.length ? <Empty>{t("No photo yet.", "अभी कोई तस्वीर नहीं।")}</Empty> : null}
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
        {data?.photos.map((row) => (
          <button key={row.id} type="button" className="relative aspect-square overflow-hidden rounded-lg bg-line" onClick={() => void openPhoto({ data: { schoolId, id: row.id } }).then((full) => setView({ id: row.id, title: row.title, image: full.image })).catch(fail)}>
            <img src={row.thumb} alt={row.title || shortDay(row.at, hi)} className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
      <Sheet open={Boolean(view)} onOpenChange={(open) => { if (!open) setView(null); }} title={view?.title || t("Photo", "तस्वीर")}>
        {view ? <><img src={view.image} alt={view.title} className="w-full rounded-card" />{data?.office ? <Btn className="mt-3 text-berry" kind="line" onClick={() => void removePhoto({ data: { schoolId, id: view.id } }).then(() => { setView(null); return reload(); }).catch(fail)}>{t("Remove this photo", "यह तस्वीर हटाएँ")}</Btn> : null}</> : null}
      </Sheet>
    </div>
  );
}

