import { useQueryClient } from "@tanstack/react-query";
import { Camera, CheckCircle2, ClipboardList, NotebookPen, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { readPage, saveChildren, saveMarkSheet, saveSheet } from "@/lib/edubharat/classwork-api";
import { CLASS_ORDER, classSort } from "@/lib/edubharat/power";
import type { Mark, ScanChild } from "@/lib/edubharat/scan";
import { Badge, Btn, Card, Check, Empty, Field, IconTile, PageTitle, Pick } from "./bits";
import { useCampus } from "./provider";
import { shrink, useBusy, useT } from "./use-load";
import { toast, tr } from "./words";

type Page = Awaited<ReturnType<typeof readPage>>;
type Kind = Page["kind"];
type Kids = Extract<Page, { kind: "students" }>["rows"];
type Days = Extract<Page, { kind: "attendance" }>;
type Marks = Extract<Page, { kind: "marks" }>;

/** The school's paper registers, read by the phone's camera: old student lists, attendance pages and result sheets. Everything is shown for checking before it is saved. */
export function ScanDesk() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const office = ws.profile.activeRole === "school";
  const [kind, setKind] = useState<Kind | "">("");
  const mine = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const labels = kind === "students" ? CLASS_ORDER : mine;
  const [label, setLabel] = useState("");
  const [section, setSection] = useState("A");
  const [month, setMonth] = useState(ws.today.slice(0, 7));
  const [step, setStep] = useState("");
  const [page, setPage] = useState<Page | null>(null);
  const { busy, run } = useBusy();
  const now = labels.includes(label) ? label : labels[0] ?? "";
  const kinds = [
    ["students", Users, "#7a45d4", t("Old student list", "पुरानी विद्यार्थी सूची"), t("Admission register or class list", "प्रवेश रजिस्टर या कक्षा की सूची")],
    ["attendance", ClipboardList, "#14805a", t("Attendance page", "हाज़िरी का पन्ना"), t("One day or the whole month", "एक दिन या पूरा महीना")],
    ["marks", NotebookPen, "#a86a00", t("Result sheet", "परिणाम का पन्ना"), t("All subjects together", "सारे विषय एक साथ")],
  ] as const;

  const read = (files: FileList | null) => run(async () => {
    if (!files?.length || !kind) return;
    const list = Array.from(files).slice(0, 10);
    let all: Page | null = null;
    const missed: string[] = [];
    for (const [at, file] of list.entries()) {
      setStep(hi ? `पन्ना ${at + 1} / ${list.length} पढ़ रहे हैं` : `Reading page ${at + 1} of ${list.length}`);
      try {
        const next: Page = await readPage({ data: { schoolId, kind, classLabel: now, section: kind === "students" ? "" : section === "*" ? "" : section, month, image: await shrink(file, 2000, 2_400_000) } });
        all = all ? join(all, next) : next;
      } catch (error) { missed.push(`${hi ? "पन्ना" : "Page"} ${at + 1}: ${error instanceof Error ? error.message : ""}`); }
    }
    setStep("");
    if (missed.length) toast.error(missed[0]!);
    if (all) setPage(all);
  });

  if (!kind) {
    return (
      <div>
        <PageTitle title={t("Scan a register", "रजिस्टर स्कैन करें")} eyebrow={t("Take a photo, check it, save it", "फ़ोटो लें, जाँचें, सहेजें")} />
        <div className="grid gap-2">
          {kinds.filter(([id]) => office || id !== "students").map(([id, Icon, hue, name, hint]) => (
            <button key={id} type="button" onClick={() => setKind(id)} className="flex min-h-20 items-center gap-4 rounded-card bg-surface p-4 text-left shadow-lift transition active:scale-[0.98]">
              <IconTile icon={Icon} hue={hue} className="h-14 w-14 rounded-2xl" /><span><span className="block text-xl leading-tight font-semibold">{name}</span><span className="block text-muted">{hint}</span></span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  const title = kinds.find(([id]) => id === kind)![3];
  const again = () => { setPage(null); };
  return (
    <div>
      <button type="button" className="mb-1 min-h-11 font-semibold text-blue" onClick={() => { if (page && !window.confirm(t("Leave without saving?", "बिना सहेजे बाहर जाएँ?"))) return; setKind(""); setPage(null); }}>{t("Back", "वापस")}</button>
      <PageTitle title={title} />
      {!page ? (
        <Card>
          <div className="grid grid-cols-2 gap-2">
            <Pick label={t("Class", "कक्षा")} value={now} onChange={setLabel} items={labels.map((item) => [item, item] as const)} />
            {kind === "students" ? <Field label={t("Section", "वर्ग")} value={section} maxLength={4} onChange={(event) => setSection(event.target.value.toUpperCase())} />
              : <Pick label={t("Section", "वर्ग")} value={section} onChange={setSection} items={[["*", t("All", "सब")], ...[...new Set(ws.learners.filter((row) => row.schoolId === schoolId && row.classLabel === now).map((row) => row.section))].sort().map((item) => [item, item] as const)]} />}
            {kind === "attendance" ? <div className="col-span-2"><Field label={t("Month on the page", "पन्ने का महीना")} type="month" value={month} max={ws.today.slice(0, 7)} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }} /></div> : null}
          </div>
          <label className={`mt-3 flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-green bg-mint p-4 text-center text-green ${busy ? "pointer-events-none" : ""}`}>
            <Camera aria-hidden className={`h-10 w-10 ${busy ? "animate-pulse" : ""}`} />
            <span className="text-xl font-semibold">{busy ? step || t("Reading…", "पढ़ रहे हैं…") : t("Take photos of the pages", "पन्नों की फ़ोटो लें")}</span>
            <span className="text-sm">{t("Up to 10 pages at a time", "एक बार में 10 पन्ने तक")}</span>
            <input className="sr-only" type="file" accept="image/*" multiple disabled={busy || !now} onChange={(event) => { const files = event.target.files; void read(files).then(() => { event.target.value = ""; }); }} />
          </label>
          <p className="mt-3 text-sm text-muted">{t("Hold the phone straight above the page, in daylight, with all four corners in view. AI reads the photo, and the photo is not kept.", "फ़ोन पन्ने के ठीक ऊपर रखें, अच्छी रोशनी में, चारों कोने दिखें। एआई फ़ोटो पढ़ता है, फ़ोटो रखी नहीं जाती।")}</p>
        </Card>
      ) : page.kind === "students" ? <CheckChildren rows={page.rows} classLabel={now} section={section || "A"} onDone={again} /> : page.kind === "attendance" ? <CheckDays page={page} classLabel={now} section={section} onDone={again} /> : <CheckMarks page={page} classLabel={now} section={section} onDone={again} />}
    </div>
  );
}

function join(a: Page, b: Page): Page {
  if (a.kind === "students" && b.kind === "students") return { ...a, rows: [...a.rows, ...b.rows] };
  if (a.kind === "attendance" && b.kind === "attendance" && a.month === b.month) {
    // Two photos of one register: the same days on another page, or the second half of the month beside the first.
    const days = [...new Set([...a.days, ...b.days])].sort((x, y) => x - y);
    const spread = (page: Days) => page.rows.map((row) => ({ ...row, marks: days.map((day) => { const at = page.days.indexOf(day); return at < 0 ? "" as Mark : row.marks[at] ?? ""; }) }));
    const rows = spread(a);
    for (const row of spread(b)) { const old = row.learnerId ? rows.find((item) => item.learnerId === row.learnerId) : undefined; if (old) old.marks = old.marks.map((mark, at) => mark || row.marks[at]!); else rows.push(row); }
    return { ...a, days, rows };
  }
  if (a.kind === "marks" && b.kind === "marks") {
    const subjects = [...a.subjects, ...b.subjects.filter((row) => !a.subjects.some((item) => item.name.toLowerCase() === row.name.toLowerCase()))];
    const spread = (page: Marks) => page.rows.map((row) => ({ ...row, marks: subjects.map((subject) => { const at = page.subjects.findIndex((item) => item.name.toLowerCase() === subject.name.toLowerCase()); return at < 0 ? null : row.marks[at] ?? null; }) }));
    const rows = spread(a);
    for (const row of spread(b)) { const old = row.learnerId ? rows.find((item) => item.learnerId === row.learnerId) : undefined; if (old) old.marks = old.marks.map((mark, at) => mark ?? row.marks[at]!); else rows.push(row); }
    return { ...a, subjects, rows };
  }
  return a;
}

const box = "min-h-11 w-full rounded-lg border bg-sunk px-2.5";

function CheckChildren({ rows: first, classLabel, section, onDone }: { rows: Kids; classLabel: string; section: string; onDone: () => void }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const { busy, run } = useBusy();
  const [rows, setRows] = useState(() => first.map((row, at) => ({ ...row, key: at, on: !row.here })));
  const [sure, setSure] = useState(false);
  const [skipped, setSkipped] = useState<string[] | null>(null);
  const change = (key: number, part: Partial<(typeof rows)[number]>) => setRows((old) => old.map((row) => (row.key === key ? { ...row, ...part } : row)));
  const picked = rows.filter((row) => row.on && row.name.trim());
  if (skipped) return <Card><p className="text-lg font-semibold text-berry">{t("These were not saved", "ये नहीं जुड़े")}</p>{skipped.map((line) => <p key={line} className="mt-1">{line}</p>)}<Btn className="mt-3" onClick={onDone}>{t("Next page", "अगला पन्ना")}</Btn></Card>;
  const fields = [["admissionNo", t("Register no.", "रजिस्टर नं."), "text"], ["rollNo", t("Roll", "रोल"), "text"], ["dob", t("Birth date", "जन्म तिथि"), "date"], ["phone", t("Mobile", "मोबाइल"), "tel"], ["father", t("Father", "पिता"), "text"], ["mother", t("Mother", "माता"), "text"]] as const;
  return (
    <>
      <p className="mb-2">{hi ? `${rows.length} नाम पढ़े। हर नाम जाँच लें।` : `${rows.length} names read. Check each one.`}</p>
      {rows.map((row) => (
        <details key={row.key} className={`mb-2 rounded-card bg-surface shadow-lift ${row.on ? "" : "opacity-60"}`}>
          <summary className="flex min-h-16 items-center gap-3 px-3 py-2">
            <input type="checkbox" checked={row.on} aria-label={t(`Save ${row.name}`, `${row.name} को सहेजें`)} onClick={(event) => event.stopPropagation()} onChange={(event) => change(row.key, { on: event.target.checked })} />
            <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.name || t("No name", "नाम नहीं")}</span><span className="block text-sm text-muted">{[row.father, row.dob, row.phone].filter(Boolean).join(", ") || t("Only the name was read", "सिर्फ़ नाम पढ़ा गया")}</span></span>
            {row.here ? <Badge tone="yellow">{t("Already here", "पहले से है")}</Badge> : null}
          </summary>
          <div className="grid grid-cols-2 gap-2 px-3 pb-3">
            <div className="col-span-2"><Field label={t("Name", "नाम")} value={row.name} onChange={(event) => change(row.key, { name: event.target.value })} /></div>
            {fields.map(([key, name, type]) => <Field key={key} label={name} type={type} value={row[key]} onChange={(event) => change(row.key, { [key]: event.target.value })} />)}
            <Pick label={t("Girl or boy", "लड़की या लड़का")} value={row.gender} onChange={(gender) => change(row.key, { gender })} items={[["", "–"], ["Girl", t("Girl", "लड़की")], ["Boy", t("Boy", "लड़का")]]} />
            <Field label={t("Address", "पता")} value={row.address} onChange={(event) => change(row.key, { address: event.target.value })} />
          </div>
        </details>
      ))}
      <Card className="sticky bottom-20 z-10 mt-3 border border-line md:bottom-4">
        <Check on={sure} onChange={setSure} label={t("I have checked the names, and the families have agreed on paper.", "मैंने नाम जाँच लिए हैं और परिवारों की काग़ज़ पर सहमति है।")} />
        <Btn className="mt-1 w-full" disabled={busy || !sure || !picked.length} onClick={() => void run(async () => {
          const send: ScanChild[] = picked.map(({ admissionNo, rollNo, name, father, mother, dob, gender, phone, address, admittedOn }) => ({ admissionNo, rollNo, name, father, mother, dob, gender, phone, address, admittedOn }));
          const done = await saveChildren({ data: { schoolId: school!.id, classLabel, section, consent: true, rows: send.slice(0, 80) } });
          await qc.invalidateQueries({ queryKey: ["ws"] });
          toast.success(hi ? `${done.saved} बच्चे कक्षा ${classLabel} में जुड़े।` : `${done.saved} children added to class ${classLabel}.`);
          if (done.skipped.length) setSkipped(done.skipped); else if (send.length > 80) setRows((old) => old.filter((row) => !picked.slice(0, 80).some((item) => item.key === row.key))); else onDone();
        })}>{hi ? `${Math.min(80, picked.length)} बच्चे कक्षा ${classLabel}-${section} में जोड़ें` : `Add ${Math.min(80, picked.length)} children to class ${classLabel}-${section}`}</Btn>
      </Card>
    </>
  );
}

/** The child behind a row. A row nobody could be found for stays out until somebody picks one. */
function Who({ row, kids, used, onPick }: { row: { roll: string; name: string; learnerId: string; sure: boolean }; kids: { id: string; name: string; rollNo: string }[]; used: Set<string>; onPick: (id: string) => void }) {
  const { t } = useT();
  return (
    <div className="min-w-0">
      <p className="truncate text-sm text-muted">{t("On paper", "काग़ज़ पर")}: {[row.roll, row.name].filter(Boolean).join(". ") || "?"}</p>
      <select aria-label={t(`Child for ${row.name || row.roll}`, `${row.name || row.roll} कौन है`)} value={row.learnerId} onChange={(event) => onPick(event.target.value)} className={`${box} font-semibold ${!row.learnerId ? "border-berry text-berry" : row.sure ? "border-line" : "border-yellow bg-yellow-tint"}`}>
        <option value="">{t("Choose the child", "बच्चा चुनें")}</option>
        {kids.filter((kid) => kid.id === row.learnerId || !used.has(kid.id)).map((kid) => <option key={kid.id} value={kid.id}>{kid.rollNo ? `${kid.rollNo}. ` : ""}{kid.name}</option>)}
      </select>
    </div>
  );
}

function useClass(classLabel: string, section: string) {
  const { ws, school } = useCampus();
  return ws.learners.filter((row) => row.schoolId === school?.id && row.classLabel === classLabel && (section === "*" || row.section === section));
}
const nextMark: Record<Mark, Mark> = { "": "present", present: "absent", absent: "late", late: "" };
const face: Record<Mark, [string, string]> = { present: ["P", "bg-mint text-green"], absent: ["A", "bg-[#c0273a] text-white"], late: ["L", "bg-yellow text-[#17224d]"], "": ["?", "bg-surface text-muted border border-dashed border-line"] };

function CheckDays({ page, classLabel, section, onDone }: { page: Days; classLabel: string; section: string; onDone: () => void }) {
  const { school, ws } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const { busy, run } = useBusy();
  const kids = useClass(classLabel, section);
  const [rows, setRows] = useState(page.rows);
  const [days, setDays] = useState(page.days);
  const [month, setMonth] = useState(page.month);
  const [replace, setReplace] = useState(false);
  const used = new Set(rows.map((row) => row.learnerId).filter(Boolean));
  const set = (at: number, part: Partial<Days["rows"][number]>) => setRows((old) => old.map((row, index) => (index === at ? { ...row, ...part } : row)));
  const ready = rows.filter((row) => row.learnerId);
  const blank = ready.reduce((sum, row) => sum + row.marks.filter((mark) => !mark).length, 0);
  const missing = kids.filter((kid) => !used.has(kid.id));
  return (
    <>
      <div className="mb-3 grid grid-cols-2 gap-2"><Field label={t("Month", "महीना")} type="month" value={month} max={ws.today.slice(0, 7)} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }} /><p className="self-end pb-2 leading-tight text-muted">{hi ? `${ready.length} बच्चे, ${days.length} दिन। बदलने के लिए अक्षर दबाएँ।` : `${ready.length} children, ${days.length} days. Tap a letter to change it.`}</p></div>
      {rows.map((row, at) => (
        <Card key={at} className="mb-2 p-3!">
          <div className="flex items-end gap-2"><div className="min-w-0 flex-1"><Who row={row} kids={kids} used={used} onPick={(learnerId) => set(at, { learnerId, sure: true })} /></div><button type="button" aria-label={t("Leave this row out", "यह पंक्ति हटाएँ")} className="grid h-11 w-11 place-items-center text-muted" onClick={() => setRows((old) => old.filter((_, index) => index !== at))}><Trash2 aria-hidden className="h-5 w-5" /></button></div>
          <div className="mt-2 flex flex-wrap gap-1">{days.map((day, n) => { const mark = row.marks[n] ?? ""; return <button key={day} type="button" aria-label={`${row.name || row.roll} ${day}: ${mark ? tr(mark) : "?"}`} onClick={() => set(at, { marks: row.marks.map((item, index) => (index === n ? nextMark[item] : item)) })} className="w-10 text-center"><span className="block text-xs text-muted tabular-nums">{day}</span><span className={`grid h-10 w-10 place-items-center rounded-lg font-bold ${face[mark][1]}`}>{face[mark][0]}</span></button>; })}</div>
        </Card>
      ))}
      {missing.length ? <p className="mb-2 rounded-xl bg-yellow-tint p-3 text-sm">{t("In the class but not on this page:", "कक्षा में हैं पर इस पन्ने पर नहीं:")} {missing.slice(0, 15).map((kid) => kid.name).join(", ")}{missing.length > 15 ? "…" : ""}</p> : null}
      {days.length > 1 ? <details className="mb-2 rounded-card bg-surface px-4 py-3 shadow-lift"><summary className="font-semibold">{t("A date is wrong", "तारीख़ ग़लत है")}</summary><div className="mt-2 flex flex-wrap gap-1.5">{days.map((day, n) => <input key={n} aria-label={`${t("Date", "तारीख़")} ${n + 1}`} inputMode="numeric" defaultValue={day} onBlur={(event) => { const value = Number(event.target.value); if (value >= 1 && value <= 31) setDays((old) => old.map((item, index) => (index === n ? value : item))); }} className="min-h-11 w-14 rounded-lg border border-line bg-sunk text-center" />)}</div></details> : null}
      <Card className="sticky bottom-20 z-10 border border-line md:bottom-4">
        {blank ? <p className="text-sm text-muted">{hi ? `${blank} खाने साफ़ नहीं थे। वे खाली रहेंगे।` : `${blank} boxes were not clear. They stay empty.`}</p> : null}
        <Check on={replace} onChange={setReplace} label={t("If the app already has that day, change it to this page", "ऐप में वह दिन पहले से हो तो इस पन्ने जैसा कर दें")} />
        <Btn className="mt-1 w-full" disabled={busy || !ready.length || new Set(days).size !== days.length} onClick={() => void run(async () => {
          const done = await saveSheet({ data: { schoolId: school!.id, classLabel, month, days, replace, rows: ready.map((row) => ({ learnerId: row.learnerId, marks: row.marks })) } });
          await qc.invalidateQueries({ queryKey: ["ws"] });
          toast.success(hi ? `${done.saved} हाज़िरी सहेजी।${done.kept ? ` ${done.kept} पहले जैसी रहीं।` : ""}` : `${done.saved} marks saved.${done.kept ? ` ${done.kept} were left as they were.` : ""}`);
          onDone();
        })}><CheckCircle2 aria-hidden className="h-5 w-5" />{hi ? `${ready.length} बच्चों की हाज़िरी सहेजें` : `Save attendance of ${ready.length} children`}</Btn>
      </Card>
    </>
  );
}

function CheckMarks({ page, classLabel, section, onDone }: { page: Marks; classLabel: string; section: string; onDone: () => void }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const { busy, run } = useBusy();
  const kids = useClass(classLabel, section);
  const [rows, setRows] = useState(page.rows);
  const [subjects, setSubjects] = useState(page.subjects);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("term");
  const used = new Set(rows.map((row) => row.learnerId).filter(Boolean));
  const ready = rows.filter((row) => row.learnerId);
  const over = ready.some((row) => row.marks.some((mark, at) => mark != null && mark > (subjects[at]?.max ?? 0)));
  const set = (at: number, part: Partial<Marks["rows"][number]>) => setRows((old) => old.map((row, index) => (index === at ? { ...row, ...part } : row)));
  if (!subjects.length) return <Empty action={<Btn onClick={onDone}>{t("Try another photo", "दूसरी फ़ोटो लें")}</Btn>}>{t("No subject was read.", "कोई विषय नहीं पढ़ा गया।")}</Empty>;
  return (
    <>
      <Card className="mb-3">
        <div className="grid grid-cols-2 gap-2"><Field label={t("Exam name", "परीक्षा का नाम")} value={title} placeholder={t("Half yearly", "अर्धवार्षिक")} onChange={(event) => setTitle(event.target.value)} /><Pick label={t("Type", "प्रकार")} value={kind} onChange={setKind} items={[["unit", t("Unit test", "इकाई परीक्षा")], ["term", t("Term exam", "सत्र परीक्षा")], ["final", t("Final exam", "वार्षिक परीक्षा")]]} /></div>
        <p className="mt-3 mb-1 font-medium">{t("Subjects and full marks", "विषय और पूर्णांक")}</p>
        {subjects.map((subject, at) => <div key={at} className="mb-1.5 grid grid-cols-[1fr_5rem] gap-2"><input aria-label={t("Subject", "विषय")} className={`${box} border-line`} value={subject.name} onChange={(event) => setSubjects((old) => old.map((item, n) => (n === at ? { ...item, name: event.target.value } : item)))} /><input aria-label={t("Full marks", "पूर्णांक")} inputMode="numeric" className={`${box} border-line text-center`} value={subject.max || ""} onChange={(event) => setSubjects((old) => old.map((item, n) => (n === at ? { ...item, max: Number(event.target.value.replace(/\D/g, "")) || 0 } : item)))} /></div>)}
      </Card>
      {rows.map((row, at) => (
        <Card key={at} className="mb-2 p-3!">
          <Who row={row} kids={kids} used={used} onPick={(learnerId) => set(at, { learnerId, sure: true })} />
          <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5">{subjects.map((subject, n) => { const mark = row.marks[n]; const wrong = mark != null && mark > subject.max; return <label key={n} className="min-w-0 text-sm"><span className="block truncate text-muted">{tr(subject.name)}</span><input inputMode="numeric" className={`${box} text-center font-semibold ${wrong ? "border-berry text-berry" : mark == null ? "border-dashed border-line" : "border-line"}`} value={mark ?? ""} onChange={(event) => { const value = event.target.value.replace(/\D/g, ""); set(at, { marks: row.marks.map((item, index) => (index === n ? (value ? Number(value) : null) : item)) }); }} /></label>; })}</div>
        </Card>
      ))}
      <Card className="sticky bottom-20 z-10 border border-line md:bottom-4">
        <Btn className="w-full" disabled={busy || !ready.length || title.trim().length < 2 || over || subjects.some((subject) => !subject.name.trim() || !subject.max)} onClick={() => void run(async () => {
          const done = await saveMarkSheet({ data: { schoolId: school!.id, classLabel, title, kind, subjects, rows: ready.map((row) => ({ learnerId: row.learnerId, marks: row.marks })) } });
          await qc.invalidateQueries({ queryKey: ["ws"] });
          toast.success(hi ? `${done.saved} अंक सहेजे। “अंक” में देखें।` : `${done.saved} marks saved. See them under Marks.`);
          onDone();
        })}>{!title.trim() ? t("Write the exam name first", "पहले परीक्षा का नाम लिखें") : hi ? `${ready.length} बच्चों के अंक सहेजें` : `Save marks of ${ready.length} children`}</Btn>
      </Card>
    </>
  );
}
