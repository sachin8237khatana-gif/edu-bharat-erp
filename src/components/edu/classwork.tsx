import { Camera, Check as Tick, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { addSyllabus, answerDoubt, askDoubt, doubtDesk, draftAnswer, markSyllabus, myDoubts, syllabus } from "@/lib/edubharat/classwork-api";
import { classSort, percent } from "@/lib/edubharat/power";
import { Area, Badge, Btn, Card, Empty, Field, Fold, PageTitle, SectionTitle, shortDay, subjectColor, Tabs, Waiting } from "./bits";
import { useCampus } from "./provider";
import { useSubjects } from "./subjects";
import { shrink, useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

const klass = (hi: boolean, label: string) => (/^\d/.test(label) ? (hi ? `कक्षा ${label}` : `Class ${label}`) : label);

/** How far each class is in each book. The teacher ticks a chapter the day it is finished; the office sees every class on one page. */
export function SyllabusDesk() {
  const { school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const { lists } = useSubjects();
  const { data, error, reload } = useLoad(schoolId, () => syllabus({ data: { schoolId } }), "syllabus");
  const { busy, run } = useBusy();
  const [label, setLabel] = useState("*");
  const [subject, setSubject] = useState("");
  const [lines, setLines] = useState("");
  if (error) return <Empty>{error}</Empty>;
  if (!data || !lists) return <Waiting label={t("Opening the syllabus", "पाठ्यक्रम खुल रहा है")} />;
  const labels = Object.keys(lists).sort(classSort);
  const rate = (rows: typeof data) => percent(rows.filter((row) => row.doneOn).length, rows.length);
  const bar = (rows: typeof data, name: string) => <div className="flex items-center gap-3"><span className="w-28 shrink-0 truncate text-sm">{name}</span><span className="h-3.5 flex-1 overflow-hidden rounded-[4px] bg-sunk"><span className="block h-full rounded-[4px]" style={{ width: `${rate(rows)}%`, background: subjectColor(rows[0]?.subject ?? name) }} /></span><span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums">{rows.length ? `${rows.filter((row) => row.doneOn).length}/${rows.length}` : "–"}</span></div>;
  const mine = data.filter((row) => row.classLabel === label);
  const names = [...new Set([...(lists[label] ?? []), ...mine.map((row) => row.subject)])];
  const now = names.includes(subject) ? subject : names[0] ?? "";
  const rows = mine.filter((row) => row.subject === now);
  return (
    <div>
      <PageTitle title={t("Syllabus", "पाठ्यक्रम")} eyebrow={t("What is taught, what is left", "क्या पढ़ा दिया, क्या बाक़ी है")} />
      <Tabs items={[["*", t("All classes", "सब कक्षाएँ")] as const, ...labels.map((item) => [item, klass(hi, item)] as const)]} value={label} onChange={setLabel} />
      {label === "*" ? labels.map((item) => {
        const of = data.filter((row) => row.classLabel === item);
        const subjects = [...new Set(of.map((row) => row.subject))];
        return <Card key={item} className="mb-3"><div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-lg">{klass(hi, item)}</h2><button type="button" className="min-h-11 font-semibold text-blue" onClick={() => setLabel(item)}>{t("Open", "खोलें")}</button></div>{subjects.length ? <div className="grid gap-2">{subjects.map((name) => <div key={name}>{bar(of.filter((row) => row.subject === name), tr(name))}</div>)}</div> : <p className="text-muted">{t("No chapter list yet.", "अभी अध्यायों की सूची नहीं है।")}</p>}</Card>;
      }) : (
        <>
          <div className="no-bar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1">{names.map((name) => <button key={name} type="button" aria-pressed={name === now} onClick={() => setSubject(name)} className="min-h-11 shrink-0 rounded-xl border-2 px-4 font-semibold" style={name === now ? { background: subjectColor(name), borderColor: subjectColor(name), color: "#fff" } : { borderColor: subjectColor(name) }}>{tr(name)}</button>)}</div>
          {rows.length ? <><Card className="mb-3">{bar(rows, `${rate(rows)}%`)}</Card><div className="overflow-hidden rounded-card bg-surface shadow-lift">{rows.map((row, index) => (
            <div key={row.id} className="flex min-h-14 items-center gap-1 border-b border-line pr-1 last:border-0">
              <button type="button" disabled={busy} aria-pressed={Boolean(row.doneOn)} onClick={() => void run(async () => { await markSyllabus({ data: { schoolId, id: row.id, done: !row.doneOn } }); await reload(); })} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 ${row.doneOn ? "border-green bg-green text-green-ink" : "border-line text-muted"}`}>{row.doneOn ? <Tick aria-hidden className="h-5 w-5" /> : index + 1}</span><span className="min-w-0"><span className="block leading-tight font-medium">{row.title}</span>{row.doneOn ? <span className="block text-sm text-muted">{shortDay(row.doneOn, hi)}{row.by ? `, ${row.by}` : ""}</span> : null}</span></button>
              <button type="button" disabled={busy} aria-label={`${t("Remove", "हटाएँ")}: ${row.title}`} onClick={() => { if (window.confirm(t(`Remove "${row.title}"?`, `“${row.title}” हटाएँ?`))) void run(async () => { await markSyllabus({ data: { schoolId, id: row.id, remove: true } }); await reload(); }); }} className="grid h-11 w-11 place-items-center text-muted"><Trash2 aria-hidden className="h-4.5 w-4.5" /></button>
            </div>
          ))}</div></> : null}
          <Fold title={t("Add chapters", "अध्याय जोड़ें")} open={!rows.length}>
            <Area label={t("One chapter on each line", "हर लाइन में एक अध्याय")} value={lines} rows={6} onChange={(event) => setLines(event.target.value)} placeholder={t("Real numbers\nPolynomials", "वास्तविक संख्याएँ\nबहुपद")} />
            <Btn className="mt-2 w-full" disabled={busy || !lines.trim() || !now} onClick={() => void run(async () => { await addSyllabus({ data: { schoolId, classLabel: label, subject: now, lines: lines.split("\n") } }); setLines(""); await reload(); })}>{t("Add to the list", "सूची में जोड़ें")}</Btn>
          </Fold>
        </>
      )}
    </div>
  );
}

/** A child's question with a photo of the notebook, and the teacher's answer under it. */
export function DoubtsDesk() {
  const { ws } = useCampus();
  return ["student", "parent"].includes(ws.profile.activeRole) ? <MyDoubts /> : <TeacherDoubts />;
}

function MyDoubts() {
  const { learner } = useCampus();
  const { hi, t } = useT();
  const { data, error, reload } = useLoad(learner?.id ?? "", () => myDoubts({ data: {} }), "myDoubts");
  const { busy, run } = useBusy();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [image, setImage] = useState("");
  return (
    <div>
      <PageTitle title={t("Ask your teacher", "शिक्षक से पूछें")} />
      <Card>
        <Field label={t("Subject", "विषय")} value={subject} maxLength={60} onChange={(event) => setSubject(event.target.value)} placeholder={t("Mathematics", "गणित")} />
        <div className="mt-2"><Area label={t("Your question", "आपका सवाल")} value={body} maxLength={1000} onChange={(event) => setBody(event.target.value)} /></div>
        {image ? <img src={image} alt={t("Your photo", "आपकी फ़ोटो")} className="mt-2 max-h-48 rounded-xl" /> : null}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line font-semibold"><Camera aria-hidden className="h-5 w-5" />{image ? t("Change photo", "फ़ोटो बदलें") : t("Add a photo", "फ़ोटो लगाएँ")}<input type="file" accept="image/*" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void run(async () => setImage(await shrink(file, 1200, 380_000))); }} /></label>
          <Btn disabled={busy || body.trim().length < 5} onClick={() => void run(async () => { await askDoubt({ data: { subject, body, image } }); setBody(""); setImage(""); toast.success(t("Sent to your teacher.", "शिक्षक के पास पहुँच गया।")); await reload(); })}>{t("Send", "भेजें")}</Btn>
        </div>
      </Card>
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={t("Opening questions", "सवाल खुल रहे हैं")} /> : data.length ? <SectionTitle title={t("My questions", "मेरे सवाल")} /> : null}
      {data?.map((row) => (
        <Card key={row.id} className="mb-3"><p className="text-sm text-muted">{tr(row.subject)}, {shortDay(row.at, hi)}</p><p className="mt-0.5 font-semibold whitespace-pre-line">{row.body}</p>{row.image ? <img src={row.image} alt="" loading="lazy" className="mt-2 max-h-48 rounded-xl" /> : null}{row.answer ? <div className="mt-3 rounded-xl bg-mint p-3"><p className="text-sm font-semibold text-green">{row.by}</p><p className="whitespace-pre-line">{row.answer}</p></div> : <p className="mt-2 text-sm text-marigold">{t("The teacher has not answered yet.", "शिक्षक का जवाब अभी नहीं आया।")}</p>}</Card>
      ))}
    </div>
  );
}

function TeacherDoubts() {
  const { school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(schoolId, () => doubtDesk({ data: { schoolId } }), "doubtDesk");
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening questions", "सवाल खुल रहे हैं")} />;
  const open = data.filter((row) => !row.answer);
  return (
    <div>
      <PageTitle title={t("Students' questions", "विद्यार्थियों के सवाल")}>{open.length ? <Badge tone="yellow">{hi ? `${open.length} बाक़ी` : `${open.length} waiting`}</Badge> : null}</PageTitle>
      {open.map((row) => <AnswerCard key={row.id} row={row} schoolId={schoolId} onDone={reload} />)}
      {!data.length ? <Empty>{t("No question yet. Students ask from their own login.", "अभी कोई सवाल नहीं। विद्यार्थी अपने लॉगिन से पूछते हैं।")}</Empty> : !open.length ? <Empty>{t("Every question is answered.", "सब सवालों के जवाब दे दिए।")}</Empty> : null}
      {data.some((row) => row.answer) ? <Fold title={t("Answered", "जवाब दिए हुए")} hint={String(data.length - open.length)}>{data.filter((row) => row.answer).map((row) => <div key={row.id} className="border-b border-line py-3 last:border-0"><p className="text-sm text-muted">{row.name}, {klass(hi, row.classLabel)}, {tr(row.subject)}</p><p className="font-semibold">{row.body}</p><p className="mt-1 whitespace-pre-line">{row.answer}</p></div>)}</Fold> : null}
    </div>
  );
}

function AnswerCard({ row, schoolId, onDone }: { row: Awaited<ReturnType<typeof doubtDesk>>[number]; schoolId: string; onDone: () => Promise<void> }) {
  const { hi, t } = useT();
  const { busy, run } = useBusy();
  const [answer, setAnswer] = useState("");
  return (
    <Card className="mb-3">
      <p className="text-sm text-muted">{row.name}, {klass(hi, row.classLabel)}, {tr(row.subject)}, {shortDay(row.at, hi)}</p>
      <p className="mt-0.5 text-lg leading-snug font-semibold whitespace-pre-line">{row.body}</p>
      {row.image ? <img src={row.image} alt="" loading="lazy" className="mt-2 max-h-72 rounded-xl" /> : null}
      <div className="mt-2"><Area label={t("Your answer", "आपका जवाब")} value={answer} rows={4} maxLength={3000} onChange={(event) => setAnswer(event.target.value)} /></div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Btn kind="line" disabled={busy} onClick={() => void run(async () => setAnswer((await draftAnswer({ data: { schoolId, id: row.id, lang: hi ? "hi" : "en" } })).text))}><Sparkles aria-hidden className="h-5 w-5" />{t("AI draft", "एआई से ड्राफ़्ट")}</Btn>
        <Btn disabled={busy || answer.trim().length < 2} onClick={() => void run(async () => { await answerDoubt({ data: { schoolId, id: row.id, answer } }); await onDone(); })}>{t("Send answer", "जवाब भेजें")}</Btn>
      </div>
    </Card>
  );
}
