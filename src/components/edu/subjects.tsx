import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { changeSubject, subjectList } from "@/lib/edubharat/classwork-api";
import { classSort } from "@/lib/edubharat/power";
import { Btn, Card, Empty, Field, PageTitle, Pick, subjectColor, Tabs, Waiting } from "./bits";
import { useCampus } from "./provider";
import { useBusy, useT } from "./use-load";
import { tr } from "./words";

/** One copy of the subject lists for the open school, shared by every form that asks for a subject. */
let kept: { schoolId: string; lists: Record<string, string[]> } | null = null;
const waiting = new Set<() => void>();
async function pull(schoolId: string) {
  const lists = await subjectList({ data: { schoolId } });
  kept = { schoolId, lists };
  waiting.forEach((tell) => tell());
}
export function useSubjects() {
  const { school } = useCampus();
  const schoolId = school?.id ?? "";
  const [, turn] = useState(0);
  useEffect(() => {
    const tell = () => turn((n) => n + 1);
    waiting.add(tell);
    if (schoolId && kept?.schoolId !== schoolId) void pull(schoolId).catch(() => undefined);
    return () => { waiting.delete(tell); };
  }, [schoolId]);
  return { lists: kept?.schoolId === schoolId ? kept.lists : null, reload: () => pull(schoolId) };
}

const klass = (hi: boolean, label: string) => (/^\d/.test(label) ? (hi ? `कक्षा ${label}` : `Class ${label}`) : label);

/** Asks for a subject of that class. A subject that is not there yet can be added on the spot. */
export function SubjectPick({ classLabel, value, onChange }: { classLabel: string; value: string; onChange: (next: string) => void }) {
  const { school } = useCampus();
  const { t } = useT();
  const { lists, reload } = useSubjects();
  const { busy, run } = useBusy();
  const [fresh, setFresh] = useState<string | null>(null);
  const names = lists?.[classLabel] ?? [];
  if (fresh !== null) {
    return (
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1"><Field label={t("New subject", "नया विषय")} value={fresh} maxLength={40} autoFocus onChange={(event) => setFresh(event.target.value)} /></div>
        <Btn disabled={busy || fresh.trim().length < 2} aria-label={t("Add", "जोड़ें")} onClick={(event) => { event.preventDefault(); void run(async () => { await changeSubject({ data: { schoolId: school!.id, classLabel, name: fresh, on: true } }); await reload(); onChange(fresh.trim()); setFresh(null); }); }}><Plus aria-hidden className="h-5 w-5" /></Btn>
        <Btn kind="line" aria-label={t("Close", "बंद करें")} onClick={(event) => { event.preventDefault(); setFresh(null); }}><X aria-hidden className="h-5 w-5" /></Btn>
      </div>
    );
  }
  return <Pick label={t("Subject", "विषय")} value={value} onChange={(next) => (next === "+" ? setFresh("") : onChange(next))} items={[["", t("Choose", "चुनें")], ...names.map((name) => [name, tr(name)] as const), ...(value && !names.includes(value) ? [[value, tr(value)] as const] : []), ["+", t("Add a subject", "विषय जोड़ें")]]} />;
}

/** The subjects of each class. A teacher changes the list for the classes the office gave. */
export function SubjectsDesk() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const { lists, reload } = useSubjects();
  const { busy, run } = useBusy();
  const labels = Object.keys(lists ?? {}).sort(classSort);
  const [label, setLabel] = useState("");
  const [name, setName] = useState("");
  const now = labels.includes(label) ? label : labels[0] ?? "";
  const change = (value: string, on: boolean) => run(async () => { await changeSubject({ data: { schoolId: school!.id, classLabel: now, name: value, on } }); await reload(); });
  if (!lists) return <Waiting label={t("Opening subjects", "विषय खुल रहे हैं")} />;
  return (
    <div>
      <PageTitle title={t("Subjects", "विषय")} eyebrow={t("Used for marks, homework, live classes and syllabus", "अंक, गृहकार्य, लाइव कक्षा और पाठ्यक्रम में यही आते हैं")} />
      {!labels.length ? <Empty>{t("Add students first. Each class then has its own subjects.", "पहले विद्यार्थी जोड़ें। फिर हर कक्षा के अपने विषय होंगे।")}</Empty> : (
        <>
          <Tabs items={labels.map((item) => [item, klass(hi, item)] as const)} value={now} onChange={setLabel} />
          <div className="grid gap-2 sm:grid-cols-2">
            {(lists[now] ?? []).map((item) => (
              <div key={item} className="flex min-h-16 items-center gap-3 overflow-hidden rounded-card bg-surface pr-1 shadow-lift">
                <span aria-hidden className="h-16 w-2.5 shrink-0" style={{ background: subjectColor(item) }} />
                <span className="min-w-0 flex-1 text-lg font-semibold">{tr(item)}</span>
                <button type="button" disabled={busy} aria-label={t(`Remove ${item}`, `${tr(item)} हटाएँ`)} className="grid h-12 w-12 place-items-center rounded-full text-berry" onClick={() => { if (window.confirm(t(`Take ${item} off ${klass(false, now)}? Old marks and homework stay.`, `${klass(true, now)} से ${tr(item)} हटाएँ? पुराने अंक और गृहकार्य रहेंगे।`))) void change(item, false); }}><X aria-hidden className="h-5 w-5" /></button>
              </div>
            ))}
          </div>
          <Card className="mt-3">
            <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (name.trim()) void change(name, true).then((done) => { if (done) setName(""); }); }}>
              <div className="min-w-0 flex-1"><Field label={t("Add a subject", "विषय जोड़ें")} value={name} maxLength={40} placeholder={t("Music", "संगीत")} onChange={(event) => setName(event.target.value)} /></div>
              <Btn type="submit" disabled={busy || name.trim().length < 2}>{t("Add", "जोड़ें")}</Btn>
            </form>
          </Card>
          {ws.profile.activeRole === "teacher" ? <p className="mt-3 text-muted">{t("Only your classes are shown. The office gives classes under Staff.", "सिर्फ़ आपकी कक्षाएँ दिख रही हैं। कक्षाएँ दफ़्तर “स्टाफ़” में देता है।")}</p> : null}
        </>
      )}
    </div>
  );
}
