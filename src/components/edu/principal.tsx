import { useQueryClient } from "@tanstack/react-query";
import { ChartPie, ClipboardList, IdCard, Images, Landmark, type LucideIcon, NotebookText, Phone, Share2, Video } from "lucide-react";
import { useState } from "react";
import { absenceNote, absenceReport, batchDesk, principalHome, promotePreview, promoteSchool, removeBatch, saveBatch, setBatchMember, undoPromotion } from "@/lib/edubharat/power-api";
import { classSort, percent, weekday } from "@/lib/edubharat/power";
import { whatsAppLink } from "@/lib/edubharat/office";
import { markBulk } from "@/lib/edubharat/office-api";
import { Badge, Btn, Card, Check, Empty, Field, Fold, IconTile, Monogram, PageTitle, rupees, SectionTitle, shortDay, Stat, Tabs, Waiting } from "./bits";
import { ChildSheet } from "./insight";
import { hueOf } from "./nav";
import { useCampus } from "./provider";
import { fail, useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

/** Shortcuts drawn like a phone's own app icons: one colour, one picture and one or two words each. */
export function Tiles({ items }: { items: { id: string; label: string; icon: LucideIcon; note?: string }[] }) {
  const { setSection } = useCampus();
  return (
    <div className="my-3 grid grid-cols-4 gap-x-1 gap-y-3 rounded-card bg-surface px-2 py-4 shadow-lift lg:grid-cols-8">
      {items.map(({ id, label, icon, note }) => (
        <button key={id} type="button" onClick={() => setSection(id)} className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl text-center transition active:scale-[0.94]">
          <IconTile icon={icon} hue={hueOf(id)} className="h-14 w-14 rounded-[1.1rem]" />
          <span className="text-[0.85rem] leading-[1.2] font-medium break-words">{label}{note ? <span className="block text-muted">{note}</span> : null}</span>
        </button>
      ))}
    </div>
  );
}

/** The principal's first look: what is waiting for a yes, the money, the shortcuts, then the day's attendance. */
export function PrincipalHome() {
  const { school, setSection, ws } = useCampus();
  const { hi, t } = useT();
  const off = ws.offFeatures ?? [];
  const [who, setWho] = useState("");
  const { data, error, reload } = useLoad(`home-${school?.id}`, () => principalHome({ data: { schoolId: school!.id } }));
  if (error) return <Empty action={<Btn kind="line" onClick={() => void reload()}>{t("Try again", "फिर कोशिश करें")}</Btn>}>{error}</Empty>;
  if (!data) return <Waiting label={tr("Opening today's school")} />;
  const rate = percent(data.present + data.late, data.marked);
  const unmarked = data.classes.filter((row) => row.total && !row.marked);
  const waiting = [
    [data.claims, t("fee payments to check", "फीस भुगतान जाँचें"), "fees"], [data.leaves, t("student leave notes", "विद्यार्थी की छुट्टी"), "leave"],
    [data.admissions, t("new admission forms", "नए प्रवेश फ़ॉर्म"), "admit"], [data.staffLeave, t("staff leave requests", "स्टाफ़ की छुट्टी"), "ops"],
  ].filter(([n]) => Number(n) > 0) as [number, string, string][];
  return (
    <div>
      {waiting.length ? (
        <div className="mb-3 rounded-card bg-navy px-4 text-white">
          {waiting.map(([n, label, section]) => (
            <button key={section} type="button" onClick={() => setSection(section)} className="flex min-h-14 w-full items-center gap-3 border-b border-white/20 text-left last:border-0">
              <span className="grid h-8 min-w-8 place-items-center rounded-lg bg-yellow px-1.5 font-bold text-[#17224d] tabular-nums">{n}</span>
              <span className="flex-1 font-semibold">{label}</span>
              <span className="text-sm text-white/85">{t("Open", "खोलें")}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Stat label={t("Fees this month", "इस महीने की फीस")} value={rupees(data.feeMonth)} tone="green" onClick={() => setSection("fees")} />
        <Stat label={data.feeLate ? (hi ? `बाक़ी, ${data.feeLate} की तारीख़ निकल गई` : `Due, ${data.feeLate} past the date`) : t("Fees due", "बाक़ी फीस")} value={rupees(data.feeDue)} tone={data.feeDue ? "yellow" : "plain"} onClick={() => setSection("fees")} />
      </div>

      <Tiles items={[
        { id: "insights", label: t("School in numbers", "पूरा हाल"), icon: ChartPie, off: false },
        { id: "social", label: t("Social media", "सोशल मीडिया"), icon: Share2, off: false },
        { id: "live", label: t("Live classes", "लाइव कक्षा"), note: data.live ? (hi ? `आज ${data.live}` : `${data.live} today`) : undefined, icon: Video, off: off.includes("live") },
        { id: "qpaper", label: t("Question paper", "प्रश्न पत्र"), icon: NotebookText, off: off.includes("papers") },
        { id: "exams", label: t("Report cards", "रिपोर्ट कार्ड"), icon: ClipboardList, off: false },
        { id: "cards", label: t("ID cards", "पहचान पत्र"), icon: IdCard, off: false },
        { id: "gov", label: t("Government data", "सरकारी डेटा"), icon: Landmark, off: false },
        { id: "photos", label: t("School photos", "स्कूल की तस्वीरें"), icon: Images, off: off.includes("photos") },
      ].filter((item) => !item.off)} />

      <Card>
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg">{t("Attendance today", "आज की हाज़िरी")}</h2>
            <p className="text-sm text-muted tabular-nums">{hi ? `${data.students} में से ${data.marked} की हाज़िरी लगी` : `${data.marked} of ${data.students} marked`}</p>
          </div>
          <p className="text-[2.6rem] leading-none font-bold text-green tabular-nums">{data.marked ? `${rate}%` : "–"}</p>
        </div>
        {data.trend.length > 1 ? (
          <div className="mt-3 flex h-20 items-end gap-1.5" role="img" aria-label={data.trend.map((row) => `${shortDay(row.day, hi)}: ${row.percent}%`).join(", ")}>
            {data.trend.map((row, index) => (
              <span key={row.day} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center">
                <span className={`block rounded-t-[4px] ${index === data.trend.length - 1 ? "bg-green" : "bg-green/35"}`} style={{ height: `${Math.max(4, row.percent * 0.72)}%` }} />
                <span className="mt-0.5 text-[0.7rem] leading-tight text-muted tabular-nums">{Number(row.day.slice(8))}</span>
              </span>
            ))}
          </div>
        ) : null}
        <div className="mt-3 grid gap-2">
          {data.classes.map((row) => (
            <div key={row.label} className="flex items-center gap-3 text-sm">
              <span className="w-16 shrink-0 font-medium">{hi ? `कक्षा ${row.label}` : `Class ${row.label}`}</span>
              <span className="flex h-3.5 min-w-0 flex-1 gap-[2px] overflow-hidden rounded-[4px] bg-sunk" aria-hidden>
                {([["present", "bg-green"], ["late", "bg-yellow"], ["absent", "bg-[#c0273a]"]] as const).map(([key, ink]) => (row[key] ? <span key={key} className={ink} style={{ width: `${(row[key] / row.total) * 100}%` }} /> : null))}
              </span>
              <span className="w-16 shrink-0 text-right text-muted tabular-nums">{row.marked ? `${row.present + row.late}/${row.total}` : t("Not taken", "बाक़ी")}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-muted">
          {([["bg-green", t("Present", "उपस्थित")], ["bg-yellow", t("Late", "देर से")], ["bg-[#c0273a]", t("Absent", "अनुपस्थित")]] as const).map(([ink, label]) => <span key={label} className="inline-flex items-center gap-1.5"><span className={`h-3 w-3 rounded-[4px] ${ink}`} />{label}</span>)}
        </p>
        {unmarked.length && data.hour >= 9 ? <p className="mt-3 rounded-xl bg-yellow-tint p-3 text-sm">{t("No attendance yet from class", "इन कक्षाओं की हाज़िरी नहीं आई:")} {unmarked.map((row) => row.label).join(", ")}</p> : null}
      </Card>

      <SectionTitle title={t("Most absent in 30 days", "30 दिन में सबसे ज़्यादा अनुपस्थित")}><Btn kind="ghost" onClick={() => setSection("absence")}>{t("See all", "सब देखें")}</Btn></SectionTitle>
      {data.top.length ? (
        <Card>
          {data.top.map((row) => (
            <button key={row.id} type="button" onClick={() => setWho(row.id)} className="flex w-full items-center gap-3 border-b border-line py-2.5 text-left first:pt-0 last:border-0 last:pb-0">
              <Monogram name={row.name} />
              <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.name}</span><span className="text-sm text-muted">{hi ? "कक्षा" : "Class"} {row.classLabel} {row.section}</span></span>
              <Badge tone="red">{hi ? `${row.marked} में ${row.absent} दिन` : `${row.absent} of ${row.marked} days`}</Badge>
            </button>
          ))}
        </Card>
      ) : <Empty>{t("Nobody has been absent in this time.", "इस दौरान कोई अनुपस्थित नहीं रहा।")}</Empty>}

      <ChildSheet id={who} onClose={() => setWho("")} />
      {data.birthdays.length ? <p className="mt-3 rounded-card bg-blue-tint p-4">{t("Birthday today:", "आज जन्मदिन:")} <strong>{data.birthdays.map((row) => `${row.name} (${row.classLabel})`).join(", ")}</strong></p> : null}
    </div>
  );
}

export function AbsenceDesk() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const [days, setDays] = useState("30");
  const [klass, setKlass] = useState("");
  const [note, setNote] = useState<Awaited<ReturnType<typeof absenceNote>> | null>(null);
  const { busy, run } = useBusy();
  const [who, setWho] = useState("");
  const schoolId = school?.id ?? "";
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const { data, error } = useLoad(`${schoolId}-${days}-${klass}`, () => absenceReport({ data: { schoolId, days: Number(days), classLabel: klass } }));
  const rows = data?.students.filter((row) => row.absent > 0) ?? [];
  const worst = Math.max(1, ...rows.map((row) => row.absent));
  const phoneOf = (id: string) => ws.learners.find((row) => row.id === id)?.guardianPhone ?? "";
  return (
    <div>
      <PageTitle title={t("Who is absent most", "सबसे ज़्यादा कौन अनुपस्थित")} />
      <ChildSheet id={who} onClose={() => setWho("")} />
      <Tabs items={[["7", t("7 days", "7 दिन")], ["30", t("30 days", "30 दिन")], ["90", t("3 months", "3 महीने")], ["365", t("1 year", "1 साल")]]} value={days} onChange={(value) => { setDays(value); setNote(null); }} />
      <Tabs items={[["", t("All classes", "सब कक्षाएँ")] as const, ...labels.map((label) => [label, hi ? `कक्षा ${label}` : `Class ${label}`] as const)]} value={klass} onChange={(value) => { setKlass(value); setNote(null); }} />
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Counting attendance")} /> : !data.marked ? <Empty>{t("No attendance is saved for this time.", "इस समय की कोई हाज़िरी दर्ज नहीं है।")}</Empty> : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Stat label={t("Absent marks", "अनुपस्थिति")} value={data.absent} tone="red" />
            <Stat label={t("Absence", "दर")} value={`${percent(data.absent, data.marked)}%`} />
            <Stat label={t("3+ days in a row", "लगातार 3+ दिन")} value={rows.filter((row) => row.streak >= 3).length} tone="yellow" />
          </div>
          <Card className="mt-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg">{t("What to do about it", "अब क्या करें")}</h2>
              <Btn disabled={busy} onClick={() => void run(async () => setNote(await absenceNote({ data: { schoolId, days: Number(days), classLabel: klass, lang: hi ? "hi" : "en" } })))}>{busy ? t("Reading…", "पढ़ रहा है…") : t("Ask AI", "एआई से पूछें")}</Btn>
            </div>
            {note ? (
              <div role="status" className="mt-3 space-y-3">
                <p className="whitespace-pre-line">{note.facts}</p>
                {note.advice ? <p className="rounded-xl bg-blue-tint p-3 whitespace-pre-line">{note.advice}</p> : <p className="text-sm text-muted">{t("This is from your register. AI advice did not come:", "यह आपके रजिस्टर से है। एआई की सलाह नहीं आई:")} {"why" in note ? note.why : ""}</p>}
              </div>
            ) : <p className="mt-1 text-sm text-muted">{t("AI reads the numbers without any child's name and suggests what to do this week.", "एआई बिना नाम के सिर्फ़ गिनती पढ़ता है और इस हफ़्ते के काम बताता है।")}</p>}
          </Card>
          <SectionTitle title={t("Students", "विद्यार्थी")} />
          <Card>
            {rows.map((row, index) => {
              const link = whatsAppLink(phoneOf(row.id), hi ? `${school?.name}: ${row.name} पिछले ${data.days} दिन में ${row.absent} दिन स्कूल नहीं आए। कृपया स्कूल से बात करें।` : `${school?.name}: ${row.name} was absent on ${row.absent} days in the last ${data.days} days. Please speak to the school.`);
              return (
                <div key={row.id} className="border-b border-line py-3 first:pt-0 last:border-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <span className="w-6 shrink-0 text-center font-bold text-muted tabular-nums">{index + 1}</span>
                    <button type="button" onClick={() => setWho(row.id)} className="min-w-0 flex-1 text-left">
                      <span className="block leading-tight font-semibold text-blue">{row.name}</span>
                      <span className="text-sm text-muted">{hi ? "कक्षा" : "Class"} {row.classLabel} {row.section}{row.streak >= 2 ? (hi ? `, लगातार ${row.streak} दिन` : `, ${row.streak} days in a row`) : ""}</span>
                    </button>
                    <span className="text-right leading-tight"><strong className="block text-lg tabular-nums">{row.absent}</strong><span className="text-sm text-muted tabular-nums">{percent(row.absent, row.marked)}%</span></span>
                    {phoneOf(row.id) ? <a aria-label={tr("Call {0}'s family", row.name)} href={`tel:${phoneOf(row.id)}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-mint text-green"><Phone className="h-5 w-5" /></a> : null}
                  </div>
                  <span aria-hidden className="mt-2 ml-9 block h-2 rounded-[4px] bg-[#c0273a]" style={{ width: `calc((100% - 2.25rem) * ${row.absent / worst})` }} />
                  {link ? <a className="ml-9 inline-flex min-h-11 items-center text-sm font-semibold text-blue" href={link} target="_blank" rel="noreferrer">{t("Message on WhatsApp", "व्हाट्सऐप पर लिखें")}</a> : null}
                </div>
              );
            })}
            {!rows.length ? <p className="text-sm text-muted">{t("Nobody was absent in this time.", "इस दौरान कोई अनुपस्थित नहीं रहा।")}</p> : null}
          </Card>
          <Rates title={t("By class", "कक्षा के हिसाब से")} rows={data.classes.map((row) => ({ name: hi ? `कक्षा ${row.label}` : `Class ${row.label}`, ...row }))} />
          <Rates title={t("By day of the week", "हफ़्ते के दिन के हिसाब से")} rows={data.weekdays.map((row) => ({ name: weekday(row.day, hi), ...row }))} />
        </>
      )}
    </div>
  );
}

function Rates({ title, rows }: { title: string; rows: { name: string; marked: number; absent: number }[] }) {
  const top = Math.max(1, ...rows.map((row) => percent(row.absent, row.marked)));
  return (
    <Card className="mt-3">
      <h2 className="text-lg">{title}</h2>
      {rows.map((row) => (
        <div key={row.name} className="mt-2 flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0">{row.name}</span>
          <span className="min-w-0 flex-1"><span aria-hidden className="block h-3 rounded-[4px] bg-[#c0273a]" style={{ width: `${Math.max(1, (percent(row.absent, row.marked) / top) * 100)}%` }} /></span>
          <span className="w-10 shrink-0 text-right font-semibold tabular-nums">{percent(row.absent, row.marked)}%</span>
        </div>
      ))}
    </Card>
  );
}

export function SessionDesk() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const schoolId = school?.id ?? "";
  const [hold, setHold] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const [sure, setSure] = useState(false);
  const { data, error, reload } = useLoad(schoolId, () => promotePreview({ data: { schoolId } }));
  const { busy, run } = useBusy();
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Opening the session")} />;
  const done = async (message: string) => { toast.success(message); setHold([]); setSure(false); await reload(); await qc.invalidateQueries({ queryKey: ["ws"] }); };
  const matches = find.trim() ? ws.learners.filter((row) => row.schoolId === schoolId && row.name.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 8) : [];
  return (
    <div>
      <PageTitle title={t("New session", "नया सत्र")} eyebrow={`${data.year} → ${data.next}`} />
      <Card>
        <p>{t("Every class moves up by one, all together. Fees, marks and attendance stay with each child.", "सब कक्षाएँ एक साथ एक ऊपर जाएँगी। हर बच्चे की फीस, अंक और हाज़िरी उसी के साथ रहेंगे।")}</p>
        {data.classes.map((row) => (
          <p key={row.from} className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-2">
            <span className="font-semibold">{row.from} {row.to ? `→ ${row.to}` : ""}</span>
            <span className="text-sm text-muted">{row.to ? (hi ? `${row.n} विद्यार्थी` : `${row.n} ${row.n === 1 ? "student" : "students"}`) : t("stay here, give transfer certificates", "यहीं रहेंगे, टीसी दें")}</span>
          </p>
        ))}
      </Card>
      <Card className="mt-3">
        <h2 className="text-lg">{t("Keep back in the same class", "इसी कक्षा में रोकें")}</h2>
        <Field label={t("Find a student", "विद्यार्थी खोजें")} value={find} onChange={(event) => setFind(event.target.value)} />
        <div className="mt-2 flex flex-wrap gap-2">
          {matches.filter((row) => !hold.includes(row.id)).map((row) => <Btn key={row.id} kind="line" onClick={() => { setHold([...hold, row.id]); setFind(""); }}>{row.name} {row.classLabel}</Btn>)}
          {hold.map((id) => { const row = ws.learners.find((item) => item.id === id); return <Btn key={id} kind="line" className="border-berry text-berry" onClick={() => setHold(hold.filter((item) => item !== id))}>{row?.name} {row?.classLabel} ✕</Btn>; })}
        </div>
      </Card>
      <Card className="mt-3">
        <Check on={sure} onChange={setSure} label={t(`Results are final. Move the school to ${data.next}.`, `परिणाम पक्के हैं। स्कूल को ${data.next} में ले जाएँ।`)} />
        <Btn className="mt-2 w-full" disabled={!sure || busy} onClick={() => void run(async () => { const result = await promoteSchool({ data: { schoolId, hold } }); await done(hi ? `${result.moved} विद्यार्थी अगली कक्षा में गए।` : `${result.moved} students moved up.`); })}>{t("Start the new session", "नया सत्र शुरू करें")}</Btn>
        {data.undo ? <Btn className="mt-2 w-full" kind="line" disabled={busy} onClick={() => { if (window.confirm(t("Put every child back in the old class?", "सब बच्चों को पुरानी कक्षा में वापस करें?"))) void run(async () => { const result = await undoPromotion({ data: { schoolId, id: data.undo!.id } }); await done(hi ? `${result.moved} विद्यार्थी वापस आए।` : `${result.moved} students put back.`); }); }}>{t(`Take back ${data.undo.title}`, `${data.undo.title} वापस लें`)}</Btn> : null}
      </Card>
    </div>
  );
}

export function BatchDesk() {
  const { ws, school } = useCampus();
  const { t } = useT();
  const qc = useQueryClient();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(schoolId, () => batchDesk({ data: { schoolId } }));
  const { busy, run } = useBusy();
  const [find, setFind] = useState("");
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Opening the batches")} />;
  const matches = find.trim() ? ws.learners.filter((row) => row.schoolId === schoolId && row.name.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 8) : [];
  return (
    <div>
      <PageTitle title={t("Batches", "बैच")} eyebrow={t("For coaching, extra classes and hobby groups", "कोचिंग, अतिरिक्त कक्षा और शौक के लिए")} />
      {data.office ? (
        <Fold title={t("Make a batch", "बैच बनाएँ")} open={!data.batches.length}>
          <form className="grid grid-cols-2 gap-2" onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const at = (name: string) => String(new FormData(form).get(name) ?? "");
            void run(async () => { await saveBatch({ data: { schoolId, name: at("name"), subject: at("subject"), timing: at("timing"), teacher: at("teacher"), rupees: Number(at("rupees")) || 0 } }); form.reset(); await reload(); });
          }}>
            <div className="col-span-2"><Field label={t("Name", "नाम")} name="name" required placeholder={tr("NEET morning")} /></div>
            <Field label={t("Subject", "विषय")} name="subject" />
            <Field label={t("Time", "समय")} name="timing" placeholder={tr("7:00 to 8:30")} />
            <Field label={t("Teacher", "शिक्षक")} name="teacher" />
            <Field label={t("Monthly fee, ₹", "मासिक फीस, ₹")} name="rupees" inputMode="numeric" />
            <Btn className="col-span-2" disabled={busy}>{t("Save batch", "बैच सेव करें")}</Btn>
          </form>
        </Fold>
      ) : null}
      {data.batches.map((row) => (
        <Fold key={row.id} title={row.name} hint={[row.subject, row.timing, row.teacher, `${row.members.length} ${t("students", "विद्यार्थी")}`].filter(Boolean).join(", ")}>
          {row.members.length ? <Btn className="mb-2 w-full" kind="line" disabled={busy} onClick={() => void run(async () => { await markBulk({ data: { schoolId, learnerIds: row.members.map((item) => item.id), status: "present" } }); await qc.invalidateQueries({ queryKey: ["ws"] }); toast.success(t("The whole batch is marked present.", "पूरा बैच उपस्थित लगा।")); })}>{t("Mark the whole batch present", "पूरा बैच उपस्थित करें")}</Btn> : null}
          {row.members.map((item) => (
            <p key={item.id} className="flex min-h-11 items-center justify-between gap-3 border-b border-line">
              <span>{item.name} <span className="text-sm text-muted">{item.classLabel}</span></span>
              {data.office ? <Btn kind="ghost" onClick={() => void setBatchMember({ data: { schoolId, batchId: row.id, learnerId: item.id, on: false } }).then(reload).catch(fail)}>{t("Take out", "हटाएँ")}</Btn> : null}
            </p>
          ))}
          {data.office ? (
            <>
              <div className="mt-2"><Field label={t("Add a student", "विद्यार्थी जोड़ें")} value={find} onChange={(event) => setFind(event.target.value)} placeholder={t("Type a name", "नाम लिखें")} /></div>
              <div className="mt-2 flex flex-wrap gap-2">
                {matches.filter((item) => !row.members.some((member) => member.id === item.id)).map((item) => <Btn key={item.id} kind="line" onClick={() => void setBatchMember({ data: { schoolId, batchId: row.id, learnerId: item.id, on: true } }).then(() => { setFind(""); return reload(); }).catch(fail)}>{item.name} {item.classLabel}</Btn>)}
              </div>
              <p className="mt-3 flex items-center justify-between gap-3 text-sm text-muted">
                <span>{row.feePaise ? `${rupees(row.feePaise)} ${t("a month. Make the fee under Fees.", "महीना। फीस, फीस वाले पेज से बनाएँ।")}` : ""}</span>
                <Btn kind="ghost" className="text-berry" onClick={() => { if (window.confirm(t(`Remove ${row.name}? The students stay in the school.`, `${row.name} हटाएँ? विद्यार्थी स्कूल में रहेंगे।`))) void removeBatch({ data: { schoolId, batchId: row.id } }).then(reload).catch(fail); }}>{t("Remove batch", "बैच हटाएँ")}</Btn>
              </p>
            </>
          ) : null}
        </Fold>
      ))}
      {!data.batches.length && !data.office ? <Empty>{t("The office has not made a batch yet.", "दफ़्तर ने अभी बैच नहीं बनाया।")}</Empty> : null}
    </div>
  );
}

