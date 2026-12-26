import { useQueryClient } from "@tanstack/react-query";
import { ScanLine } from "lucide-react";
import { useState } from "react";
import { classScores, makeExam, saveResults } from "@/lib/edubharat/classwork-api";
import { removeTest } from "@/lib/edubharat/erp-api";
import { classSort, gradeOf, percent } from "@/lib/edubharat/power";
import { Btn, Card, Check, Empty, Field, Fold, PageTitle, Pick, Stat, subjectColor, Tabs } from "./bits";
import { useCampus } from "./provider";
import { useSubjects } from "./subjects";
import { useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

type View = "subject" | "child" | "sheet";
const KIND = [["chapter", "Chapter test", "अध्याय परीक्षा", "20"], ["unit", "Unit test", "इकाई परीक्षा", "25"], ["term", "Term exam", "सत्र परीक्षा", "100"], ["final", "Final exam", "वार्षिक परीक्षा", "100"]] as const;

/** One exam holds many subjects. Marks go in subject by subject, or child by child, and the class sheet adds itself up. */
export function MarksDesk() {
  const { ws, school, setSection } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const { lists } = useSubjects();
  const schoolId = school?.id ?? "";
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const [klass, setKlass] = useState(labels[0] ?? "");
  const [title, setTitle] = useState("");
  const [view, setView] = useState<View>("subject");
  const [subject, setSubject] = useState("");
  const [childId, setChildId] = useState("");
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [tell, setTell] = useState(false);
  const { busy, run } = useBusy();
  const saved = useLoad(`scores-${schoolId}-${klass}`, async () => (klass ? classScores({ data: { schoolId, classLabel: klass } }) : []));
  if (!labels.length) return <><PageTitle title={t("Marks", "अंक")} /><Empty>{t("No student is in your classes yet.", "आपकी कक्षाओं में अभी कोई विद्यार्थी नहीं है।")}</Empty></>;

  const all = ws.assessments.filter((row) => row.schoolId === schoolId && row.classLabel === klass);
  const titles = [...new Set(all.map((row) => row.title))];
  const nowTitle = titles.includes(title) ? title : titles.at(-1) ?? "";
  const exams = all.filter((row) => row.title === nowTitle);
  const exam = exams.find((row) => row.subject === subject) ?? exams[0];
  const kids = ws.learners.filter((row) => row.schoolId === schoolId && row.classLabel === klass).sort((a, b) => a.section.localeCompare(b.section) || Number(a.rollNo) - Number(b.rollNo) || a.name.localeCompare(b.name));
  const child = kids.find((row) => row.id === childId) ?? kids[0];
  const book = new Map((saved.data ?? []).filter((row) => exams.some((item) => item.id === row.assessmentId)).map((row) => [`${row.assessmentId}:${row.learnerId}`, row.marks]));
  const old = (examId: string, id: string) => book.get(`${examId}:${id}`);
  const value = (examId: string, id: string) => typed[`${examId}:${id}`] ?? old(examId, id)?.toString() ?? "";
  const wrong = (text: string, max: number) => text.trim() !== "" && (!/^\d+$/.test(text.trim()) || Number(text) > max);
  const cells = Object.entries(typed).flatMap(([key, text]) => {
    const at = key.indexOf(":");
    const [examId, learnerId] = [key.slice(0, at), key.slice(at + 1)];
    const before = old(examId, learnerId);
    return exams.some((item) => item.id === examId) && text.trim() !== String(before ?? "") ? [{ examId, learnerId, marks: text.trim() === "" ? null : Number(text) }] : [];
  });
  const bad = cells.some((cell) => cell.marks != null && wrong(String(cell.marks), exams.find((item) => item.id === cell.examId)!.maxMarks)) || Object.entries(typed).some(([key, text]) => { const item = exams.find((row) => key.startsWith(`${row.id}:`)); return item ? wrong(text, item.maxMarks) : false; });
  const leave = (go: () => void) => { if (cells.length && !window.confirm(t("Marks typed here are not saved. Leave them?", "लिखे हुए अंक सहेजे नहीं हैं। छोड़ दें?"))) return; setTyped({}); go(); };

  const input = (item: (typeof exams)[number], id: string, name: string, wide = false) => {
    const text = value(item.id, id);
    return <input inputMode="numeric" aria-label={`${name}, ${t("marks", "अंक")}`} aria-invalid={wrong(text, item.maxMarks)} className={`min-h-11 ${wide ? "w-20 text-lg" : "w-16"} rounded-xl border bg-sunk px-2 text-center font-semibold tabular-nums ${wrong(text, item.maxMarks) ? "border-berry text-berry" : "border-line"}`} value={text} onChange={(event) => setTyped((prev) => ({ ...prev, [`${item.id}:${id}`]: event.target.value }))} />;
  };
  const totals = kids.map((kid) => { const has = exams.filter((item) => old(item.id, kid.id) != null); const got = has.reduce((sum, item) => sum + old(item.id, kid.id)!, 0); const max = has.reduce((sum, item) => sum + item.maxMarks, 0); return { kid, got, max, rate: max ? (got / max) * 100 : -1, count: has.length }; });
  const rank = (rate: number) => 1 + totals.filter((row) => row.rate > rate && row.count === exams.length).length;
  const done = exam ? kids.map((kid) => old(exam.id, kid.id)).filter((mark): mark is number => mark != null) : [];

  return (
    <div>
      <div className="no-print">
        <PageTitle title={t("Marks", "अंक")}><Btn kind="line" onClick={() => setSection("scan")}><ScanLine aria-hidden className="h-5 w-5" />{t("Scan a result sheet", "परिणाम का पन्ना स्कैन करें")}</Btn></PageTitle>
        <Tabs items={labels.map((label) => [label, `${t("Class", "कक्षा")} ${label}`] as const)} value={klass} onChange={(next) => leave(() => { setKlass(next); setTitle(""); setSubject(""); setChildId(""); })} />
        <NewExam key={klass} schoolId={schoolId} klass={klass} names={lists?.[klass] ?? []} open={!titles.length} onMade={async (made) => { await qc.invalidateQueries({ queryKey: ["ws"] }); setTitle(made); setSubject(""); }} />
      </div>
      {exam ? (
        <>
          <div className="no-print mt-3 grid gap-3">
            <Pick label={t("Exam", "परीक्षा")} items={titles.map((name) => [name, `${name} (${all.filter((row) => row.title === name).length} ${all.filter((row) => row.title === name).length === 1 ? t("subject", "विषय") : t("subjects", "विषय")})`] as const)} value={nowTitle} onChange={(next) => leave(() => { setTitle(next); setSubject(""); })} />
            <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl bg-sunk p-1">{([["subject", t("By subject", "विषय से")], ["child", t("By child", "बच्चे से")], ["sheet", t("Result sheet", "परिणाम")]] as const).map(([id, name]) => <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={`min-h-12 rounded-lg px-1 leading-tight font-semibold ${view === id ? "bg-surface text-ink shadow-lift" : "text-muted"}`}>{name}</button>)}</div>
          </div>
          {view === "subject" ? (
            <>
              <div className="no-print no-bar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1">{exams.map((row) => <button key={row.id} type="button" aria-pressed={row.id === exam.id} onClick={() => setSubject(row.subject)} className="min-h-11 shrink-0 rounded-xl border-2 px-4 font-semibold" style={row.id === exam.id ? { background: subjectColor(row.subject), borderColor: subjectColor(row.subject), color: "#fff" } : { borderColor: subjectColor(row.subject) }}>{tr(row.subject)}</button>)}</div>
              <div className="my-3 grid grid-cols-3 gap-2">
                <Stat label={t("Marks saved", "अंक भरे")} value={`${done.length}/${kids.length}`} />
                <Stat label={t("Class average", "कक्षा औसत")} value={done.length ? `${percent(done.reduce((sum, mark) => sum + mark, 0) / done.length, exam.maxMarks)}%` : "–"} tone="blue" />
                <Stat label={t(`Highest of ${exam.maxMarks}`, `${exam.maxMarks} में सबसे ज़्यादा`)} value={done.length ? Math.max(...done) : "–"} tone="green" />
              </div>
              <div className="overflow-hidden rounded-card bg-surface shadow-lift">{kids.map((kid) => { const text = value(exam.id, kid.id); return (
                <label key={kid.id} className="flex min-h-14 items-center gap-3 border-b border-line px-4 py-1.5 last:border-0">
                  <span className="w-7 shrink-0 text-sm text-muted tabular-nums">{kid.rollNo}</span><span className="min-w-0 flex-1 leading-tight font-medium">{kid.name}</span>
                  <span className="w-8 text-right text-sm font-semibold text-muted">{text.trim() && !wrong(text, exam.maxMarks) ? gradeOf(percent(Number(text), exam.maxMarks)) : ""}</span>{input(exam, kid.id, kid.name)}
                </label>
              ); })}</div>
              <Btn className="mt-2 text-berry!" kind="ghost" disabled={busy} onClick={() => { if (window.confirm(t(`Remove ${exam.subject} from ${exam.title}, with its marks?`, `${exam.title} से ${tr(exam.subject)} और उसके अंक हटाएँ?`))) void run(async () => { await removeTest({ data: { schoolId, examId: exam.id } }); setSubject(""); setTyped({}); await qc.invalidateQueries({ queryKey: ["ws"] }); }); }}>{t(`Remove ${exam.subject} from this exam`, `इस परीक्षा से ${tr(exam.subject)} हटाएँ`)}</Btn>
            </>
          ) : view === "child" && child ? (
            <>
              <div className="mt-3"><Pick label={t("Student", "विद्यार्थी")} value={child.id} onChange={setChildId} items={kids.map((kid) => [kid.id, `${kid.rollNo ? `${kid.rollNo}. ` : ""}${kid.name}`] as const)} /></div>
              <div className="mt-3 overflow-hidden rounded-card bg-surface shadow-lift">{exams.map((row) => { const text = value(row.id, child.id); return (
                <label key={row.id} className="flex min-h-16 items-center gap-3 border-b border-line pr-4 last:border-0"><span aria-hidden className="h-16 w-2 shrink-0" style={{ background: subjectColor(row.subject) }} /><span className="min-w-0 flex-1 text-lg leading-tight font-medium">{tr(row.subject)}</span><span className="text-sm font-semibold text-muted">{text.trim() && !wrong(text, row.maxMarks) ? gradeOf(percent(Number(text), row.maxMarks)) : ""}</span>{input(row, child.id, row.subject, true)}<span className="w-10 text-sm text-muted tabular-nums">/ {row.maxMarks}</span></label>
              ); })}</div>
              <div className="mt-2 flex justify-between"><Btn kind="line" disabled={kids[0]?.id === child.id} onClick={() => setChildId(kids[kids.indexOf(child) - 1]!.id)}>{t("Before", "पिछला")}</Btn><Btn kind="line" disabled={kids.at(-1)?.id === child.id} onClick={() => setChildId(kids[kids.indexOf(child) + 1]!.id)}>{t("Next child", "अगला बच्चा")}</Btn></div>
            </>
          ) : (
            <div className="mt-3">
              <div className="register overflow-x-auto rounded-card bg-surface shadow-lift">
                <p className="print-only mb-2 text-center text-base font-bold">{school?.name}. {t("Class", "कक्षा")} {klass}, {nowTitle}</p>
                <table className="w-full border-collapse text-center text-sm tabular-nums">
                  <thead><tr><th className="sticky left-0 z-[1] min-w-32 border border-line bg-surface px-2 py-2 text-left">{t("Name", "नाम")}</th>{exams.map((row) => <th key={row.id} className="border border-line px-1.5 py-1.5 leading-tight"><span style={{ color: subjectColor(row.subject) }}>{tr(row.subject)}</span><span className="block font-normal text-muted">{row.maxMarks}</span></th>)}<th className="border border-line px-1.5">{t("Total", "कुल")}</th><th className="border border-line px-1.5">%</th><th className="border border-line px-1.5">{t("Grade", "ग्रेड")}</th><th className="border border-line px-1.5">{t("Rank", "स्थान")}</th></tr></thead>
                  <tbody>{totals.map(({ kid, got, max, rate, count }) => <tr key={kid.id}><th className="sticky left-0 z-[1] border border-line bg-surface px-2 py-2 text-left font-medium">{kid.rollNo ? `${kid.rollNo}. ` : ""}{kid.name}</th>{exams.map((row) => { const mark = old(row.id, kid.id); return <td key={row.id} className={`border border-line px-1.5 ${mark != null && percent(mark, row.maxMarks) < 33 ? "bg-red-tint font-bold text-berry" : ""}`}>{mark ?? "–"}</td>; })}<td className="border border-line px-1.5 font-semibold">{max ? `${got}/${max}` : "–"}</td><td className="border border-line px-1.5 font-semibold">{max ? Math.round(rate) : "–"}</td><td className="border border-line px-1.5">{max ? gradeOf(rate) : "–"}</td><td className="border border-line px-1.5">{count === exams.length ? rank(rate) : "–"}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="no-print mt-2 text-sm text-muted">{t("A rank comes when every subject has marks. Red is below 33%.", "सारे विषयों के अंक भरने पर स्थान आता है। लाल मतलब 33% से कम।")}</p>
              <Btn className="no-print mt-3 w-full" kind="line" onClick={() => window.print()}>{t("Print or PDF", "प्रिंट या पीडीएफ़")}</Btn>
            </div>
          )}
          {view !== "sheet" && (cells.length || bad) ? (
            <Card className="no-print sticky bottom-20 z-10 mt-3 border border-line md:bottom-4">
              <Check label={t("Tell the parents that marks are ready", "अभिभावकों को बताएँ कि अंक आ गए")} on={tell} onChange={setTell} />
              <Btn className="mt-1 w-full" disabled={busy || !cells.length || bad} onClick={() => void run(async () => {
                const result = await saveResults({ data: { schoolId, tell, cells } });
                await saved.reload();
                setTyped({}); setTell(false);
                toast.success(hi ? `${result.saved} अंक सहेजे।` : `${result.saved} marks saved.`);
              })}>{cells.length ? (hi ? `${cells.length} अंक सहेजें` : `Save ${cells.length} marks`) : t("Save marks", "अंक सहेजें")}</Btn>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function NewExam({ schoolId, klass, names, open, onMade }: { schoolId: string; klass: string; names: string[]; open: boolean; onMade: (title: string) => Promise<void> }) {
  const { setSection } = useCampus();
  const { hi, t } = useT();
  const { busy, run } = useBusy();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("term");
  const [max, setMax] = useState("100");
  const [off, setOff] = useState<string[]>([]);
  const on = names.filter((name) => !off.includes(name));
  return (
    <Fold title={t("Add an exam", "नई परीक्षा जोड़ें")} hint={t("All subjects in one tap", "सारे विषय एक साथ")} open={open}>
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2"><Field label={t("Exam name", "परीक्षा का नाम")} value={title} placeholder={t("Half yearly", "अर्धवार्षिक")} maxLength={80} onChange={(event) => setTitle(event.target.value)} /></div>
        <Pick label={t("Type", "प्रकार")} items={KIND.map(([id, en, hindi]) => [id, t(en, hindi)] as const)} value={kind} onChange={(next) => { setKind(next); setMax(KIND.find(([id]) => id === next)![3]); }} />
        <Field label={t("Full marks of each", "हर विषय के पूर्णांक")} inputMode="numeric" value={max} onChange={(event) => setMax(event.target.value)} />
      </div>
      <p className="mt-3 mb-1.5 font-medium">{t("Subjects", "विषय")}</p>
      <div className="flex flex-wrap gap-2">{names.map((name) => <button key={name} type="button" aria-pressed={on.includes(name)} onClick={() => setOff(on.includes(name) ? [...off, name] : off.filter((item) => item !== name))} className={`min-h-11 rounded-xl border px-3.5 font-semibold ${on.includes(name) ? "border-green bg-mint text-green" : "border-line text-muted line-through"}`}>{tr(name)}</button>)}<button type="button" onClick={() => setSection("subjects")} className="min-h-11 px-2 font-semibold text-blue">{t("Change subjects", "विषय बदलें")}</button></div>
      <Btn className="mt-3 w-full" disabled={busy || title.trim().length < 2 || !Number(max) || !on.length} onClick={() => void run(async () => { const made = await makeExam({ data: { schoolId, classLabel: klass, title, kind, max: Number(max), subjects: on } }); setTitle(""); toast.success(t("Exam added. Write the marks below.", "परीक्षा जुड़ी। नीचे अंक लिखें।")); await onMade(made.title); })}>{hi ? `${on.length} विषयों की परीक्षा जोड़ें` : `Add the exam with ${on.length} ${on.length === 1 ? "subject" : "subjects"}`}</Btn>
    </Fold>
  );
}
