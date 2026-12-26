import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Phone, UserX, Video } from "lucide-react";
import { childFile, family, insight, insightAdvice, makeReport, reportAdvice, reportList } from "@/lib/edubharat/insight-api";
import { factLines, step, whyText, type Facts, type NeedsHelp, type Span } from "@/lib/edubharat/insight";
import { toCsv } from "@/lib/edubharat/office";
import { classSort, percent } from "@/lib/edubharat/power";
import { Badge, Btn, Card, Empty, Fold, Monogram, PageTitle, rupees, SectionTitle, shortDay, Stat, Tabs, Waiting } from "./bits";
import { useCampus } from "./provider";
import { Sheet } from "./sheet";
import { saveFile, useBusy, useLoad, useT } from "./use-load";
import { tr, trLine } from "./words";

const RED = "bg-[#c0273a]";
const monthName = (month: string, hi: boolean, short = false) => new Date(`${month}-01T00:00:00`).toLocaleDateString(hi ? "hi-IN" : "en-IN", short ? { month: "short", year: "2-digit" } : { month: "long", year: "numeric" });
const dayName = (value: string, hi: boolean) => new Date(`${value}T00:00:00`).toLocaleDateString(hi ? "hi-IN" : "en-IN", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
const periodName = (span: Span, at: string, hi: boolean) => (span === "day" ? dayName(at, hi) : span === "month" ? monthName(at, hi) : hi ? "अब तक का पूरा डेटा" : "Everything so far");

/** One row of columns. Touch, point at or use the arrow keys on any column and its number is written above. */
export function Columns({ rows, ink, label, base = 0 }: { rows: { key: string; name: string; short: string; value: number; text: string }[]; ink: string; label: string; base?: number }) {
  const [at, setAt] = useState(rows.length - 1);
  const here = Math.min(at, rows.length - 1);
  const top = Math.max(base + 1, ...rows.map((row) => row.value));
  const pick = (box: HTMLElement, x: number) => { const area = box.getBoundingClientRect(); setAt(Math.max(0, Math.min(rows.length - 1, Math.floor(((x - area.left) / area.width) * rows.length)))); };
  if (!rows.length) return null;
  return (
    <div>
      <p className="flex items-baseline gap-2" aria-live="polite"><strong className="text-2xl leading-none tabular-nums">{rows[here]!.text}</strong><span className="text-sm text-muted">{rows[here]!.name}</span></p>
      <div
        role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={rows.length - 1} aria-valuenow={here} aria-valuetext={`${rows[here]!.name}: ${rows[here]!.text}`}
        className="mt-3 flex h-32 touch-pan-y items-end gap-[2px] rounded-t-md border-b border-line"
        onPointerDown={(event) => pick(event.currentTarget, event.clientX)} onPointerMove={(event) => pick(event.currentTarget, event.clientX)}
        onKeyDown={(event) => { const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0; if (by) { event.preventDefault(); setAt(Math.max(0, Math.min(rows.length - 1, here + by))); } }}
      >
        {rows.map((row, index) => (
          <span key={row.key} className="flex h-full min-w-0 flex-1 items-end justify-center">
            <span className={`block w-full max-w-9 rounded-t-[4px] ${ink} ${index === here ? "" : "opacity-45"}`} style={{ height: `${Math.max(2, ((row.value - base) / (top - base)) * 100)}%` }} />
          </span>
        ))}
      </div>
      <p aria-hidden className="mt-1 flex justify-between text-sm text-muted tabular-nums"><span>{rows[0]!.short}</span>{rows.length > 2 ? <span>{rows[Math.floor((rows.length - 1) / 2)]!.short}</span> : null}{rows.length > 1 ? <span>{rows.at(-1)!.short}</span> : null}</p>
    </div>
  );
}

function Bars({ rows, ink }: { rows: { name: string; share: number; text: string; note?: string }[]; ink: string }) {
  return (
    <div className="grid gap-2.5">
      {rows.map((row) => (
        <div key={row.name}>
          <p className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 truncate font-medium">{row.name}{row.note ? <span className="font-normal text-muted"> {row.note}</span> : null}</span><span className="shrink-0 font-semibold tabular-nums">{row.text}</span></p>
          <span aria-hidden className="mt-1 block h-2.5 overflow-hidden rounded-[4px] bg-sunk"><span className={`block h-full rounded-[4px] ${ink}`} style={{ width: `${Math.max(row.share > 0 ? 1.5 : 0, Math.min(100, row.share))}%` }} /></span>
        </div>
      ))}
    </div>
  );
}

/** The principal's own page: one day, one month or everything, in pictures, with the reports the app writes by itself. */
export function InsightDesk() {
  const { t } = useT();
  const [tab, setTab] = useState<Span | "reports">("month");
  const [who, setWho] = useState("");
  return (
    <div>
      <div className="no-print"><PageTitle title={t("School in numbers", "स्कूल का पूरा हाल")} /></div>
      <div className="no-print"><Tabs items={[["day", t("1 day", "1 दिन")], ["month", t("1 month", "1 महीना")], ["all", t("Everything", "पूरा डेटा")], ["reports", t("Reports", "रिपोर्ट")]]} value={tab} onChange={setTab} /></div>
      {tab === "reports" ? <Reports onChild={setWho} /> : <Numbers key={tab} span={tab} onChild={setWho} />}
      <ChildSheet id={who} onClose={() => setWho("")} />
    </div>
  );
}

function Numbers({ span, onChild }: { span: Span; onChild: (id: string) => void }) {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const [at, setAt] = useState("");
  const [klass, setKlass] = useState("");
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const { data, error, reload } = useLoad(`insight-${schoolId}-${span}-${at}-${klass}`, () => insight({ data: { schoolId, span, at, classLabel: klass } }), "insight");
  const now = data?.at ?? at;
  const last = data ? (span === "month" ? data.today.slice(0, 7) : data.today) : "";
  const arrow = "grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-surface disabled:opacity-40";
  return (
    <div>
      {span !== "all" ? (
        <div className="no-print mb-3 flex items-center gap-2">
          <button type="button" className={arrow} disabled={!now} aria-label={t("Earlier", "पीछे")} onClick={() => setAt(step(span, now, -1))}><ChevronLeft className="h-5 w-5" /></button>
          <input type={span === "day" ? "date" : "month"} aria-label={span === "day" ? t("Day", "दिन") : t("Month", "महीना")} value={now} max={last || undefined} onChange={(event) => { if (event.target.value) setAt(event.target.value); }} className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-center font-semibold" />
          <button type="button" className={arrow} disabled={!now || !last || now >= last} aria-label={t("Later", "आगे")} onClick={() => setAt(step(span, now, 1))}><ChevronRight className="h-5 w-5" /></button>
        </div>
      ) : null}
      <div className="no-print"><Tabs items={[["", t("Whole school", "पूरा स्कूल")] as const, ...labels.map((label) => [label, hi ? `कक्षा ${label}` : `Class ${label}`] as const)]} value={klass} onChange={setKlass} /></div>
      {error ? <Empty action={<Btn kind="line" onClick={() => void reload()}>{t("Try again", "फिर कोशिश करें")}</Btn>}>{error}</Empty> : !data ? <Waiting label={t("Counting", "गिन रहे हैं")} /> : (
        <>
          <p className="mb-2 hidden text-xl font-bold print:block">{school?.name}, {periodName(span, data.at, hi)}{klass ? `, ${t("class", "कक्षा")} ${klass}` : ""}</p>
          <Picture key={`${data.at}-${klass}`} facts={data.facts} help={data.help} onChild={onChild} />
          <Advice key={`a-${span}-${data.at}-${klass}-${hi}`} ask={() => insightAdvice({ data: { schoolId, span, at: data.at, classLabel: klass, lang: hi ? "hi" : "en" } })} />
          <div className="no-print mt-3 grid grid-cols-2 gap-2">
            <Btn kind="line" onClick={() => saveFile(`${school?.name ?? "school"}-${data.at}.csv`, `\ufeff${sheetOf(data.facts, hi)}`, "text/csv")}>{t("Excel file", "एक्सेल फ़ाइल")}</Btn>
            <Btn kind="line" onClick={() => window.print()}>{t("Print", "प्रिंट")}</Btn>
          </div>
        </>
      )}
    </div>
  );
}

function sheetOf(facts: Facts, hi: boolean) {
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  return toCsv([t("Report", "रिपोर्ट"), facts.from, facts.to], [
    [t("Students", "विद्यार्थी"), facts.students], [t("Fees received", "फीस आई"), facts.fees.got / 100], [t("Fees due", "फीस बाक़ी"), facts.fees.due / 100], [],
    [t("Class", "कक्षा"), t("Students", "विद्यार्थी"), t("Marks", "हाज़िरी लगी"), t("Present", "उपस्थित"), t("Absent", "अनुपस्थित"), t("Fee due", "फीस बाक़ी")], ...facts.classes.map((row) => [row.label, row.students, row.marked, row.here, row.absent, row.due / 100]), [],
    [t("Most absent", "सबसे ज़्यादा अनुपस्थित"), t("Class", "कक्षा"), t("Marked days", "कुल दिन"), t("Absent", "अनुपस्थित"), t("Late", "देर से")], ...facts.top.map((row) => [row.name, `${row.classLabel} ${row.section}`, row.marked, row.absent, row.late]), [],
    [t("Date", "तारीख़"), t("Marked", "हाज़िरी लगी"), t("Present", "उपस्थित")], ...facts.trend.map((row) => [row.key, row.marked, row.here]), [],
    [t("Subject", "विषय"), t("Average %", "औसत %")], ...facts.subjects.map((row) => [tr(row.name), row.percent]),
  ].map((row) => row.map(String)));
}

/** The numbers as pictures. The same page serves the live view and a saved report. */
function Picture({ facts, help, onChild }: { facts: Facts; help: NeedsHelp[]; onChild: (id: string) => void }) {
  const { hi, t } = useT();
  const [all, setAll] = useState(false);
  const [more, setMore] = useState(false);
  const rate = percent(facts.here, facts.marked);
  const lead = facts.top[0];
  const keyName = (key: string) => (key.length === 7 ? monthName(key, hi) : dayName(key, hi));
  const keyShort = (key: string) => (key.length === 7 ? monthName(key, hi, true) : shortDay(key, hi));
  const most = Math.max(1, ...facts.classes.map((row) => row.due));
  const boxes = [
    [facts.joined, t("New students", "नए विद्यार्थी")], [facts.forms, t("Admission forms", "प्रवेश फ़ॉर्म")], [facts.left, t("Left with TC", "टीसी लेकर गए")], [facts.leaves, t("Leave notes", "छुट्टी के नोट")],
    [facts.homework, t("Homework given", "गृहकार्य दिए")], [facts.handed, t("Homework handed in", "गृहकार्य जमा")], [facts.incidents, t("Incidents", "घटनाएँ")], [facts.staffAway, t("Staff absences", "स्टाफ़ अनुपस्थिति")],
  ].filter(([n]) => Number(n) > 0) as [number, string][];
  return (
    <>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label={t("Attendance", "हाज़िरी")} value={facts.marked ? `${rate}%` : "–"} tone="green" />
        <Stat label={facts.span === "day" ? t("Children absent", "बच्चे अनुपस्थित") : t("Absent marks", "अनुपस्थिति")} value={facts.absent} tone={facts.absent ? "red" : "plain"} />
        <Stat label={t("Fees received", "फीस आई")} value={rupees(facts.fees.got)} tone="blue" />
        <Stat label={t("Fees still due", "फीस अभी बाक़ी")} value={rupees(facts.fees.due)} tone={facts.fees.due ? "yellow" : "plain"} />
      </div>

      {lead && facts.span !== "day" ? (
        <section className="mt-3 overflow-hidden rounded-card bg-navy text-white">
          <div className="flex items-center gap-3 p-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#c0273a]"><UserX aria-hidden className="h-6 w-6" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-white/85">{t("Most absent", "सबसे ज़्यादा अनुपस्थित")}</p>
              <p className="text-xl leading-tight font-bold">{lead.name}</p>
              <p className="text-sm text-white/85">{t("Class", "कक्षा")} {lead.classLabel} {lead.section}{lead.streak >= 2 ? t(`, ${lead.streak} days in a row`, `, लगातार ${lead.streak} दिन`) : ""}</p>
            </div>
            <p className="shrink-0 text-right leading-none"><strong className="block text-3xl tabular-nums">{lead.absent}</strong><span className="text-sm text-white/85">{t(`of ${lead.marked} days`, `${lead.marked} दिन में`)}</span></p>
          </div>
          <button type="button" className="no-print min-h-12 w-full bg-yellow font-semibold text-[#17224d]" onClick={() => onChild(lead.id)}>{t("Open full profile", "पूरी प्रोफ़ाइल खोलें")}</button>
        </section>
      ) : null}

      {facts.top.length ? (
        <Card className="mt-3">
          <h2 className="mb-1 text-lg">{facts.span === "day" ? t("Who was absent", "कौन नहीं आया") : t("Absent after that", "इनके बाद")}</h2>
          {(facts.span === "day" ? facts.top : facts.top.slice(1)).slice(0, all ? 40 : 5).map((row) => (
            <button key={row.id} type="button" onClick={() => onChild(row.id)} className="flex min-h-14 w-full items-center gap-3 border-b border-line text-left last:border-0">
              <Monogram name={row.name} />
              <span className="min-w-0 flex-1 leading-tight"><span className="block font-semibold">{row.name}</span><span className="text-sm text-muted">{t("Class", "कक्षा")} {row.classLabel} {row.section}{row.streak >= 2 ? t(`, ${row.streak} days in a row`, `, लगातार ${row.streak} दिन`) : ""}</span></span>
              {facts.span === "day" ? null : <span className="shrink-0 font-bold tabular-nums">{row.absent}<span className="text-sm font-normal text-muted">/{row.marked}</span></span>}
            </button>
          ))}
          {facts.top.length === 1 && facts.span !== "day" ? <p className="text-sm text-muted">{t("Nobody else was absent.", "और कोई अनुपस्थित नहीं रहा।")}</p> : null}
          {facts.top.length > 6 && !all ? <Btn kind="ghost" className="no-print mt-1 w-full" onClick={() => setAll(true)}>{t("See more", "और देखें")}</Btn> : null}
        </Card>
      ) : null}

      {facts.trend.length > 1 ? (
        <Card className="mt-3">
          <h2 className="mb-2 text-lg">{facts.span === "all" ? t("Attendance by month", "महीने से हाज़िरी") : t("Attendance by day", "दिन से हाज़िरी")}</h2>
          <Columns label={t("Attendance", "हाज़िरी")} ink="bg-green" rows={facts.trend.map((row) => { const value = percent(row.here, row.marked); return { key: row.key, name: keyName(row.key), short: keyShort(row.key), value, text: `${value}%` }; })} />
        </Card>
      ) : null}

      {facts.marked ? (
        <Card className="mt-3">
          <h2 className="mb-2 text-lg">{t("Attendance by class", "कक्षा से हाज़िरी")}</h2>
          <Bars ink="bg-green" rows={facts.classes.filter((row) => row.students || row.marked).map((row) => ({ name: `${t("Class", "कक्षा")} ${row.label}`, share: percent(row.here, row.marked), text: row.marked ? `${percent(row.here, row.marked)}%` : t("Not taken", "नहीं लगी"), note: hi ? `${row.students} बच्चे` : `${row.students} ${row.students === 1 ? "child" : "children"}` }))} />
        </Card>
      ) : null}

      {facts.fees.trend.length > 1 ? (
        <Card className="mt-3">
          <h2 className="mb-2 text-lg">{facts.span === "all" ? t("Fees received by month", "महीने से फीस") : t("Fees received by day", "दिन से फीस")}</h2>
          <Columns label={t("Fees received", "फीस आई")} ink="bg-blue" rows={facts.fees.trend.map((row) => ({ key: row.key, name: keyName(row.key), short: keyShort(row.key), value: row.got, text: rupees(row.got) }))} />
        </Card>
      ) : null}
      {facts.fees.due ? (
        <Card className="mt-3">
          <h2 className="text-lg">{t("Fees due by class", "कक्षा से बाक़ी फीस")}</h2>
          <p className="mb-2 text-sm text-muted">{hi ? `${facts.fees.lateFamilies} बच्चों की आख़िरी तारीख़ निकल गई` : `${facts.fees.lateFamilies} children are past the last date`}</p>
          <Bars ink="bg-blue" rows={facts.classes.filter((row) => row.due).map((row) => ({ name: `${t("Class", "कक्षा")} ${row.label}`, share: (row.due / most) * 100, text: rupees(row.due) }))} />
        </Card>
      ) : null}

      {facts.subjects.length ? (
        <Card className="mt-3">
          <h2 className="mb-2 text-lg">{t("Average marks by subject", "विषय से औसत अंक")}</h2>
          <Bars ink="bg-blue" rows={facts.subjects.map((row) => ({ name: tr(row.name), share: row.percent, text: `${row.percent}%` }))} />
        </Card>
      ) : null}

      {facts.girls + facts.boys > 0 ? (
        <Card className="mt-3">
          <h2 className="mb-2 text-lg">{hi ? `${facts.students} विद्यार्थी` : `${facts.students} students`}</h2>
          <Bars ink="bg-blue" rows={[[t("Girls", "लड़कियाँ"), facts.girls] as const, [t("Boys", "लड़के"), facts.boys] as const, [t("Not written", "नहीं लिखा"), Math.max(0, facts.students - facts.girls - facts.boys)] as const].filter(([, n]) => n > 0).map(([name, n]) => ({ name, share: percent(n, facts.students), text: String(n) }))} />
        </Card>
      ) : null}

      {boxes.length ? (
        <Card className="mt-3">
          <h2 className="mb-1 text-lg">{t("Also in this time", "इस दौरान और क्या हुआ")}</h2>
          {boxes.map(([n, label]) => <p key={label} className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-0"><span>{label}</span><strong className="tabular-nums">{n}</strong></p>)}
          {facts.spent ? <p className="flex items-center justify-between gap-3 border-t border-line py-2.5"><span>{t("Money spent", "ख़र्च हुआ")}</span><strong className="tabular-nums">{rupees(facts.spent)}</strong></p> : null}
        </Card>
      ) : null}

      {help.length ? (
        <>
          <SectionTitle title={t("Speak to these families", "इनके घर बात करें")} />
          <Card>
            {help.slice(0, more ? 30 : 8).map((row) => (
              <button key={row.id} type="button" onClick={() => onChild(row.id)} className="flex w-full items-center gap-3 border-b border-line py-3 text-left first:pt-0 last:border-0 last:pb-0">
                <Monogram name={row.name} />
                <span className="min-w-0 flex-1 leading-tight"><span className="block font-semibold">{row.name} <span className="font-normal text-muted">{row.classLabel} {row.section}</span></span><span className="mt-0.5 block text-sm text-muted">{row.whys.map((why) => whyText(why, hi)).join(", ")}</span></span>
                <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
              </button>
            ))}
            {help.length > 8 && !more ? <Btn kind="ghost" className="no-print mt-1 w-full" onClick={() => setMore(true)}>{t("See more", "और देखें")}</Btn> : null}
          </Card>
          <p className="mt-2 text-sm text-muted">{t("From the last 60 days of attendance, exams and fees, by fixed rules.", "पिछले 60 दिन की हाज़िरी, परीक्षा और फीस से, तय नियमों पर।")}</p>
        </>
      ) : null}

      {facts.trend.length > 1 ? (
        <Fold title={t("The same numbers as a table", "यही गिनती तालिका में")}>
          <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums"><thead><tr className="text-left"><th className="py-1.5">{t("Date", "तारीख़")}</th><th>{t("Marked", "लगी")}</th><th>{t("Present", "उपस्थित")}</th><th>%</th></tr></thead>
            <tbody>{facts.trend.map((row) => <tr key={row.key} className="border-t border-line"><td className="py-1.5">{keyShort(row.key)}</td><td>{row.marked}</td><td>{row.here}</td><td>{percent(row.here, row.marked)}</td></tr>)}</tbody></table></div>
        </Fold>
      ) : null}
    </>
  );
}

/** AI reads numbers and codes only. When it does not answer, the page above still says everything. */
function Advice({ ask, first }: { ask: () => Promise<{ advice: string; why: string }>; first?: string }) {
  const { t } = useT();
  const { busy, run } = useBusy();
  const [got, setGot] = useState<{ advice: string; why: string } | null>(first ? { advice: first, why: "" } : null);
  return (
    <Card className="mt-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg">{t("AI's reading", "एआई की राय")}</h2>
        {got?.advice ? null : <Btn className="no-print" disabled={busy} onClick={() => void run(async () => setGot(await ask()))}>{busy ? t("Reading…", "पढ़ रहा है…") : t("Ask AI", "एआई से पूछें")}</Btn>}
      </div>
      {got?.advice ? <p role="status" className="mt-2 rounded-xl bg-blue-tint p-3 whitespace-pre-line">{got.advice}</p> : got ? <p role="status" className="mt-2 text-sm text-muted">{t("AI did not answer:", "एआई का जवाब नहीं आया:")} {trLine(got.why)}</p> : <p className="mt-1 text-sm text-muted">{t("It gets numbers only, never a child's name.", "उसे सिर्फ़ गिनती जाती है, किसी बच्चे का नाम नहीं।")}</p>}
    </Card>
  );
}

function Reports({ onChild }: { onChild: (id: string) => void }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(`reports-${schoolId}`, () => reportList({ data: { schoolId } }), "reportList");
  const { busy, run } = useBusy();
  const [open, setOpen] = useState("");
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening the reports", "रिपोर्ट खुल रही हैं")} />;
  const row = data.rows.find((item) => item.id === open);
  if (row) {
    const lines = factLines(row.facts, hi);
    const share = `https://wa.me/?text=${encodeURIComponent(`${school?.name}\n${periodName(row.kind, row.period, hi)}\n\n${lines.join("\n")}`)}`;
    return (
      <div>
        <button type="button" className="no-print min-h-11 font-semibold text-blue" onClick={() => setOpen("")}>{t("Back", "वापस")}</button>
        <h2 className="mb-2 text-xl">{periodName(row.kind, row.period, hi)}</h2>
        <Card className="mb-3"><p className="space-y-1">{lines.map((line) => <span key={line} className="block">{line}</span>)}</p></Card>
        <ReportAdvice schoolId={schoolId} id={row.id} kept={row.advice[hi ? "hi" : "en"] ?? ""} />
        <Picture facts={row.facts} help={row.help} onChild={onChild} />
        <div className="no-print mt-3 grid grid-cols-2 gap-2">
          <Btn kind="line" onClick={() => window.print()}>{t("Print", "प्रिंट")}</Btn>
          <Btn kind="line" disabled={busy} onClick={() => void run(async () => { await makeReport({ data: { schoolId, kind: row.kind, period: row.period } }); await reload(); })}>{t("Count again", "फिर से गिनें")}</Btn>
          <a className="col-span-2 grid min-h-12 place-items-center rounded-xl bg-green font-semibold text-green-ink" href={share} target="_blank" rel="noreferrer">{t("Share on WhatsApp", "व्हाट्सऐप पर भेजें")}</a>
        </div>
      </div>
    );
  }
  const list = (kind: "day" | "month") => data.rows.filter((item) => item.kind === kind);
  const card = (item: (typeof data.rows)[number]) => (
    <button key={item.id} type="button" onClick={() => { setOpen(item.id); window.scrollTo(0, 0); }} className="flex min-h-16 w-full items-center gap-3 border-b border-line text-left last:border-0">
      <span className="min-w-0 flex-1 leading-tight"><span className="block font-semibold">{periodName(item.kind, item.period, hi)}</span><span className="text-sm text-muted">{t("Fees", "फीस")} {rupees(item.facts.fees.got)}, {t("absent", "अनुपस्थित")} {item.facts.absent}</span></span>
      <strong className="shrink-0 text-lg tabular-nums">{item.facts.marked ? `${percent(item.facts.here, item.facts.marked)}%` : "–"}</strong>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
    </button>
  );
  return (
    <div>
      <p className="mb-3 rounded-card bg-mint p-4">{t("The app writes a report every evening and one for each month. You get a notice when it is ready.", "ऐप हर शाम एक रिपोर्ट और हर महीने की एक रिपोर्ट ख़ुद लिखता है। तैयार होते ही सूचना आती है।")}</p>
      {!data.cron ? <p className="mb-3 rounded-card bg-yellow-tint p-4 text-sm">{t("CRON_SECRET is not set on Vercel, so a report is written only when somebody from the school opens the app.", "Vercel पर CRON_SECRET नहीं भरा है, इसलिए रिपोर्ट तभी बनती है जब स्कूल का कोई ऐप खोले।")}</p> : null}
      <SectionTitle title={t("Each month", "हर महीने की")} />
      {list("month").length ? <Card>{list("month").map(card)}</Card> : <Empty>{t("The first one comes when this month ends.", "पहली रिपोर्ट यह महीना पूरा होने पर आएगी।")}</Empty>}
      <SectionTitle title={t("Each day", "हर दिन की")} />
      {list("day").length ? <Card>{list("day").map(card)}</Card> : <Empty>{t("The first one comes this evening, after attendance is taken.", "हाज़िरी लगने के बाद, आज शाम पहली रिपोर्ट आएगी।")}</Empty>}
    </div>
  );
}

function ReportAdvice({ schoolId, id, kept }: { schoolId: string; id: string; kept: string }) {
  const { hi } = useT();
  const { data } = useLoad(`advice-${id}-${hi}-${kept.length}`, async () => (kept ? { advice: kept, why: "" } : reportAdvice({ data: { schoolId, id, lang: hi ? "hi" : "en" } })));
  // The advice comes by itself. Without an AI key the report is complete all the same, so nothing is shown.
  return data?.advice ? <div className="mb-3"><Advice key={id + hi} first={data.advice} ask={async () => data} /></div> : null;
}

/* ---------- One child ---------- */

/** Opens over any desk. The server decides what this login may see in it. */
export function ChildSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useT();
  const [shown, setShown] = useState(id);
  useEffect(() => { if (id) setShown(id); }, [id]);
  return <Sheet open={Boolean(id)} onOpenChange={(open) => { if (!open) onClose(); }} title={t("Student profile", "विद्यार्थी की प्रोफ़ाइल")}>{shown ? <ChildFile key={shown} id={shown} /> : null}</Sheet>;
}

function ChildFile({ id }: { id: string }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const { data, error } = useLoad(`file-${id}`, () => childFile({ data: { schoolId, learnerId: id } }), "childFile");
  const [month, setMonth] = useState("");
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening the profile", "प्रोफ़ाइल खुल रही है")} />;
  const at = month || (data.marks[0]?.day ?? data.today).slice(0, 7);
  const inMonth = data.marks.filter((mark) => mark.day.startsWith(at));
  const n = (status: string, list = data.marks) => list.filter((mark) => mark.status === status).length;
  const exams = [...new Set(data.scores.map((score) => score.title))].map((title) => { const rows = data.scores.filter((score) => score.title === title); return { title, rows, percent: percent(rows.reduce((sum, row) => sum + row.marks, 0), rows.reduce((sum, row) => sum + row.max, 0)) }; });
  const due = data.fees.filter((fee) => !fee.paid);
  const facts = [
    [t("Register number", "रजिस्टर नंबर"), data.admissionNo], [t("Roll number", "रोल नंबर"), data.rollNo], [t("Date of birth", "जन्मतिथि"), data.dob ? shortDate(data.dob, hi) : ""], [t("Girl or boy", "लड़की या लड़का"), data.gender ? tr(data.gender) : ""],
    [t("Father or guardian", "पिता या अभिभावक"), data.father], [t("Mother", "माता"), data.mother], [t("Admission", "प्रवेश"), data.admittedOn ? shortDate(data.admittedOn, hi) : ""], [t("Address", "पता"), data.address], [t("Blood group", "ब्लड ग्रुप"), data.blood], [t("Health note", "सेहत की बात"), data.health],
    [t("Own login", "विद्यार्थी लॉगिन"), data.studentLogin ? t("Made", "बना है") : t("Not made", "नहीं बना")], [t("Parent's login", "अभिभावक लॉगिन"), data.parentLogin ? t("Made", "बना है") : t("Not made", "नहीं बना")],
  ].filter(([, value]) => value) as [string, string][];
  return (
    <div>
      <div className="flex items-center gap-3">
        {data.image ? <img src={data.image} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" /> : <Monogram name={data.name} />}
        <div className="min-w-0 flex-1"><p className="text-xl leading-tight font-bold">{data.name}</p><p className="text-muted">{t("Class", "कक्षा")} {data.classLabel} {data.section}</p>{data.leftOn ? <Badge tone="red">{t(`Left on ${shortDate(data.leftOn, false)}`, `${shortDate(data.leftOn, true)} को स्कूल छोड़ा`)}</Badge> : null}</div>
        {data.phone ? <a href={`tel:${data.phone}`} aria-label={tr("Call {0}'s family", data.name)} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-green text-green-ink"><Phone className="h-5 w-5" /></a> : null}
      </div>
      {data.whys.length ? <p className="mt-3 rounded-xl bg-red-tint p-3 font-semibold text-berry">{data.whys.map((why) => whyText(why, hi)).join(", ")}</p> : null}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label={t("Attendance", "हाज़िरी")} value={data.marks.length ? `${percent(data.marks.length - n("absent"), data.marks.length)}%` : "–"} tone="green" />
        <Stat label={t("Days absent", "दिन अनुपस्थित")} value={n("absent")} tone={n("absent") ? "red" : "plain"} />
        <Stat label={t("Last exam", "पिछली परीक्षा")} value={exams[0] ? `${exams[0].percent}%` : "–"} tone="blue" />
      </div>
      {data.marks.length ? (
        <Card className="mt-3">
          <div className="flex items-center justify-between gap-2">
            <button type="button" className="grid h-11 w-11 place-items-center" aria-label={t("Earlier month", "पिछला महीना")} onClick={() => setMonth(step("month", at, -1))}><ChevronLeft className="h-5 w-5" /></button>
            <h2 className="text-lg">{monthName(at, hi)}</h2>
            <button type="button" className="grid h-11 w-11 place-items-center disabled:opacity-30" disabled={at >= data.today.slice(0, 7)} aria-label={t("Next month", "अगला महीना")} onClick={() => setMonth(step("month", at, 1))}><ChevronRight className="h-5 w-5" /></button>
          </div>
          <Calendar month={at} marks={inMonth} />
          <p className="mt-2 text-sm text-muted">{t(`Present ${n("present", inMonth)}, late ${n("late", inMonth)}, absent ${n("absent", inMonth)}`, `उपस्थित ${n("present", inMonth)}, देर से ${n("late", inMonth)}, अनुपस्थित ${n("absent", inMonth)}`)}</p>
        </Card>
      ) : null}
      {exams.map((exam, index) => (
        <Fold key={exam.title} open={!index} title={exam.title} hint={`${exam.percent}%`}>
          <Bars ink="bg-blue" rows={exam.rows.map((row) => ({ name: tr(row.subject), share: percent(row.marks, row.max), text: `${row.marks}/${row.max}` }))} />
        </Fold>
      ))}
      {data.office ? (
        <Fold title={t("Fees", "फीस")} hint={due.length ? t(`${rupees(due.reduce((sum, fee) => sum + fee.paise, 0))} due`, `${rupees(due.reduce((sum, fee) => sum + fee.paise, 0))} बाक़ी`) : t("Nothing due", "कुछ बाक़ी नहीं")}>
          {data.fees.map((fee, index) => <p key={index} className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0"><span className="min-w-0"><span className="block leading-tight">{fee.title}</span><span className="text-sm text-muted">{fee.paid ? t("Paid", "जमा") : t("Last date", "आख़िरी तारीख़")} {shortDate(fee.paid ? fee.paidOn : fee.dueOn, hi)}</span></span><strong className={`shrink-0 tabular-nums ${fee.paid ? "" : "text-berry"}`}>{rupees(fee.paise)}</strong></p>)}
          {!data.fees.length ? <p className="text-sm text-muted">{t("No fee written yet.", "अभी कोई फीस नहीं लिखी।")}</p> : null}
        </Fold>
      ) : null}
      <Fold title={t("Details", "पूरी जानकारी")} open={!exams.length}>
        {facts.map(([label, value]) => <p key={label} className="flex justify-between gap-4 border-b border-line py-2 last:border-0"><span className="shrink-0 text-muted">{label}</span><span className="text-right">{value}</span></p>)}
      </Fold>
      {data.homework.given || data.leaves.length || data.incidents.length || data.papers.length || data.certificates.length ? (
        <Fold title={t("Homework, leave and papers", "गृहकार्य, छुट्टी और काग़ज़")}>
          {data.homework.given ? <p className="border-b border-line py-2 last:border-0">{t(`Homework in 60 days: ${data.homework.handed} of ${data.homework.given} handed in`, `60 दिन का गृहकार्य: ${data.homework.given} में से ${data.homework.handed} जमा`)}</p> : null}
          {data.leaves.map((note, index) => <p key={`l${index}`} className="border-b border-line py-2 last:border-0">{t("Leave", "छुट्टी")} {shortDate(note.from, hi)}{note.to !== note.from ? ` – ${shortDate(note.to, hi)}` : ""}: {note.reason} <Badge>{note.status}</Badge></p>)}
          {data.incidents.map((item, index) => <p key={`i${index}`} className="border-b border-line py-2 last:border-0">{shortDate(item.day, hi)}, {tr(item.kind)}: {item.body}</p>)}
          {data.papers.map((paper, index) => <p key={`p${index}`} className="flex justify-between gap-3 border-b border-line py-2 last:border-0"><span>{tr(paper.category)}</span><Badge>{paper.status}</Badge></p>)}
          {data.certificates.map((paper, index) => <p key={`c${index}`} className="border-b border-line py-2 last:border-0">{tr(paper.kind)} {paper.number}</p>)}
        </Fold>
      ) : null}
    </div>
  );
}

const shortDate = (value: string, hi: boolean) => (/^\d{4}-\d{2}-\d{2}/.test(value) ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(hi ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" }) : value);

/** A month as squares. Each square carries its letter too, so colour is never the only sign. */
function Calendar({ month, marks }: { month: string; marks: { day: string; status: string }[] }) {
  const { hi, t } = useT();
  const start = new Date(`${month}-01T00:00:00`);
  const days = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const heads = hi ? ["र", "सो", "मं", "बु", "गु", "शु", "श"] : ["S", "M", "T", "W", "T", "F", "S"];
  const look: Record<string, string> = { present: "bg-mint text-green", late: "bg-yellow text-[#17224d]", absent: `${RED} text-white` };
  const word: Record<string, string> = { present: t("Present", "उपस्थित"), late: t("Late", "देर से"), absent: t("Absent", "अनुपस्थित") };
  return (
    <div className="mt-1 grid grid-cols-7 gap-1 text-center text-sm">
      {heads.map((head, index) => <span key={index} aria-hidden className="text-muted">{head}</span>)}
      {Array.from({ length: start.getDay() }, (_, index) => <span key={`e${index}`} />)}
      {Array.from({ length: days }, (_, index) => {
        const key = `${month}-${String(index + 1).padStart(2, "0")}`;
        const status = marks.find((mark) => mark.day === key)?.status ?? "";
        return <span key={key} aria-label={`${index + 1}${status ? `, ${word[status] ?? status}` : ""}`} className={`grid h-10 place-items-center rounded-lg leading-none tabular-nums ${look[status] ?? "text-muted"} ${status ? "font-bold" : ""}`}>{index + 1}</span>;
      })}
    </div>
  );
}

/* ---------- A parent with more than one child ---------- */

/** Every child of this login side by side. A tap opens that child, and only that child, in the rest of the app. */
export function FamilyCards() {
  const { ws, school, learner, save } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const many = ws.profile.activeRole === "parent" && ws.learners.filter((row) => row.schoolId === schoolId).length > 1;
  const { data } = useLoad(`family-${schoolId}-${many}`, async () => (many ? family({ data: { schoolId } }) : []), "family");
  if (!many || !data || data.length < 2) return null;
  const due = data.reduce((sum, row) => sum + row.due, 0);
  const day = { present: ["green", t("Present today", "आज उपस्थित")], late: ["yellow", t("Late today", "आज देर से")], absent: ["red", t("Absent today", "आज अनुपस्थित")] } as const;
  return (
    <section className="mb-4">
      <div className="mb-2 flex items-baseline justify-between gap-3"><h2 className="text-lg">{t("My children", "मेरे बच्चे")}</h2><p className="text-sm text-muted">{due ? t(`${rupees(due)} due in all`, `सबकी ${rupees(due)} बाक़ी`) : t("No fee due", "फीस बाक़ी नहीं")}</p></div>
      <div className="grid gap-2 md:grid-cols-2">
        {data.map((row) => {
          const open = row.id === learner?.id;
          const today = day[row.today as keyof typeof day];
          return (
            <button key={row.id} type="button" aria-pressed={open} onClick={() => { if (!open) void save({ type: "profile", activeLearnerId: row.id }); }} className={`rounded-card bg-surface p-4 text-left shadow-lift transition active:scale-[0.99] ${open ? "ring-2 ring-green" : ""}`}>
              <span className="flex items-center gap-3">
                {row.image ? <img src={row.image} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" /> : <Monogram name={row.name} />}
                <span className="min-w-0 flex-1 leading-tight"><span className="block text-lg font-semibold">{row.name}</span><span className="text-sm text-muted">{t("Class", "कक्षा")} {row.classLabel} {row.section}</span></span>
                <span className="flex shrink-0 flex-col items-end gap-1">{row.live ? <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#c0273a] px-2 py-0.5 text-sm font-semibold text-white"><Video aria-hidden className="h-4 w-4" />{t("Live", "लाइव")}</span> : null}{today ? <Badge tone={today[0]}>{today[1]}</Badge> : row.live ? null : <Badge>{t("Not marked yet", "हाज़िरी बाक़ी")}</Badge>}</span>
              </span>
              <span className="mt-3 grid grid-cols-3 gap-2 text-sm text-muted">
                <span><strong className="block text-lg leading-tight text-ink tabular-nums">{row.marked ? `${percent(row.marked - row.absent, row.marked)}%` : "–"}</strong>{t("this month", "इस महीने")}</span>
                <span><strong className={`block text-lg leading-tight tabular-nums ${row.due ? "text-berry" : "text-ink"}`}>{row.due ? rupees(row.due) : "₹0"}</strong>{t("fee due", "फीस बाक़ी")}</span>
                <span><strong className="block text-lg leading-tight text-ink tabular-nums">{row.exam ? `${row.exam.percent}%` : "–"}</strong>{t("last exam", "पिछली परीक्षा")}</span>
              </span>
              {row.homework ? <span className="mt-2 block text-sm">{hi ? `${row.homework} गृहकार्य बाक़ी` : `${row.homework} homework to do`}</span> : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
