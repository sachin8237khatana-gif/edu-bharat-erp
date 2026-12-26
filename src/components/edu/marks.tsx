import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { removeTest, saveMarks } from "@/lib/edubharat/erp-api";
import { classSort, gradeOf, percent } from "@/lib/edubharat/power";
import { Btn, Card, Check, Empty, Field, Fold, PageTitle, Pick, Stat, Tabs } from "./bits";
import { useCampus } from "./provider";
import { useBusy, useT } from "./use-load";
import { toast } from "./words";

const SUBJECTS = ["Hindi", "English", "Mathematics", "Science", "Social Science", "Sanskrit", "Computer", "Physics", "Chemistry", "Biology", "EVS", "Drawing"];

/** One subject's marks for the whole class on one screen, saved together. */
export function MarksDesk() {
  const { ws, school, save, busy: saving } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const schoolId = school?.id ?? "";
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const [klass, setKlass] = useState(labels[0] ?? "");
  const [examId, setExamId] = useState("");
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [tell, setTell] = useState(false);
  const [form, setForm] = useState({ title: "", subject: "", kind: "chapter", max: "20" });
  const { busy, run } = useBusy();
  if (!labels.length) return <><PageTitle title={t("Marks", "अंक")} /><Empty>{t("No student is in your classes yet.", "आपकी कक्षाओं में अभी कोई विद्यार्थी नहीं है।")}</Empty></>;
  const exams = ws.assessments.filter((row) => row.schoolId === schoolId && row.classLabel === klass);
  const exam = exams.find((row) => row.id === examId) ?? exams.at(-1);
  const kids = ws.learners.filter((row) => row.schoolId === schoolId && row.classLabel === klass);
  const old = (learnerId: string) => ws.scores.find((row) => row.assessmentId === exam?.id && row.learnerId === learnerId)?.marks;
  const typed = (learnerId: string) => marks[`${exam?.id}:${learnerId}`] ?? (old(learnerId)?.toString() ?? "");
  const wrong = (value: string) => value.trim() !== "" && (!/^\d+$/.test(value.trim()) || Number(value) > (exam?.maxMarks ?? 0));
  const changed = exam ? kids.filter((kid) => { const value = typed(kid.id).trim(); return value !== "" && value !== String(old(kid.id) ?? ""); }) : [];
  const done = exam ? kids.map((kid) => old(kid.id)).filter((value): value is number => value != null) : [];
  const average = exam && done.length ? done.reduce((sum, value) => sum + value, 0) / done.length : 0;
  return (
    <div>
      <PageTitle title={t("Marks", "अंक")} />
      <Tabs items={labels.map((label) => [label, `${t("Class", "कक्षा")} ${label}`] as const)} value={klass} onChange={(next) => { setKlass(next); setExamId(""); }} />
      <Fold title={t("Add a test", "नई परीक्षा जोड़ें")} open={!exams.length}>
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2"><Field label={t("Test name", "परीक्षा का नाम")} value={form.title} placeholder={t("Half yearly", "अर्धवार्षिक")} onChange={(event) => setForm({ ...form, title: event.target.value })} /></div>
          <div className="col-span-2"><Field label={t("Subject", "विषय")} list="eb-subjects" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /><datalist id="eb-subjects">{SUBJECTS.map((name) => <option key={name} value={name} />)}</datalist></div>
          <Pick label={t("Type", "प्रकार")} items={[["chapter", t("Chapter test", "अध्याय परीक्षा")], ["unit", t("Unit test", "इकाई परीक्षा")], ["term", t("Term exam", "सत्र परीक्षा")], ["final", t("Final exam", "वार्षिक परीक्षा")]]} value={form.kind} onChange={(kind) => setForm({ ...form, kind })} />
          <Field label={t("Out of", "कुल अंक")} inputMode="numeric" value={form.max} onChange={(event) => setForm({ ...form, max: event.target.value })} />
        </div>
        <Btn className="mt-3" disabled={saving || !form.title.trim() || !form.subject.trim() || !Number(form.max)} onClick={() => void save({ type: "assessment.create", schoolId, title: form.title.trim(), subject: form.subject.trim(), classLabel: klass, kind: form.kind, maxMarks: Number(form.max) }).then((result) => { if (result) { setForm({ ...form, subject: "" }); setExamId(""); toast.success(t("Test added. Write the marks below.", "परीक्षा जुड़ी। नीचे अंक लिखें।")); } })}>{t("Add test", "परीक्षा जोड़ें")}</Btn>
      </Fold>
      {exam ? (
        <>
          <div className="mt-3"><Pick label={t("Test", "परीक्षा")} items={exams.map((row) => [row.id, `${row.subject}, ${row.title} (${row.maxMarks})`] as const)} value={exam.id} onChange={setExamId} /></div>
          <div className="my-3 grid grid-cols-3 gap-2">
            <Stat label={t("Marks saved", "अंक भरे")} value={`${done.length}/${kids.length}`} />
            <Stat label={t("Class average", "कक्षा औसत")} value={done.length ? `${percent(average, exam.maxMarks)}%` : "–"} tone="blue" />
            <Stat label={t("Highest", "सबसे ज़्यादा")} value={done.length ? Math.max(...done) : "–"} tone="green" />
          </div>
          <div className="overflow-hidden rounded-card bg-surface shadow-lift">
            {kids.map((kid) => {
              const value = typed(kid.id);
              return (
                <label key={kid.id} className="flex min-h-14 items-center gap-3 border-b border-line px-4 py-1.5 last:border-0">
                  <span className="w-7 shrink-0 text-sm text-muted tabular-nums">{kid.rollNo}</span>
                  <span className="min-w-0 flex-1 leading-tight font-medium">{kid.name}</span>
                  <span className="w-8 text-right text-sm font-semibold text-muted">{value.trim() && !wrong(value) ? gradeOf(percent(Number(value), exam.maxMarks)) : ""}</span>
                  <input inputMode="numeric" aria-label={`${kid.name}, ${t("marks", "अंक")}`} aria-invalid={wrong(value)} className={`min-h-11 w-16 rounded-xl border bg-sunk px-2 text-center font-semibold tabular-nums ${wrong(value) ? "border-berry text-berry" : "border-line"}`} value={value} onChange={(event) => setMarks((prev) => ({ ...prev, [`${exam.id}:${kid.id}`]: event.target.value }))} />
                </label>
              );
            })}
          </div>
          <Card className="sticky bottom-20 z-10 mt-3 border border-line md:bottom-4">
            <Check label={t("Tell the parents that marks are ready", "अभिभावकों को बताएँ कि अंक आ गए")} on={tell} onChange={setTell} />
            <Btn className="mt-1 w-full" disabled={busy || !changed.length || kids.some((kid) => wrong(typed(kid.id)))} onClick={() => void run(async () => {
              const result = await saveMarks({ data: { schoolId, examId: exam.id, tell, rows: changed.map((kid) => ({ learnerId: kid.id, marks: Number(typed(kid.id)) })) } });
              await qc.invalidateQueries({ queryKey: ["ws"] });
              setMarks({}); setTell(false);
              toast.success(hi ? `${result.saved} बच्चों के अंक सहेजे।` : `Marks saved for ${result.saved} ${result.saved === 1 ? "student" : "students"}.`);
            })}>{changed.length ? (hi ? `${changed.length} बच्चों के अंक सहेजें` : `Save marks for ${changed.length}`) : t("Save marks", "अंक सहेजें")}</Btn>
          </Card>
          <Btn className="mt-2 text-berry!" kind="ghost" disabled={busy} onClick={() => { if (window.confirm(t(`Remove ${exam.subject}, ${exam.title} and all its marks?`, `${exam.subject}, ${exam.title} और इसके सभी अंक हटाएँ?`))) void run(async () => { await removeTest({ data: { schoolId, examId: exam.id } }); setExamId(""); await qc.invalidateQueries({ queryKey: ["ws"] }); }); }}>{t("Remove this test", "यह परीक्षा हटाएँ")}</Btn>
        </>
      ) : null}
    </div>
  );
}
