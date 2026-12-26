import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { saveUdiseCode } from "@/lib/edubharat/intelligence-api";
import { govDesk, govFile, idCards, saveAck, saveStudent, saveStudentPhoto } from "@/lib/edubharat/power-api";
import { CLASS_ORDER, classSort, govMissing, MINORITY, percent, SOCIAL, type GovRow } from "@/lib/edubharat/power";
import { Badge, Btn, Card, Check, Empty, Field, PageTitle, Pick, Stat, Tabs, Waiting } from "./bits";
import { useCampus } from "./provider";
import { Sheet } from "./sheet";
import { fail, saveFile, shrink, useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

export function GovDesk() {
  const { school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(schoolId, () => govDesk({ data: { schoolId } }));
  const [klass, setKlass] = useState("");
  const [only, setOnly] = useState(true);
  const [open, setOpen] = useState<GovRow | null>(null);
  const [udise, setUdise] = useState<string | null>(null);
  const { busy, run } = useBusy();
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Checking every student record")} />;
  const checked = data.rows.map((row) => ({ row, missing: govMissing(row) }));
  const ready = checked.filter((item) => !item.missing.length).length;
  const labels = [...new Set(data.rows.map((row) => row.classLabel))].sort(classSort);
  const list = checked.filter((item) => (!klass || item.row.classLabel === klass) && (!only || item.missing.length));
  const get = (kind: "students" | "enrolment") => void run(async () => {
    const file = await govFile({ data: { schoolId, kind } });
    saveFile(`udise-${kind}.csv`, file.csv, "text/csv;charset=utf-8");
    toast.success(t(file.rows === 1 ? "1 student in the file." : `${file.rows} students in the file.`, `फ़ाइल में ${file.rows} विद्यार्थी।`));
    await reload();
  });
  return (
    <div>
      <PageTitle title={t("Government data", "सरकारी डेटा")} eyebrow={t("Ready for UDISE+ and Shala Darpan", "यूडाइस+ और शाला दर्पण के लिए")} />
      <Card>
        <div className="flex items-end justify-between gap-3">
          <div><h2 className="text-lg">{t("Records complete", "पूरे रिकॉर्ड")}</h2><p className="text-sm text-muted tabular-nums">{ready} / {data.rows.length}</p></div>
          <p className="text-[2.2rem] leading-none font-bold text-green tabular-nums">{percent(ready, data.rows.length)}%</p>
        </div>
        <span className="mt-3 block h-3 overflow-hidden rounded-[4px] bg-sunk" aria-hidden><span className="block h-full bg-green" style={{ width: `${percent(ready, data.rows.length)}%` }} /></span>
        <div className="mt-4 flex items-end gap-2">
          <div className="min-w-0 flex-1"><Field label={t("School UDISE code, 11 digits", "स्कूल का यूडाइस कोड, 11 अंक")} inputMode="numeric" value={udise ?? data.udise} onChange={(event) => setUdise(event.target.value)} /></div>
          <Btn kind="line" disabled={busy || udise === null} onClick={() => void run(async () => { await saveUdiseCode({ data: { schoolId, udiseCode: udise ?? "" } }); setUdise(null); toast.success(t("Saved.", "सेव हुआ।")); await reload(); })}>{t("Save", "सेव")}</Btn>
        </div>
      </Card>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Stat label={t("Midday meal today, class 1 to 5", "आज मिड-डे मील, कक्षा 1 से 5")} value={data.meals.primary} />
        <Stat label={t("Midday meal today, class 6 to 8", "आज मिड-डे मील, कक्षा 6 से 8")} value={data.meals.upper} />
      </div>
      <Card className="mt-3">
        <h2 className="text-lg">{t("Files to send", "भेजने की फ़ाइलें")}</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Btn disabled={busy} onClick={() => get("students")}>{t("Every student, all columns", "हर विद्यार्थी, पूरी जानकारी")}</Btn>
          <Btn kind="line" disabled={busy} onClick={() => get("enrolment")}>{t("Class and category count", "कक्षा और वर्ग की गिनती")}</Btn>
        </div>
        <p className="mt-3 text-sm text-muted">{t("Check the file, then fill it on the official site with your school login. This app does not have permission to log in there for you.", "फ़ाइल जाँचें, फिर अपने स्कूल लॉगिन से सरकारी साइट पर भरें। इस ऐप को वहाँ लॉगिन करने की अनुमति नहीं है।")}</p>
        <div className="mt-1 flex flex-wrap gap-x-5">
          <a className="inline-flex min-h-11 items-center font-semibold text-blue" href="https://udiseplus.gov.in" target="_blank" rel="noreferrer">{tr("UDISE+")}</a>
          <a className="inline-flex min-h-11 items-center font-semibold text-blue" href="https://rajshaladarpan.rajasthan.gov.in" target="_blank" rel="noreferrer">{tr("Shala Darpan")}</a>
        </div>
        {data.history.map((row) => (
          <form key={row.id} className="mt-2 flex items-end gap-2 border-t border-line pt-2" onSubmit={(event) => { event.preventDefault(); const ack = String(new FormData(event.currentTarget).get("ack") ?? ""); void run(async () => { await saveAck({ data: { schoolId, exportId: row.id, ack } }); toast.success(t("Number saved.", "नंबर सेव हुआ।")); await reload(); }); }}>
            <div className="min-w-0 flex-1"><Field label={`${row.at}, ${row.rows} ${t("rows. Acknowledgement number", "पंक्तियाँ। पावती नंबर")}`} name="ack" defaultValue={row.ack} /></div>
            <Btn kind="line" disabled={busy}>{t("Save", "सेव")}</Btn>
          </form>
        ))}
      </Card>
      <h2 className="mt-6 mb-2 text-lg">{t("Student records", "विद्यार्थी रिकॉर्ड")}</h2>
      <Tabs items={[["", t("All classes", "सब कक्षाएँ")] as const, ...labels.map((label) => [label, hi ? `कक्षा ${label}` : `Class ${label}`] as const)]} value={klass} onChange={setKlass} />
      <Check label={t("Show only records with something missing", "सिर्फ़ अधूरे रिकॉर्ड दिखाएँ")} on={only} onChange={setOnly} />
      <div className="mt-2 rounded-card bg-surface shadow-lift">
        {list.slice(0, 120).map(({ row, missing }) => (
          <button key={row.id} type="button" onClick={() => setOpen(row)} className="flex min-h-16 w-full items-center gap-3 border-b border-line px-4 py-2 text-left last:border-0">
            <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.name} <span className="font-normal text-muted">{row.classLabel} {row.section}</span></span>{missing.length ? <span className="block truncate text-sm text-muted">{missing.map((item) => tr(item)).join(", ")}</span> : null}</span>
            {missing.length ? <Badge tone="yellow">{hi ? `${missing.length} बाक़ी` : `${missing.length} left`}</Badge> : <Badge tone="green">{t("Complete", "पूरा")}</Badge>}
          </button>
        ))}
        {!list.length ? <p className="p-4 text-sm text-muted">{t("Every record here is complete.", "यहाँ हर रिकॉर्ड पूरा है।")}</p> : null}
      </div>
      <Sheet open={Boolean(open)} onOpenChange={(next) => { if (!next) setOpen(null); }} title={t("Student record", "विद्यार्थी रिकॉर्ड")}>
        {open ? <StudentForm key={open.id} row={open} onDone={async () => { setOpen(null); await reload(); }} /> : null}
      </Sheet>
    </div>
  );
}

function StudentForm({ row, onDone }: { row: GovRow; onDone: () => Promise<void> }) {
  const { school } = useCampus();
  const { t } = useT();
  const qc = useQueryClient();
  const [form, setForm] = useState(row);
  const { busy, run } = useBusy();
  const set = (key: keyof GovRow) => (event: { target: { value: string } }) => setForm((old) => ({ ...old, [key]: event.target.value }));
  const pick = (key: keyof GovRow) => (value: string) => setForm((old) => ({ ...old, [key]: value }));
  const none = ["", t("Choose", "चुनें")] as const;
  return (
    <form className="grid grid-cols-2 gap-2" onSubmit={(event) => { event.preventDefault(); void run(async () => { await saveStudent({ data: { schoolId: school!.id, row: form } }); toast.success(t("Record saved.", "रिकॉर्ड सेव हुआ।")); await qc.invalidateQueries({ queryKey: ["ws"] }); await onDone(); }); }}>
      <div className="col-span-2"><Field label={t("Name", "नाम")} value={form.name} onChange={set("name")} /></div>
      <Pick label={t("Class", "कक्षा")} items={CLASS_ORDER.map((label) => [label, label] as const)} value={form.classLabel} onChange={pick("classLabel")} />
      <Field label={t("Section", "सेक्शन")} value={form.section} onChange={set("section")} />
      <Field label={t("Roll no.", "रोल नं.")} value={form.rollNo} onChange={set("rollNo")} />
      <Pick label={t("Gender", "लिंग")} items={[none, ["Girl", t("Girl", "लड़की")], ["Boy", t("Boy", "लड़का")], ["Transgender", t("Transgender", "ट्रांसजेंडर")], ...(form.gender && !["Girl", "Boy", "Transgender"].includes(form.gender) ? [[form.gender, form.gender] as const] : [])]} value={form.gender} onChange={pick("gender")} />
      <Field label={t("Date of birth", "जन्म तिथि")} type="date" value={form.dob} onChange={set("dob")} />
      <Field label={t("Parent's mobile", "अभिभावक मोबाइल")} inputMode="tel" value={form.phone} onChange={set("phone")} />
      <Field label={t("Father or guardian", "पिता या अभिभावक")} value={form.father} onChange={set("father")} />
      <Field label={t("Mother", "माता")} value={form.mother} onChange={set("mother")} />
      <div className="col-span-2"><Field label={t("Address", "पता")} value={form.address} onChange={set("address")} /></div>
      <Field label={t("Admission no.", "प्रवेश संख्या")} value={form.admissionNo} onChange={set("admissionNo")} />
      <Field label={t("Admission date", "प्रवेश तिथि")} type="date" value={form.admissionDate} onChange={set("admissionDate")} />
      <Field label={t("PEN, 11 digits", "पेन, 11 अंक")} inputMode="numeric" value={form.pen} onChange={set("pen")} />
      <Field label={t("APAAR ID, 12 digits", "अपार आईडी, 12 अंक")} inputMode="numeric" value={form.apaar} onChange={set("apaar")} />
      <Pick label={t("Social category", "सामाजिक वर्ग")} items={[none, ...SOCIAL.map((item) => [item, item] as const)]} value={form.category} onChange={pick("category")} />
      <Pick label={t("Minority group", "अल्पसंख्यक समूह")} items={[none, ...MINORITY.map((item) => [item, item] as const)]} value={form.minority} onChange={pick("minority")} />
      <div className="col-span-2"><Field label={t("Mother tongue", "मातृभाषा")} value={form.motherTongue} onChange={set("motherTongue")} /></div>
      <div className="col-span-2">
        <Check label={t("Below poverty line (BPL)", "गरीबी रेखा से नीचे (बीपीएल)")} on={form.bpl} onChange={(bpl) => setForm({ ...form, bpl })} />
        <Check label={t("Child with special needs (CWSN)", "विशेष आवश्यकता वाला बच्चा")} on={form.specialNeeds} onChange={(specialNeeds) => setForm({ ...form, specialNeeds })} />
        <Check label={t("Admitted under RTE", "आरटीई से प्रवेश")} on={form.rte} onChange={(rte) => setForm({ ...form, rte })} />
      </div>
      <Btn className="col-span-2" disabled={busy}>{t("Save record", "रिकॉर्ड सेव करें")}</Btn>
      <p className="col-span-2 text-sm text-muted">{t("Only the school office sees this page. Do not write an Aadhaar number in any box.", "यह पेज सिर्फ़ स्कूल दफ़्तर देखता है। किसी भी खाने में आधार नंबर न लिखें।")}</p>
    </form>
  );
}

async function qr(text: string): Promise<string> {
  const mod = (await import("qrcode")) as unknown as { toDataURL?: (text: string, options: object) => Promise<string>; default?: { toDataURL: (text: string, options: object) => Promise<string> } };
  const draw = mod.toDataURL ?? mod.default?.toDataURL;
  return draw ? draw(text, { margin: 0, width: 160 }) : "";
}

export function CardsDesk() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const [klass, setKlass] = useState(labels[0] ?? "");
  const { data, error, reload } = useLoad(`${schoolId}-${klass}`, () => idCards({ data: { schoolId, classLabel: klass } }), "idCards");
  const [codes, setCodes] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    void Promise.all((data?.cards ?? []).map(async (card) => [card.id, await qr(card.code)] as const)).then((rows) => { if (live) setCodes(Object.fromEntries(rows)); }).catch(() => undefined);
    return () => { live = false; };
  }, [data]);
  if (!labels.length) return <Empty>{t("Add students first.", "पहले विद्यार्थी जोड़ें।")}</Empty>;
  return (
    <div>
      <div className="no-print">
        <PageTitle title={t("ID cards", "पहचान पत्र")} eyebrow={t("Tap a photo box to add the child's photo", "फोटो जोड़ने के लिए फोटो वाले खाने को छुएँ")} />
        <Tabs items={labels.map((label) => [label, hi ? `कक्षा ${label}` : `Class ${label}`] as const)} value={klass} onChange={setKlass} />
        {data?.cards.length ? <Btn className="mb-3 w-full" onClick={() => window.print()}>{t(data.cards.length === 1 ? "Print this card" : `Print ${data.cards.length} cards`, `${data.cards.length} कार्ड प्रिंट करें`)}</Btn> : null}
      </div>
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Making the cards")} /> : (
        <div className="print-cards grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.cards.map((card) => (
            <article key={card.id} className="overflow-hidden rounded-xl border border-[#145a41] bg-white text-[#17224d]">
              <header className="bg-[#145a41] px-3 py-2 text-white"><p className="truncate leading-tight font-bold">{data.school}</p><p className="text-xs">{[data.district, data.year].filter(Boolean).join(", ")}</p></header>
              <div className="flex gap-3 p-3">
                <label className="relative block h-28 w-[5.6rem] shrink-0 cursor-pointer overflow-hidden rounded-md border border-[#c9d2e4] bg-[#f1f4fa]">
                  {card.image ? <img src={card.image} alt={card.name} className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center px-1 text-center text-xs text-[#56617f]">{t("Add photo", "फोटो जोड़ें")}</span>}
                  <input type="file" accept="image/*" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={`${card.name}, ${t("photo", "फोटो")}`} onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void shrink(file, 420, 80_000, 0.8).then((image) => saveStudentPhoto({ data: { schoolId, learnerId: card.id, image } })).then(reload).catch(fail);
                  }} />
                </label>
                <div className="min-w-0 flex-1 text-sm leading-snug">
                  <p className="text-lg leading-tight font-bold">{card.name}</p>
                  <p>{t("Class", "कक्षा")} {card.classLabel}, {t("roll", "रोल")} {card.rollNo || "–"}</p>
                  <p className="truncate">{card.father}</p>
                  {card.dob ? <p>{t("Born", "जन्म")} {card.dob}</p> : null}
                  <p>{card.phone}</p>
                </div>
                {codes[card.id] ? <img src={codes[card.id]} alt="" className="h-16 w-16 shrink-0 self-end" /> : null}
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="no-print mt-3 text-sm text-muted">{t("The teacher can scan this QR to mark the child present. It is a school card, not a government identity card.", "शिक्षक यह QR स्कैन करके हाज़िरी लगा सकते हैं। यह स्कूल कार्ड है, सरकारी पहचान पत्र नहीं।")}</p>
    </div>
  );
}

