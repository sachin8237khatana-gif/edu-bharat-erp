import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { dateWords, type CertificateFacts, type CertificateKind } from "@/lib/edubharat/journey";
import { bringBack, certificateDesk, certificateDraft, giveCertificate } from "@/lib/edubharat/journey-api";
import { Btn, Card, Check, Empty, Field, PageTitle, Pick, rupees, shortDay, Tabs, Waiting } from "./bits";
import { FindChild } from "./find-child";
import { useCampus } from "./provider";
import { useBusy, useLoad, useT } from "./use-load";
import { toast } from "./words";

const names: Record<CertificateKind, [string, string]> = {
  tc: ["Transfer certificate", "स्थानांतरण प्रमाणपत्र (टीसी)"], bonafide: ["Bonafide certificate", "अध्ययन प्रमाणपत्र"], character: ["Character certificate", "चरित्र प्रमाणपत्र"], fee: ["Fee certificate", "फीस प्रमाणपत्र"],
};
/** Kept in both languages, so the same certificate prints in either: "Good|अच्छा". */
const reasons = ["Father's transfer|पिता का तबादला", "Joining another school|दूसरे स्कूल में प्रवेश", "Studies here are complete|यहाँ की पढ़ाई पूरी हुई", "Family moved|घर बदल गया", "Family reasons|पारिवारिक कारण"];
const conducts = ["Very good|उत्तम", "Good|अच्छा", "Satisfactory|संतोषजनक"];
const oneOf = (pair: string, hi: boolean) => pair.split("|")[hi ? 1 : 0] ?? pair;
const paperDay = (iso: string, hi: boolean) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString(hi ? "hi-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "–");

/** Every certificate a family asks for. A transfer certificate also takes the child out of the class lists; the record stays. */
export function CertificatesDesk() {
  const { school } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(schoolId, () => certificateDesk({ data: { schoolId } }), "certificateDesk");
  const { busy, run } = useBusy();
  const [tab, setTab] = useState<"new" | "made" | "left">("new");
  const [open, setOpen] = useState<{ kind: CertificateKind; facts: CertificateFacts } | null>(null);
  if (open) return <Paper {...open} logo={data?.logo ?? ""} onBack={() => setOpen(null)} />;
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening certificates", "प्रमाणपत्र खुल रहे हैं")} />;
  return (
    <div>
      <PageTitle title={t("TC and certificates", "टीसी और प्रमाणपत्र")} />
      <Tabs items={[["new", t("Make one", "नया बनाएँ")], ["made", t("Already given", "दिए हुए")], ["left", hi ? `स्कूल छोड़ चुके ${data.left.length || ""}` : `Left the school ${data.left.length || ""}`]]} value={tab} onChange={setTab} />
      {tab === "new" ? <NewCertificate schoolId={schoolId} onMade={async (made) => { setOpen(made); await reload(); if (made.kind === "tc") await qc.invalidateQueries({ queryKey: ["ws"] }); }} /> : null}
      {tab === "made" ? (
        data.made.length ? <div className="overflow-hidden rounded-card bg-surface shadow-lift">{data.made.map((row) => (
          <button key={row.id} type="button" disabled={!row.facts} onClick={() => row.facts && setOpen({ kind: row.kind as CertificateKind, facts: row.facts })} className="flex min-h-16 w-full items-center gap-3 border-b border-line px-4 py-2 text-left last:border-0">
            <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.name} <span className="font-normal text-muted">{row.classLabel}</span></span><span className="block text-sm text-muted">{names[row.kind as CertificateKind]?.[hi ? 1 : 0] ?? row.kind}, {shortDay(row.at, hi)}</span></span>
            <span className="shrink-0 text-sm font-semibold text-blue">{row.number}</span>
          </button>
        ))}</div> : <Empty>{t("No certificate has been given yet.", "अभी कोई प्रमाणपत्र नहीं दिया।")}</Empty>
      ) : null}
      {tab === "left" ? (
        data.left.length ? data.left.map((row) => (
          <Card key={row.id} className="mb-2">
            <p className="text-lg leading-tight font-semibold">{row.name}</p>
            <p className="text-sm text-muted">{t("Class", "कक्षा")} {row.classLabel}, {t("register", "रजिस्टर")} {row.register || "–"}. {t("Left on", "छोड़ा")} {shortDay(row.at, hi)}{row.reason ? `: ${oneOf(row.reason, hi)}` : ""}</p>
            <Btn className="mt-2" kind="line" disabled={busy} onClick={() => { if (window.confirm(t(`Put ${row.name} back in class ${row.classLabel}?`, `${row.name} को कक्षा ${row.classLabel} में वापस लें?`))) void run(async () => { await bringBack({ data: { schoolId, learnerId: row.id } }); toast.success(t("Back in the school, with the old record.", "पुराने रिकॉर्ड के साथ स्कूल में वापस।")); await reload(); await qc.invalidateQueries({ queryKey: ["ws"] }); }); }}>{t("Bring back to school", "स्कूल में वापस लें")}</Btn>
          </Card>
        )) : <Empty>{t("Nobody has left. A child moves here when a TC is given.", "किसी ने स्कूल नहीं छोड़ा। टीसी देने पर बच्चा यहाँ आ जाता है।")}</Empty>
      ) : null}
    </div>
  );
}

function NewCertificate({ schoolId, onMade }: { schoolId: string; onMade: (made: { kind: CertificateKind; facts: CertificateFacts }) => Promise<void> }) {
  const { hi, t } = useT();
  const [kind, setKind] = useState<CertificateKind>("tc");
  const [learnerId, setLearnerId] = useState("");
  const [form, setForm] = useState({ reason: "", conduct: "", result: "", purpose: "", leavingOn: "" });
  const [anyway, setAnyway] = useState(false);
  const { busy, run } = useBusy();
  const { data, error } = useLoad(`${learnerId}-${kind}`, async () => (learnerId ? certificateDraft({ data: { schoolId, learnerId, kind } }) : null));

  const facts = data?.facts;
  return (
    <Card>
      <div role="radiogroup" aria-label={t("Certificate", "प्रमाणपत्र")} className="mb-3 grid grid-cols-2 gap-2">{(Object.keys(names) as CertificateKind[]).map((id) => <button key={id} type="button" role="radio" aria-checked={kind === id} onClick={() => setKind(id)} className={`min-h-14 rounded-xl border px-2 leading-tight font-semibold ${kind === id ? "border-green bg-mint text-green" : "border-line"}`}>{names[id][hi ? 1 : 0]}</button>)}</div>
      <FindChild value={learnerId} onChange={setLearnerId} />
      {error ? <p className="mt-3 text-berry">{error}</p> : null}
      {facts && learnerId ? (
        <div className="mt-3 grid gap-3">
          {data.missing.length ? <p className="rounded-xl bg-yellow-tint p-3 text-sm">{t(`Not in the record yet: ${data.missing.join(", ")}. Write it under Government data first, or the certificate will show a dash.`, "जन्म तिथि, माता का नाम या प्रवेश तिथि रिकॉर्ड में नहीं है। पहले “सरकारी डेटा” में भरें, नहीं तो प्रमाणपत्र पर – छपेगा।")}</p> : null}
          {kind === "tc" ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Pick label={t("Why is the child leaving?", "स्कूल क्यों छोड़ रहा है?")} value={form.reason} onChange={(reason) => setForm({ ...form, reason })} items={[["", t("Choose", "चुनें")], ...reasons.map((item) => [item, oneOf(item, hi)] as const)]} />
                <Field label={t("Last day at school", "स्कूल का आख़िरी दिन")} type="date" value={form.leavingOn || facts.leavingOn} max={facts.on} onChange={(event) => setForm({ ...form, leavingOn: event.target.value })} />
              </div>
              <Field label={t("Result of the last exam", "पिछली परीक्षा का परिणाम")} value={form.result} placeholder={t("Passed class 5, may go to class 6", "कक्षा 5 पास, कक्षा 6 में जा सकता है")} maxLength={120} onChange={(event) => setForm({ ...form, result: event.target.value })} />
              {data.duePaise ? <div className="rounded-xl bg-red-tint px-3 py-1"><p className="pt-2 font-semibold text-berry">{t(`Fees still due: ${rupees(data.duePaise)}`, `बाक़ी फीस: ${rupees(data.duePaise)}`)}</p><Check on={anyway} onChange={setAnyway} label={t("Give the TC anyway", "फिर भी टीसी दें")} /></div> : null}
            </>
          ) : null}
          {kind === "tc" || kind === "character" ? <Pick label={t("Conduct", "आचरण")} value={form.conduct} onChange={(conduct) => setForm({ ...form, conduct })} items={[["", t("Choose", "चुनें")], ...conducts.map((item) => [item, oneOf(item, hi)] as const)]} /> : null}
          {kind === "bonafide" ? <Field label={t("What is it for?", "किस काम के लिए?")} value={form.purpose} maxLength={120} placeholder={t("Bank account, bus pass, scholarship", "बैंक खाता, बस पास, छात्रवृत्ति")} onChange={(event) => setForm({ ...form, purpose: event.target.value })} /> : null}
          {kind === "fee" ? <p>{t("Paid from", "जमा फीस")} {paperDay(facts.paidFrom, hi)} {t("to", "से")} {paperDay(facts.paidTo, hi)}: <strong>{rupees(facts.paidPaise)}</strong></p> : null}
          <Btn disabled={busy || (kind === "tc" && (!form.reason || (data.duePaise > 0 && !anyway))) || (kind === "character" && !form.conduct)} onClick={() => { if (kind === "tc" && !window.confirm(t(`${facts.name} will leave the class lists. The record stays, and you can bring the child back.`, `${facts.name} कक्षा की सूची से हट जाएगा। रिकॉर्ड रहेगा और बच्चे को वापस ला सकते हैं।`))) return; void run(async () => { const made = await giveCertificate({ data: { schoolId, learnerId, kind, ...form, leavingOn: form.leavingOn || facts.leavingOn, anyway } }); await onMade({ kind, facts: made.facts }); }); }}>{t("Make the certificate", "प्रमाणपत्र बनाएँ")}</Btn>
        </div>
      ) : null}
    </Card>
  );
}

/** The certificate on the school's own letterhead, in the language the office picks, ready for the principal's signature and stamp. */
function Paper({ kind, facts: f, logo, onBack }: { kind: CertificateKind; facts: CertificateFacts; logo: string; onBack: () => void }) {
  const app = useT();
  const [lang, setLang] = useState<"en" | "hi">(app.hi ? "hi" : "en");
  const hi = lang === "hi";
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const klass = `${f.classLabel}${f.section ? `-${f.section}` : ""}`;
  const rows: [string, string][] = kind === "tc" ? [
    [t("Register (admission) number", "रजिस्टर (प्रवेश) नंबर"), f.admissionNo], [t("Name of the student", "विद्यार्थी का नाम"), f.name], [t("Father's name", "पिता का नाम"), f.father], [t("Mother's name", "माता का नाम"), f.mother],
    [t("Date of birth", "जन्म तिथि"), f.dob ? `${paperDay(f.dob, hi)} (${dateWords(f.dob)})` : ""], [t("Social category", "श्रेणी"), f.category], [t("Date of admission", "प्रवेश की तिथि"), f.admittedOn ? paperDay(f.admittedOn, hi) : ""], [t("Class at the time of leaving", "छोड़ते समय कक्षा"), klass], [t("Session", "सत्र"), f.year],
    [t("Result", "परिणाम"), f.result], [t("Days present, last 12 months", "पिछले 12 महीने की उपस्थिति"), f.marked ? `${f.came} / ${f.marked}` : ""], [t("Last day at school", "स्कूल का आख़िरी दिन"), paperDay(f.leavingOn, hi)], [t("Reason for leaving", "छोड़ने का कारण"), oneOf(f.reason, hi)], [t("Conduct", "आचरण"), oneOf(f.conduct, hi)],
  ] : [];
  const line = kind === "bonafide"
    ? t(`This is to certify that ${f.name}, child of ${f.father || "–"}, is a student of class ${klass} of this school in the session ${f.year}. The register number is ${f.admissionNo || "–"}${f.dob ? ` and the date of birth in the school record is ${paperDay(f.dob, hi)}` : ""}.${f.purpose ? ` This certificate is given for: ${f.purpose}.` : ""}`, `प्रमाणित किया जाता है कि ${f.name}, संतान श्री ${f.father || "–"}, सत्र ${f.year} में इस विद्यालय की कक्षा ${klass} में पढ़ रहे हैं। रजिस्टर नंबर ${f.admissionNo || "–"} है${f.dob ? ` और विद्यालय के रिकॉर्ड में जन्म तिथि ${paperDay(f.dob, hi)} है` : ""}।${f.purpose ? ` यह प्रमाणपत्र इस काम के लिए दिया गया है: ${f.purpose}।` : ""}`)
    : kind === "character"
      ? t(`This is to certify that ${f.name}, child of ${f.father || "–"}, class ${klass}, register number ${f.admissionNo || "–"}, has studied in this school. To the best of our knowledge the conduct of the student has been: ${oneOf(f.conduct, false)}.`, `प्रमाणित किया जाता है कि ${f.name}, संतान श्री ${f.father || "–"}, कक्षा ${klass}, रजिस्टर नंबर ${f.admissionNo || "–"}, ने इस विद्यालय में अध्ययन किया है। हमारी जानकारी में आचरण ${oneOf(f.conduct, true)} रहा है।`)
      : t(`This is to certify that the school has received ${rupees(f.paidPaise)} as fees of ${f.name}, child of ${f.father || "–"}, class ${klass}, register number ${f.admissionNo || "–"}, from ${paperDay(f.paidFrom, hi)} to ${paperDay(f.paidTo < f.on ? f.paidTo : f.on, hi)}.`, `प्रमाणित किया जाता है कि विद्यालय को ${f.name}, संतान श्री ${f.father || "–"}, कक्षा ${klass}, रजिस्टर नंबर ${f.admissionNo || "–"} की फीस के ${rupees(f.paidPaise)} प्राप्त हुए हैं (${paperDay(f.paidFrom, hi)} से ${paperDay(f.paidTo < f.on ? f.paidTo : f.on, hi)} तक)।`);
  return (
    <div>
      <div className="no-print mb-3 flex flex-wrap items-center gap-2">
        <Btn kind="ghost" onClick={onBack}>{app.t("Back", "वापस")}</Btn>
        <span className="flex-1" />
        {(["hi", "en"] as const).map((id) => <Btn key={id} kind="line" aria-pressed={lang === id} className={lang === id ? "border-green text-green" : ""} onClick={() => setLang(id)}>{id === "hi" ? "हिन्दी" : "English"}</Btn>)}
        <Btn onClick={() => window.print()}>{app.t("Print or PDF", "प्रिंट या पीडीएफ़")}</Btn>
      </div>
      <article lang={lang} className="mx-auto max-w-3xl rounded-xl border-[3px] border-double border-[#17224d] bg-white p-5 text-[#17224d] md:p-9">
        <header className="border-b-2 border-[#17224d] pb-3 text-center">
          {logo ? <img src={logo} alt="" className="mx-auto mb-1.5 h-16 w-16 object-contain" /> : null}
          <p className="text-2xl leading-tight font-bold md:text-3xl">{f.school}</p>
          <p>{f.address}</p>
          <p className="text-sm">{[f.board && `${t("Board", "बोर्ड")}: ${f.board}`, f.affiliation && `${t("Affiliation", "संबद्धता")}: ${f.affiliation}`, f.udise && `UDISE: ${f.udise}`].filter(Boolean).join("   ")}</p>
        </header>
        <div className="mt-3 flex justify-between gap-3 text-sm"><span>{t("No.", "क्रमांक")} <strong>{f.number}</strong></span><span>{t("Date", "दिनांक")} <strong>{paperDay(f.on, hi)}</strong></span></div>
        <h1 className="my-4 text-center text-xl font-bold md:text-2xl">{names[kind][hi ? 1 : 0]}</h1>
        {rows.length ? <table className="w-full border-collapse"><tbody>{rows.map(([name, value], index) => <tr key={name}><td className="w-7 border border-[#9aa6c6] px-1.5 py-1.5 text-center text-sm">{index + 1}</td><th scope="row" className="w-2/5 border border-[#9aa6c6] px-2 py-1.5 text-left text-sm font-medium">{name}</th><td className="border border-[#9aa6c6] px-2 py-1.5 font-semibold">{value || "–"}</td></tr>)}</tbody></table> : <p className="text-lg leading-loose">{line}</p>}
        <footer className="mt-16 flex justify-between gap-6 text-center text-sm"><span className="border-t border-[#17224d] px-3 pt-1">{t("Prepared by", "तैयार करने वाले")}</span><span className="px-3 pt-1 text-[#56617f]">{t("School stamp", "विद्यालय की मुहर")}</span><span className="border-t border-[#17224d] px-3 pt-1">{t("Principal", "प्रधानाचार्य")}</span></footer>
      </article>
      <p className="no-print mt-3 text-muted">{app.t("It counts only after the principal signs and stamps the print.", "प्रिंट पर प्रधानाचार्य के हस्ताक्षर और मुहर के बाद ही मान्य है।")}</p>
    </div>
  );
}
