import { useQueryClient } from "@tanstack/react-query";
import { FileText, Phone } from "lucide-react";
import { useState } from "react";
import { PAPER_KINDS, type PaperKind } from "@/lib/edubharat/journey";
import { admissionDesk, admissionPaper, decideAdmission, saveAdmissionSettings, saveEnquiry } from "@/lib/edubharat/journey-api";
import { whatsAppLink } from "@/lib/edubharat/office";
import { CLASS_ORDER } from "@/lib/edubharat/power";
import { Area, Badge, Btn, Card, Empty, Field, PageTitle, Pick, shortDay, Stat, Tabs, Waiting, type Tone } from "./bits";
import { useCampus } from "./provider";
import { Sheet } from "./sheet";
import { useBusy, useLoad, useT } from "./use-load";
import { toast } from "./words";

type Desk = Awaited<ReturnType<typeof admissionDesk>>;
type Form = Desk["forms"][number];
type Ask = Desk["enquiries"][number];

const formState: Record<string, [Tone, string, string]> = {
  new: ["blue", "New", "नया"], pending: ["yellow", "Checking", "जाँच में"], documents: ["yellow", "Papers needed", "काग़ज़ चाहिए"], waiting: ["plain", "Waiting list", "प्रतीक्षा में"], approved: ["green", "Admitted", "प्रवेश हुआ"], rejected: ["red", "Refused", "मना किया"],
};
const askState: Record<string, [Tone, string, string]> = { new: ["blue", "New", "नया"], call: ["yellow", "Call again", "फिर फ़ोन करें"], visit: ["yellow", "Will visit", "स्कूल आएँगे"], form: ["green", "Filled the form", "फ़ॉर्म भरा"], lost: ["plain", "Not coming", "नहीं आएँगे"] };
const klass = (hi: boolean, label: string) => (/^\d/.test(label) ? (hi ? `कक्षा ${label}` : `Class ${label}`) : label);

/** From "how much is the fee?" to the child's name in the register, on one page. */
export function AdmissionsDesk() {
  const { school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(schoolId, () => admissionDesk({ data: { schoolId } }));
  const [tab, setTab] = useState<"forms" | "asked" | "rules">("forms");
  if (error) return <Empty action={<Btn kind="line" onClick={() => void reload()}>{t("Try again", "फिर कोशिश करें")}</Btn>}>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening admissions", "प्रवेश खुल रहे हैं")} />;
  const link = `${location.origin}/admit?org=${data.org.replace(/\D/g, "")}`;
  const due = data.enquiries.filter((row) => !["form", "lost"].includes(row.status) && row.follow && row.follow <= data.today).length;
  return (
    <div>
      <PageTitle title={t("Admissions", "प्रवेश")} />
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label={t("Asked this year", "इस साल पूछा")} value={data.sums.asked} tone="blue" />
        <Stat label={t("Forms", "फ़ॉर्म")} value={data.sums.forms} />
        <Stat label={data.sums.forms ? (hi ? `प्रवेश, ${Math.round((data.sums.admitted / data.sums.forms) * 100)}%` : `Admitted, ${Math.round((data.sums.admitted / data.sums.forms) * 100)}%`) : t("Admitted", "प्रवेश")} value={data.sums.admitted} tone="green" />
      </div>
      <Tabs items={[["forms", `${t("Forms", "फ़ॉर्म")} ${data.forms.filter((row) => row.status === "new").length || ""}`.trim()], ["asked", `${t("Enquiries", "पूछताछ")} ${due || ""}`.trim()], ["rules", t("Dates, seats, fee", "तारीख़, सीट, फीस")]]} value={tab} onChange={setTab} />
      {tab === "forms" ? (
        <>
          <Card className="mb-3">
            <p className="font-semibold">{t("Your school's own admission form", "आपके स्कूल का अपना प्रवेश फ़ॉर्म")}</p>
            <p className="text-sm break-all text-muted">{link}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <a className="inline-flex min-h-11 items-center rounded-xl bg-green px-4 font-semibold text-green-ink" href={`https://wa.me/?text=${encodeURIComponent(hi ? `${school?.name} में प्रवेश शुरू हैं। फ़ॉर्म यहाँ भरें: ${link}` : `Admissions are open at ${school?.name}. Fill the form here: ${link}`)}`} target="_blank" rel="noreferrer">{t("Share on WhatsApp", "व्हाट्सऐप पर भेजें")}</a>
              <Btn kind="line" onClick={() => void navigator.clipboard.writeText(link).then(() => toast.success(t("Copied.", "कॉपी हो गया।")))}>{t("Copy", "कॉपी करें")}</Btn>
            </div>
          </Card>
          {data.forms.map((form) => <FormCard key={form.id} form={form} schoolId={schoolId} org={data.org} onDone={reload} />)}
          {!data.forms.length ? <Empty>{t("No form yet. Share the link above with parents.", "अभी कोई फ़ॉर्म नहीं। ऊपर वाला लिंक अभिभावकों को भेजें।")}</Empty> : null}
        </>
      ) : tab === "asked" ? <Enquiries rows={data.enquiries} today={data.today} schoolId={schoolId} link={link} onDone={reload} /> : <Rules settings={data.settings} schoolId={schoolId} onDone={reload} />}
    </div>
  );
}

function FormCard({ form, schoolId, org, onDone }: { form: Form; schoolId: string; org: string; onDone: () => Promise<void> }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const { busy, run } = useBusy();
  // It stays open after the yes, because the register number is what the office reads next.
  const [shown, setShown] = useState(form.status === "new");
  const [section, setSection] = useState("A");
  const [reply, setReply] = useState(form.reply);
  const [paper, setPaper] = useState<{ title: string; image: string } | null>(null);
  const [tone, en, hindi] = formState[form.status] ?? ["plain", form.status, form.status];
  const paperName = (kind: string) => PAPER_KINDS[kind as PaperKind]?.[hi ? 1 : 0] ?? kind;
  const decide = (status: string) => run(async () => { await decideAdmission({ data: { schoolId, id: form.id, status, section, reply } }); await onDone(); if (status === "approved") await qc.invalidateQueries({ queryKey: ["ws"] }); });
  const slip = hi
    ? `${school?.name}\n${form.name} का प्रवेश हो गया।\nलॉगिन: ${location.origin}/login?org=${org.replace(/\D/g, "")}\nOrganization ID: ${org}\nरजिस्टर नंबर: ${form.register}\nपहली बार कक्षा, रजिस्टर नंबर और जन्म तिथि डालें।`
    : `${school?.name}\n${form.name}'s admission is done.\nLogin: ${location.origin}/login?org=${org.replace(/\D/g, "")}\nOrganization ID: ${org}\nRegister number: ${form.register}\nThe first time, enter the class, register number and birth date.`;
  const wa = whatsAppLink(form.phone, slip);
  const facts = [[t("Father", "पिता"), form.father], [t("Mother", "माता"), form.mother], [t("Mobile", "मोबाइल"), form.phone], [t("Birth date", "जन्म तिथि"), form.dob], [t("Address", "पता"), form.address], [t("Old school", "पुराना स्कूल"), [form.oldSchool, form.oldClass].filter(Boolean).join(", ")]].filter(([, value]) => value);
  return (
    <details className="group mb-3 rounded-card bg-surface shadow-lift" open={shown} onToggle={(event) => setShown(event.currentTarget.open)}>
      <summary className="flex min-h-16 items-center gap-3 px-4 py-2.5">
        <span className="min-w-0 flex-1"><span className="block text-lg leading-tight font-semibold">{form.name}</span><span className="block text-sm text-muted">{klass(hi, form.classLabel)}, {form.number}, {shortDay(form.at, hi)}</span></span>
        <Badge tone={tone}>{t(en, hindi)}</Badge>
      </summary>
      <div className="border-t border-line px-4 pt-3 pb-4">
        <dl className="grid gap-1">{facts.map(([name, value]) => <div key={name} className="flex gap-3"><dt className="w-24 shrink-0 text-muted">{name}</dt><dd className="min-w-0 font-medium break-words">{value}</dd></div>)}</dl>
        {form.papers.length ? <div className="mt-3 flex flex-wrap gap-2">{form.papers.map((item) => <Btn key={item.id} kind="line" disabled={busy} onClick={() => void run(async () => setPaper({ title: paperName(item.kind), image: (await admissionPaper({ data: { schoolId, id: item.id } })).image }))}><FileText aria-hidden className="h-4.5 w-4.5" />{paperName(item.kind)}</Btn>)}</div> : null}
        {form.learnerId ? (
          form.register ? <div className="mt-3 rounded-xl bg-mint p-3"><p>{t("Register number", "रजिस्टर नंबर")}: <strong className="text-lg">{form.register}</strong></p><p className="text-sm">{t("The student signs in with it and the birth date.", "विद्यार्थी इससे और जन्म तिथि से लॉगिन करेगा।")}</p>{wa ? <a className="inline-flex min-h-11 items-center font-semibold text-green" href={wa} target="_blank" rel="noreferrer">{t("Tell the parent on WhatsApp", "अभिभावक को व्हाट्सऐप पर बताएँ")}</a> : null}</div> : <p className="mt-3 text-muted">{t("This child has left the school.", "यह बच्चा स्कूल छोड़ चुका है।")}</p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-[5rem_1fr] gap-2">
              <Field label={t("Section", "वर्ग")} value={section} maxLength={4} onChange={(event) => setSection(event.target.value.toUpperCase())} />
              <Field label={t("Line for the parent", "अभिभावक को बात")} value={reply} maxLength={300} placeholder={t("Bring the birth certificate", "जन्म प्रमाणपत्र लाएँ")} onChange={(event) => setReply(event.target.value)} />
            </div>
            <Btn className="mt-3 w-full" disabled={busy} onClick={() => void decide("approved")}>{t("Give admission", "प्रवेश दें")}</Btn>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {([["documents", t("Ask for papers", "काग़ज़ माँगें")], ["pending", t("Still checking", "जाँच जारी")], ["waiting", t("Waiting list", "प्रतीक्षा सूची")], ["rejected", t("Refuse", "मना करें")]] as const).map(([status, name]) => <Btn key={status} kind="line" disabled={busy || form.status === status} className={status === "rejected" ? "text-berry" : ""} onClick={() => void decide(status)}>{name}</Btn>)}
            </div>
            <a href={`tel:${form.phone}`} className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-blue"><Phone aria-hidden className="h-4.5 w-4.5" />{t("Call the parent", "अभिभावक को फ़ोन करें")}</a>
          </>
        )}
      </div>
      <Sheet open={Boolean(paper)} onOpenChange={(open) => { if (!open) setPaper(null); }} title={paper?.title ?? ""}>{paper ? <img src={paper.image} alt={paper.title} className="w-full rounded-xl" /> : null}</Sheet>
    </details>
  );
}

const blank = { id: "", child: "", parent: "", phone: "", classLabel: "", source: "", note: "", status: "new", follow: "" };

function Enquiries({ rows, today, schoolId, link, onDone }: { rows: Ask[]; today: string; schoolId: string; link: string; onDone: () => Promise<void> }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const { busy, run } = useBusy();
  const [form, setForm] = useState(blank);
  const [open, setOpen] = useState(!rows.length);
  const sources = [["", t("Not known", "पता नहीं")], ["walk-in", t("Came to school", "स्कूल आए")], ["phone", t("Phone call", "फ़ोन आया")], ["friend", t("Another parent", "दूसरे अभिभावक से")], ["social", t("Social media", "सोशल मीडिया")], ["poster", t("Poster or banner", "पोस्टर या बैनर")]] as const;
  const save = (next: typeof form) => run(async () => { await saveEnquiry({ data: { schoolId, ...next } }); setForm(blank); setOpen(false); await onDone(); });
  return (
    <>
      {!open ? <Btn className="mb-3 w-full" onClick={() => { setForm({ ...blank, follow: today }); setOpen(true); }}>{t("Write a new enquiry", "नई पूछताछ लिखें")}</Btn> : (
        <Card className="mb-3">
          <form className="grid grid-cols-2 gap-2" onSubmit={(event) => { event.preventDefault(); void save(form); }}>
            <Field label={t("Child's name", "बच्चे का नाम")} value={form.child} required onChange={(event) => setForm({ ...form, child: event.target.value })} />
            <Field label={t("Mobile", "मोबाइल")} value={form.phone} required inputMode="tel" onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            <Field label={t("Parent", "अभिभावक")} value={form.parent} onChange={(event) => setForm({ ...form, parent: event.target.value })} />
            <Pick label={t("Class", "कक्षा")} value={form.classLabel} onChange={(classLabel) => setForm({ ...form, classLabel })} items={[["", "–"], ...CLASS_ORDER.map((label) => [label, label] as const)]} />
            <Pick label={t("How did they come?", "कैसे पता चला?")} value={form.source} onChange={(source) => setForm({ ...form, source })} items={sources} />
            <Field label={t("Call again on", "फिर फ़ोन कब")} type="date" value={form.follow} onChange={(event) => setForm({ ...form, follow: event.target.value })} />
            <div className="col-span-2"><Area label={t("What they asked", "क्या पूछा")} value={form.note} maxLength={400} onChange={(event) => setForm({ ...form, note: event.target.value })} /></div>
            <Btn disabled={busy}>{t("Save", "सहेजें")}</Btn><Btn kind="line" onClick={(event) => { event.preventDefault(); setOpen(false); }}>{t("Close", "बंद करें")}</Btn>
          </form>
        </Card>
      )}
      {rows.map((row) => {
        const [tone, en, hindi] = askState[row.status] ?? ["plain", row.status, row.status];
        const late = !["form", "lost"].includes(row.status) && row.follow && row.follow <= today;
        const wa = whatsAppLink(row.phone, hi ? `नमस्ते, ${school?.name} से। ${row.child} के प्रवेश का फ़ॉर्म यहाँ भरें: ${link}` : `Namaste from ${school?.name}. Fill ${row.child}'s admission form here: ${link}`);
        return (
          <Card key={row.id} className="mb-2">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-lg leading-tight font-semibold">{row.child}</p><p className="text-sm text-muted">{[row.classLabel ? klass(hi, row.classLabel) : "", row.parent, row.phone].filter(Boolean).join(", ")}</p></div><Badge tone={late ? "red" : tone}>{late ? t("Call today", "आज फ़ोन करें") : t(en, hindi)}</Badge></div>
            {row.note ? <p className="mt-1.5">{row.note}</p> : null}
            {row.follow && !late ? <p className="mt-1 text-sm text-muted">{t("Call on", "फ़ोन करें")} {shortDay(row.follow, hi)}</p> : null}
            <div className="mt-2 grid grid-cols-3 gap-2">
              <a href={`tel:${row.phone}`} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line font-semibold">{t("Call", "फ़ोन")}</a>
              {wa ? <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line text-center leading-tight font-semibold">{t("Send form", "फ़ॉर्म भेजें")}</a> : <span />}
              <Btn kind="line" className="min-h-11" onClick={() => { setForm({ ...row }); setOpen(true); window.scrollTo(0, 0); }}>{t("Change", "बदलें")}</Btn>
            </div>
            <div className="mt-2"><Pick label={t("What happened", "क्या हुआ")} value={row.status} onChange={(status) => void save({ ...row, status })} items={Object.entries(askState).map(([id, [, a, b]]) => [id, t(a, b)] as const)} /></div>
          </Card>
        );
      })}
    </>
  );
}

function Rules({ settings, schoolId, onDone }: { settings: Desk["settings"]; schoolId: string; onDone: () => Promise<void> }) {
  const { t } = useT();
  const { busy, run } = useBusy();
  const [form, setForm] = useState({ ...settings, seats: String(settings.seats), feeRupees: String(settings.feeRupees) });
  const on = form.classes.split(",");
  return (
    <Card>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t("First date", "पहली तारीख़")} type="date" value={form.openOn} onChange={(event) => setForm({ ...form, openOn: event.target.value })} />
        <Field label={t("Last date", "आख़िरी तारीख़")} type="date" value={form.closeOn} onChange={(event) => setForm({ ...form, closeOn: event.target.value })} />
        <Field label={t("Seats in each class", "हर कक्षा में सीट")} inputMode="numeric" value={form.seats} onChange={(event) => setForm({ ...form, seats: event.target.value })} />
        <Field label={t("Admission fee, ₹", "प्रवेश फीस, ₹")} inputMode="numeric" value={form.feeRupees} onChange={(event) => setForm({ ...form, feeRupees: event.target.value })} />
      </div>
      <p className="mt-3 mb-1.5 font-medium">{t("Classes taking children now", "किन कक्षाओं में प्रवेश है")}</p>
      <div className="flex flex-wrap gap-2">{CLASS_ORDER.map((label) => <button key={label} type="button" aria-pressed={on.includes(label)} onClick={() => setForm({ ...form, classes: (on.includes(label) ? on.filter((item) => item !== label) : [...on, label]).filter(Boolean).join(",") })} className={`min-h-11 min-w-11 rounded-xl border px-3 font-semibold ${on.includes(label) ? "border-green bg-green text-green-ink" : "border-line text-muted"}`}>{label}</button>)}</div>
      <div className="mt-3 grid gap-2">
        <Field label={t("Papers to bring", "कौन से काग़ज़ लाएँ")} value={form.documents} maxLength={300} onChange={(event) => setForm({ ...form, documents: event.target.value })} />
        <Area label={t("A line for parents", "अभिभावकों के लिए बात")} value={form.instructions} maxLength={500} onChange={(event) => setForm({ ...form, instructions: event.target.value })} />
      </div>
      <Btn className="mt-3 w-full" disabled={busy} onClick={() => void run(async () => { await saveAdmissionSettings({ data: { schoolId, ...form, seats: Number(form.seats) || 0, feeRupees: Number(form.feeRupees) || 0 } }); toast.success(t("Saved.", "सहेजा गया।")); await onDone(); })}>{t("Save", "सहेजें")}</Btn>
    </Card>
  );
}
