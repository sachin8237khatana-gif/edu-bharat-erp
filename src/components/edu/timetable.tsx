import { useEffect, useState } from "react";
import { askMyLeave, autoTimetable, myWork, saveTimetable, timetable } from "@/lib/edubharat/erp-api";
import { classSort } from "@/lib/edubharat/power";
import type { Slot } from "@/lib/edubharat/types";
import { Badge, Btn, Card, Check, Empty, Field, Fold, PageTitle, Pick, rupees, SectionTitle, shortDay, Tabs, toneOf, Waiting } from "./bits";
import { useCampus } from "./provider";
import { useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

const EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HI = ["सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];
const dayTabs = (hi: boolean) => (hi ? HI : EN).map((name, index) => [String(index + 1), name] as const);

/** 1 is Monday and 7 is Sunday, for a date like 2026-12-26. */
export const weekdayOf = (today: string) => new Date(`${today}T00:00:00Z`).getUTCDay() || 7;
export const onDay = <T extends { weekday: number }>(rows: T[], weekday: number) => rows.filter((row) => weekday < 7 && (row.weekday === 0 || row.weekday === weekday));
const startDay = (today: string) => String(Math.min(6, weekdayOf(today)));

type Draft = { subject: string; staffId: string; from: string; to: string };
const empty: Draft = { subject: "", staffId: "", from: "", to: "" };

export function TimetableDesk() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const [klass, setKlass] = useState(labels[0] ?? "");
  const [day, setDay] = useState(startDay(ws.today));
  const [rows, setRows] = useState<Draft[]>([]);
  const [week, setWeek] = useState(false);
  const { busy, run } = useBusy();
  const { data, error, reload } = useLoad(schoolId, () => timetable({ data: { schoolId } }));
  useEffect(() => {
    if (!data) return;
    const mine = onDay(data.slots.filter((slot) => slot.classLabel === klass), Number(day));
    const size = Math.max(8, ...mine.map((slot) => slot.period));
    setRows(Array.from({ length: size }, (_, index) => {
      const slot = mine.find((row) => row.period === index + 1);
      return slot ? { subject: slot.subject, staffId: slot.staffId || (data.staff.find((person) => person.name === slot.teacher)?.id ?? ""), from: slot.from, to: slot.to } : { ...empty };
    }));
  }, [data, klass, day]);
  if (!labels.length) return <Empty>{t("Add students first. Their classes show here.", "पहले विद्यार्थी जोड़ें।")}</Empty>;
  const change = (index: number, next: Partial<Draft>) => setRows((old) => old.map((row, at) => (at === index ? { ...row, ...next } : row)));
  const taken = (index: number, staffId: string) => staffId && data ? onDay(data.slots, Number(day)).find((slot) => slot.period === index + 1 && slot.staffId === staffId && slot.classLabel !== klass)?.classLabel : undefined;
  return (
    <div>
      <PageTitle title={t("Timetable", "समय-सारणी")} eyebrow={t("Students and teachers see it as soon as you save", "सहेजते ही बच्चों और शिक्षकों को दिखती है")} />
      <AutoWeek schoolId={schoolId} onSaved={reload} />
      <Tabs items={labels.map((label) => [label, `${t("Class", "कक्षा")} ${label}`] as const)} value={klass} onChange={setKlass} />
      <Tabs items={dayTabs(hi)} value={day} onChange={setDay} />
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening the timetable")} /> : (
        <div>
          <div className="grid gap-2">
            {rows.map((row, index) => {
              const clash = taken(index, row.staffId);
              return (
                <Card key={index} className={row.subject ? "" : "opacity-90"}>
                  <div className="flex items-start gap-3">
                    <span className="mt-6 w-7 shrink-0 text-center text-xl font-bold text-blue tabular-nums">{index + 1}</span>
                    <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
                      <Field label={t("Subject", "विषय")} value={row.subject} onChange={(event) => change(index, { subject: event.target.value })} />
                      <Pick label={t("Teacher", "शिक्षक")} items={[["", t("Not set", "तय नहीं")], ...data.staff.map((person) => [person.id, person.name] as const)]} value={row.staffId} onChange={(staffId) => change(index, { staffId, subject: row.subject || (data.staff.find((person) => person.id === staffId)?.subjects.split(",")[0]?.trim() ?? "") })} />
                      {row.subject ? <><Field label={t("Starts", "शुरू")} type="time" value={row.from} onChange={(event) => change(index, { from: event.target.value })} /><Field label={t("Ends", "ख़त्म")} type="time" value={row.to} onChange={(event) => change(index, { to: event.target.value })} /></> : null}
                    </div>
                  </div>
                  {clash ? <p className="mt-2 text-sm font-semibold text-berry">{t(`This teacher is in class ${clash} in this period.`, `यह शिक्षक इस घंटी में कक्षा ${clash} में हैं।`)}</p> : null}
                </Card>
              );
            })}
          </div>
          {rows.length < 12 ? <Btn className="mt-2" kind="ghost" onClick={() => setRows([...rows, { ...empty }])}>{t("Add a period", "घंटी जोड़ें")}</Btn> : null}
          <Card className="sticky bottom-20 z-10 mt-3 border border-line md:bottom-4">
            <Check label={t("Same for Monday to Saturday", "सोमवार से शनिवार एक जैसा")} on={week} onChange={setWeek} />
            <Btn className="mt-1 w-full" disabled={busy} onClick={() => void run(async () => {
              const result = await saveTimetable({ data: { schoolId, classLabel: klass, weekday: Number(day), wholeWeek: week, rows: rows.map((row, index) => ({ period: index + 1, ...row })) } });
              toast.success(t(`Class ${klass}: ${result.periods} periods saved.`, `कक्षा ${klass}: ${result.periods} घंटियाँ सहेजीं।`));
              setWeek(false);
              await reload();
            })}>{t("Save timetable", "समय-सारणी सहेजें")}</Btn>
          </Card>
        </div>
      )}
    </div>
  );
}

/** Fills the week of every class by rules. Nothing changes until the office has seen the draft and says yes. */
function AutoWeek({ schoolId, onSaved }: { schoolId: string; onSaved: () => Promise<void> }) {
  const { setSection } = useCampus();
  const { hi, t } = useT();
  const { busy, run } = useBusy();
  const [plan, setPlan] = useState({ periods: "8", start: "08:00", minutes: "40", breakAfter: "4", breakMinutes: "20" });
  const [seed, setSeed] = useState(0);
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof autoTimetable>> | null>(null);
  const [klass, setKlass] = useState("");
  const ask = (at: number, save: boolean) => autoTimetable({ data: { schoolId, periods: Number(plan.periods), start: plan.start, minutes: Number(plan.minutes), breakAfter: Number(plan.breakAfter), breakMinutes: Number(plan.breakMinutes), seed: at, save } });
  const make = () => run(async () => { const next = 1 + Math.floor(Math.random() * 1_900_000_000); const made = await ask(next, false); setSeed(next); setDraft(made); setKlass((old) => old || ([...new Set(made.lessons.map((row) => row.classLabel))].sort(classSort)[0] ?? "")); });
  const set = (key: keyof typeof plan, value: string) => { setPlan({ ...plan, [key]: value }); setDraft(null); };
  const labels = [...new Set(draft?.lessons.map((row) => row.classLabel) ?? [])].sort(classSort);
  return (
    <Fold title={t("Make it by itself for every class", "सब कक्षाओं की अपने आप बनाएँ")} hint={t("No teacher in two classes at once", "एक शिक्षक एक समय में एक ही कक्षा में")}>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t("Periods in a day", "दिन में घंटियाँ")} inputMode="numeric" value={plan.periods} onChange={(event) => set("periods", event.target.value)} />
        <Field label={t("Minutes in a period", "एक घंटी के मिनट")} inputMode="numeric" value={plan.minutes} onChange={(event) => set("minutes", event.target.value)} />
        <div className="col-span-2"><Field label={t("School starts at", "स्कूल शुरू")} type="time" value={plan.start} onChange={(event) => set("start", event.target.value)} /></div>
        <Field label={t("Break after period", "किस घंटी के बाद छुट्टी")} inputMode="numeric" value={plan.breakAfter} onChange={(event) => set("breakAfter", event.target.value)} />
        <Field label={t("Minutes of break", "छुट्टी के मिनट")} inputMode="numeric" value={plan.breakMinutes} onChange={(event) => set("breakMinutes", event.target.value)} />
      </div>
      <Btn className="mt-3 w-full" kind={draft ? "line" : "primary"} disabled={busy} onClick={() => void make()}>{busy ? t("Please wait…", "थोड़ा रुकें…") : draft ? t("Make another one", "दूसरी बनाएँ") : t("Make a draft", "कच्ची बनाएँ")}</Btn>
      {draft ? (
        <div className="mt-3">
          <p role="status" className={`rounded-xl p-3 ${draft.noTeacher ? "bg-yellow-tint" : "bg-mint"}`}>{draft.noTeacher ? t(`${draft.all - draft.noTeacher} of ${draft.all} periods have a teacher.`, `${draft.all} में से ${draft.all - draft.noTeacher} घंटियों में शिक्षक हैं।`) : t(`All ${draft.all} periods have a teacher.`, `सभी ${draft.all} घंटियों में शिक्षक हैं।`)}{draft.missing.length ? <span className="mt-1 block">{t("Nobody on the staff list teaches:", "स्टाफ़ सूची में इन्हें पढ़ाने वाला कोई नहीं:")} {draft.missing.slice(0, 8).map((row) => `${tr(row.subject)} (${row.classLabel})`).join(", ")}{draft.missing.length > 8 ? "…" : ""} <button type="button" className="min-h-11 font-semibold text-blue" onClick={() => setSection("staff")}>{t("Open staff", "स्टाफ़ खोलें")}</button></span> : draft.noTeacher ? <span className="mt-1 block">{t("The teachers of some subjects have more work than one week holds. Add a teacher for them, or fill the yellow places by hand.", "कुछ विषयों के शिक्षकों के पास हफ़्ते से ज़्यादा काम है। उनके लिए शिक्षक जोड़ें, या पीली जगह हाथ से भरें।")}</span> : null}</p>
          <div className="mt-3"><Tabs items={labels.map((label) => [label, `${t("Class", "कक्षा")} ${label}`] as const)} value={klass} onChange={setKlass} /></div>
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-max min-w-full border-separate border-spacing-1 text-sm">
              <thead><tr><th />{(hi ? HI : EN).map((name) => <th key={name} className="px-1 text-left font-semibold">{name}</th>)}</tr></thead>
              <tbody>{draft.times.map((time, index) => (
                <tr key={index}><th className="pr-1 text-left align-top leading-tight font-semibold tabular-nums">{index + 1}<span className="block font-normal text-muted">{time.from}</span></th>{[1, 2, 3, 4, 5, 6].map((weekday) => { const row = draft.lessons.find((item) => item.classLabel === klass && item.weekday === weekday && item.period === index + 1); return <td key={weekday} className={`min-w-24 rounded-lg p-1.5 align-top leading-tight ${row?.staffId ? "bg-sunk" : "bg-yellow-tint"}`}><span className="block font-semibold">{row ? tr(row.subject) : ""}</span><span className="text-muted">{row?.teacher || t("No teacher", "शिक्षक नहीं")}</span></td>; })}</tr>
              ))}</tbody>
            </table>
          </div>
          <Btn className="mt-3 w-full" disabled={busy} onClick={() => { if (window.confirm(t("This replaces the timetable of every class. Go on?", "इससे सब कक्षाओं की पुरानी समय-सारणी बदल जाएगी। आगे बढ़ें?"))) void run(async () => { await ask(seed, true); setDraft(null); toast.success(t("Saved for every class. You can change any period below.", "सब कक्षाओं के लिए सहेजी। नीचे कोई भी घंटी बदल सकते हैं।")); await onSaved(); }); }}>{t("Use this timetable", "यही रखें")}</Btn>
        </div>
      ) : null}
    </Fold>
  );
}

/** One class's week for a student or a parent. */
export function WeekDesk() {
  const { ws, school, learner } = useCampus();
  const { hi, t } = useT();
  const [day, setDay] = useState(startDay(ws.today));
  const rows = onDay(ws.slots.filter((slot: Slot) => slot.schoolId === school?.id && slot.classLabel === learner?.classLabel), Number(day));
  return (
    <div>
      <PageTitle title={t("Timetable", "समय-सारणी")} eyebrow={learner ? `${t("Class", "कक्षा")} ${learner.classLabel}` : undefined} />
      <Tabs items={dayTabs(hi)} value={day} onChange={setDay} />
      <Periods rows={rows.map((slot) => ({ period: slot.periodNo, title: tr(slot.subject), note: tr(slot.teacherName), from: slot.startsAt, to: slot.endsAt }))} />
    </div>
  );
}

function Periods({ rows }: { rows: { period: number; title: string; note: string; from: string; to: string }[] }) {
  const { t } = useT();
  if (!rows.length) return <Empty>{t("No period on this day.", "इस दिन कोई घंटी नहीं है।")}</Empty>;
  return (
    <ol className="overflow-hidden rounded-card bg-surface shadow-lift">
      {rows.map((row, index) => (
        <li key={index} className="flex min-h-14 items-center gap-3 border-b border-line px-4 py-2 last:border-0">
          <span className="w-6 shrink-0 text-xl font-bold text-blue tabular-nums">{row.period}</span>
          <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.title}</span><span className="block text-sm text-muted">{row.note}</span></span>
          {row.from ? <span className="shrink-0 text-sm text-muted tabular-nums">{row.from}{row.to ? ` – ${row.to}` : ""}</span> : null}
        </li>
      ))}
    </ol>
  );
}

/** A teacher's own periods, leave and paid salary slips. */
export function MyWork() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const [day, setDay] = useState(startDay(ws.today));
  const [from, setFrom] = useState(ws.today);
  const [to, setTo] = useState(ws.today);
  const [reason, setReason] = useState("");
  const { busy, run } = useBusy();
  const { data, error, reload } = useLoad(schoolId, () => myWork({ data: { schoolId } }), "myWork");
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Opening your work")} />;
  if (!data.name) return <><PageTitle title={t("My work", "मेरा काम")} /><Empty>{t("This login is not on the staff list. Ask the office to add you.", "यह लॉगिन स्टाफ़ सूची में नहीं है। दफ़्तर से जुड़वाएँ।")}</Empty></>;
  const rows = onDay(data.slots, Number(day));
  return (
    <div>
      <PageTitle title={t("My work", "मेरा काम")} eyebrow={data.name} />
      {data.cover.length ? <p className="mb-3 rounded-card bg-yellow-tint p-4 font-semibold">{t("Cover today:", "आज दूसरे की घंटी:")} {data.cover.map((row) => `${t("period", "घंटी")} ${row.period}, ${t("class", "कक्षा")} ${row.classLabel}${row.subject ? ` (${row.subject})` : ""}`).join("; ")}</p> : null}
      <Tabs items={dayTabs(hi)} value={day} onChange={setDay} />
      <Periods rows={rows.map((row) => ({ period: row.period, title: `${t("Class", "कक्षा")} ${row.classLabel}`, note: row.subject, from: row.from, to: row.to }))} />
      <SectionTitle title={t("My leave", "मेरी छुट्टी")} />
      <Card>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("From", "से")} type="date" value={from} onChange={(event) => { setFrom(event.target.value); if (event.target.value > to) setTo(event.target.value); }} />
          <Field label={t("To", "तक")} type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
          <div className="col-span-2"><Field label={t("Reason", "कारण")} value={reason} onChange={(event) => setReason(event.target.value)} /></div>
        </div>
        <Btn className="mt-3 w-full" disabled={busy || reason.trim().length < 3} onClick={() => void run(async () => { await askMyLeave({ data: { schoolId, from, to, reason } }); setReason(""); toast.success(t("Sent to the office.", "दफ़्तर को भेजा।")); await reload(); })}>{t("Ask for leave", "छुट्टी माँगें")}</Btn>
        {data.leaves.map((row) => (
          <div key={row.id} className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
            <span className="min-w-0"><span className="block leading-tight font-semibold">{shortDay(row.from, hi)}{row.to !== row.from ? ` – ${shortDay(row.to, hi)}` : ""}</span><span className="block text-sm text-muted">{row.reason}</span></span>
            <Badge tone={toneOf(row.status)}>{row.status === "approved" ? t("Approved", "मंज़ूर") : row.status === "rejected" ? t("Not approved", "नामंज़ूर") : t("Waiting", "इंतज़ार")}</Badge>
          </div>
        ))}
      </Card>
      {data.slips.length ? <Fold title={t("My salary slips", "मेरी वेतन पर्चियाँ")}>
        {data.slips.map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
            <span><span className="block leading-tight font-semibold">{row.month}</span><span className="block text-sm text-muted">{t("Paid", "मिला")} {shortDay(row.paidOn, hi)}{row.method ? `, ${row.method}` : ""}{row.grossPaise > row.netPaise ? `. ${t("Cut", "कटौती")} ${rupees(row.grossPaise - row.netPaise)}${row.note ? `: ${row.note}` : ""}` : ""}</span></span>
            <strong className="tabular-nums">{rupees(row.netPaise)}</strong>
          </div>
        ))}
      </Fold> : null}
    </div>
  );
}
