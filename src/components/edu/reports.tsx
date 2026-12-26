import { useState } from "react";
import { moneyReport, monthRegister, strength } from "@/lib/edubharat/erp-api";
import { toCsv } from "@/lib/edubharat/office";
import { classSort, percent } from "@/lib/edubharat/power";
import { Btn, Card, Empty, Field, Fold, PageTitle, Pick, rupees, SectionTitle, shortDay, Stat, Tabs, Waiting } from "./bits";
import { useCampus } from "./provider";
import { saveFile, useLoad, useT } from "./use-load";
import { tr } from "./words";

const cell = "border border-line px-1.5 py-1.5";

function Out({ name, make }: { name: string; make: () => string }) {
  const { t } = useT();
  return (
    <div className="no-print mt-3 grid grid-cols-2 gap-2">
      <Btn kind="line" onClick={() => saveFile(`${name}.csv`, `\ufeff${make()}`, "text/csv")}>{t("Excel file", "एक्सेल फ़ाइल")}</Btn>
      <Btn kind="line" onClick={() => window.print()}>{t("Print", "प्रिंट")}</Btn>
    </div>
  );
}

/** Registers a school keeps on paper: attendance for a month, money for any dates, and class strength. Teachers get the attendance register only. */
export function ReportsDesk() {
  const { ws } = useCampus();
  const { t } = useT();
  const office = ws.profile.activeRole === "school";
  const [tab, setTab] = useState("register");
  return (
    <div>
      <div className="no-print"><PageTitle title={t("Reports", "रिपोर्ट")} /></div>
      {office ? <Tabs items={[["register", t("Attendance register", "हाज़िरी रजिस्टर")], ["money", t("Money", "पैसा")], ["strength", t("Class strength", "कक्षा संख्या")]]} value={tab} onChange={setTab} /> : null}
      {tab === "money" && office ? <Money /> : tab === "strength" && office ? <Strength /> : <Register />}
    </div>
  );
}

function Register() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const [klass, setKlass] = useState(labels[0] ?? "");
  const [month, setMonth] = useState(ws.today.slice(0, 7));
  const { data, error } = useLoad(`${klass}-${month}`, async () => (klass ? monthRegister({ data: { schoolId, classLabel: klass, month } }) : { days: 0, rows: [] }), "monthRegister");
  const days = Array.from({ length: data?.days ?? 0 }, (_, index) => index + 1);
  const sunday = (day: number) => new Date(`${month}-${String(day).padStart(2, "0")}T00:00:00Z`).getUTCDay() === 0;
  const tone: Record<string, string> = { p: "text-green", a: "bg-red-tint font-bold text-berry", l: "bg-yellow-tint text-marigold" };
  return (
    <>
      <div className="no-print mb-3 grid grid-cols-2 gap-2"><Pick label={t("Class", "कक्षा")} items={labels.map((label) => [label, label] as const)} value={klass} onChange={setKlass} /><Field label={t("Month", "महीना")} type="month" value={month} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }} /></div>
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening the register")} /> : data.rows.length ? (
        <>
          <div className="register overflow-x-auto rounded-card bg-surface shadow-lift">
            <p className="print-only mb-2 text-center text-base font-bold">{school?.name}. {t("Class", "कक्षा")} {klass}, {new Date(`${month}-01T00:00:00`).toLocaleDateString(hi ? "hi-IN" : "en-IN", { month: "long", year: "numeric" })}</p>
            <table className="w-full border-collapse text-center text-sm tabular-nums">
              <thead><tr><th className={`${cell} sticky left-0 z-[1] min-w-32 bg-surface text-left`}>{t("Name", "नाम")}</th>{days.map((day) => <th key={day} className={`${cell} ${sunday(day) ? "bg-sunk text-muted" : ""}`}>{day}</th>)}<th className={cell}>{t("Came", "आए")}</th><th className={cell}>%</th></tr></thead>
              <tbody>
                {data.rows.map((row) => <tr key={row.id}><th className={`${cell} sticky left-0 z-[1] bg-surface text-left font-medium`}>{row.rollNo ? `${row.rollNo}. ` : ""}{row.name}</th>{days.map((day) => { const mark = row.marks[day]; return <td key={day} className={`${cell} ${mark ? tone[mark] ?? "" : sunday(day) ? "bg-sunk" : ""}`}>{mark ? mark.toUpperCase() : ""}</td>; })}<td className={`${cell} font-semibold`}>{row.came}</td><td className={cell}>{row.came + row.away ? percent(row.came, row.came + row.away) : "–"}</td></tr>)}
              </tbody>
            </table>
          </div>
          <p className="no-print mt-2 text-sm text-muted">{t("P came, A absent, L came late. An empty box means attendance was not taken.", "P आए, A अनुपस्थित, L देर से आए। ख़ाली खाना मतलब हाज़िरी नहीं लगी।")}</p>
          <Out name={`attendance-class-${klass}-${month}`} make={() => toCsv(["roll", "name", "section", ...days.map(String), "came", "absent"], data.rows.map((row) => [row.rollNo, row.name, row.section, ...days.map((day) => (row.marks[day] ?? "").toUpperCase()), String(row.came), String(row.away)]))} />
        </>
      ) : <Empty>{t("No student in this class.", "इस कक्षा में कोई विद्यार्थी नहीं।")}</Empty>}
    </>
  );
}

function Money() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const [from, setFrom] = useState(`${ws.today.slice(0, 7)}-01`);
  const [to, setTo] = useState(ws.today);
  const { data, error } = useLoad(`${from}-${to}`, () => moneyReport({ data: { schoolId, from, to } }), "moneyReport");
  const total = (rows: { amountPaise: number }[]) => rows.reduce((sum, row) => sum + row.amountPaise, 0);
  const group = <T extends { amountPaise: number }>(rows: T[], key: (row: T) => string) => [...rows.reduce((map, row) => map.set(key(row), (map.get(key(row)) ?? 0) + row.amountPaise), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const Lines = ({ rows }: { rows: [string, number][] }) => <>{rows.map(([name, paise]) => <p key={name} className="flex justify-between gap-3 border-b border-line py-2 last:border-0"><span>{name}</span><span className="font-semibold tabular-nums">{rupees(paise)}</span></p>)}</>;
  return (
    <>
      <p className="print-only mb-3 text-center text-lg font-bold">{school?.name}. {shortDay(from, hi)} – {shortDay(to, hi)}</p>
      <div className="no-print mb-3 grid grid-cols-2 gap-2"><Field label={t("From", "से")} type="date" max={to} value={from} onChange={(event) => { if (event.target.value) setFrom(event.target.value); }} /><Field label={t("To", "तक")} type="date" min={from} value={to} onChange={(event) => { if (event.target.value) setTo(event.target.value); }} /></div>
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Adding up the money")} /> : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={t("Fees collected", "फीस जमा")} value={rupees(total(data.paid))} tone="green" />
            <Stat label={t("Spent", "ख़र्च")} value={rupees(total(data.spent))} tone="yellow" />
            <Stat label={t("Left after spending", "ख़र्च के बाद बचा")} value={rupees(total(data.paid) - total(data.spent))} tone={total(data.paid) < total(data.spent) ? "red" : "blue"} />
            <Stat label={t("Concessions given", "छूट दी")} value={rupees(data.concessionPaise)} />
          </div>
          <SectionTitle title={t("Collected by", "किससे जमा हुई")} />
          <Card>{data.paid.length ? <Lines rows={group(data.paid, (row) => tr(row.method))} /> : <p className="text-sm text-muted">{t("No fee came in these dates.", "इन तारीख़ों में कोई फीस नहीं आई।")}</p>}</Card>
          {data.spent.length ? <><SectionTitle title={t("Spent on", "किस पर ख़र्च")} /><Card><Lines rows={group(data.spent, (row) => tr(row.category))} /></Card></> : null}
          <SectionTitle title={t("Fee still due, by class", "बाक़ी फीस, कक्षा से")} />
          <Card>{data.dues.length ? [...data.dues].sort((a, b) => classSort(a.classLabel, b.classLabel)).map((row) => <p key={row.classLabel} className="flex justify-between gap-3 border-b border-line py-2 last:border-0"><span>{t("Class", "कक्षा")} {row.classLabel} <span className="text-muted">{t(`${row.kids} students`, `${row.kids} विद्यार्थी`)}</span></span><span className="font-semibold tabular-nums">{rupees(row.totalPaise)}</span></p>) : <p className="text-sm text-muted">{t("No fee is due.", "कोई फीस बाक़ी नहीं।")}</p>}</Card>
          <Fold title={t("Every receipt", "हर रसीद")} hint={String(data.paid.length)}>{data.paid.slice(0, 200).map((row) => <p key={row.receiptNo + row.name} className="flex justify-between gap-3 border-b border-line py-2 last:border-0"><span>{row.name} <span className="text-muted">{row.classLabel}</span><span className="block text-sm text-muted">{shortDay(row.on, hi)}, {row.title}, {row.receiptNo}</span></span><span className="font-semibold tabular-nums">{rupees(row.amountPaise)}</span></p>)}</Fold>
          <Out name={`money-${from}-to-${to}`} make={() => toCsv(["date", "type", "name", "class", "detail", "method", "receipt", "rupees_in", "rupees_out"], [...data.paid.map((row) => [row.on, "fee", row.name, row.classLabel, row.title, row.method, row.receiptNo, String(row.amountPaise / 100), ""]), ...data.spent.map((row) => [row.on, "spending", "", "", `${row.category} ${row.note}`.trim(), "", "", "", String(row.amountPaise / 100)])])} />
        </>
      )}
    </>
  );
}

function Strength() {
  const { school } = useCampus();
  const { t } = useT();
  const schoolId = school?.id ?? "";
  const { data, error } = useLoad(schoolId, () => strength({ data: { schoolId } }), "strength");
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Counting students")} />;
  const rows = [...data].sort((a, b) => classSort(a.classLabel, b.classLabel) || a.section.localeCompare(b.section));
  const sum = (key: "total" | "girls" | "boys" | "linked") => rows.reduce((all, row) => all + row[key], 0);
  const wide = "border-b border-line px-3 py-2.5";
  return (
    <>
      <p className="print-only mb-3 text-center text-lg font-bold">{school?.name}. {t("Class strength", "कक्षा संख्या")}</p>
      <div className="overflow-x-auto rounded-card bg-surface shadow-lift">
        <table className="w-full text-right tabular-nums">
          <thead className="text-sm text-muted"><tr><th className={`${wide} text-left`}>{t("Class", "कक्षा")}</th><th className={wide}>{t("Boys", "लड़के")}</th><th className={wide}>{t("Girls", "लड़कियाँ")}</th><th className={wide}>{t("Total", "कुल")}</th><th className={wide}>{t("Parent on app", "अभिभावक ऐप पर")}</th></tr></thead>
          <tbody>{rows.map((row) => <tr key={`${row.classLabel}-${row.section}`}><th className={`${wide} text-left font-semibold`}>{row.classLabel}-{row.section}</th><td className={wide}>{row.boys}</td><td className={wide}>{row.girls}</td><td className={`${wide} font-bold`}>{row.total}</td><td className={wide}>{row.linked}</td></tr>)}</tbody>
          <tfoot><tr className="font-bold"><th className="px-3 py-2.5 text-left">{t("Whole school", "पूरा स्कूल")}</th><td className="px-3 py-2.5">{sum("boys")}</td><td className="px-3 py-2.5">{sum("girls")}</td><td className="px-3 py-2.5">{sum("total")}</td><td className="px-3 py-2.5">{sum("linked")}</td></tr></tfoot>
        </table>
      </div>
      {sum("boys") + sum("girls") < sum("total") ? <p className="mt-2 text-sm text-muted">{t(`Gender is not written for ${sum("total") - sum("boys") - sum("girls")} students. Add it under Government data.`, `${sum("total") - sum("boys") - sum("girls")} बच्चों का लिंग नहीं लिखा। सरकारी डेटा में लिखें।`)}</p> : null}
      <Out name="class-strength" make={() => toCsv(["class", "section", "boys", "girls", "total", "parent_on_app"], rows.map((row) => [row.classLabel, row.section, String(row.boys), String(row.girls), String(row.total), String(row.linked)]))} />
    </>
  );
}
