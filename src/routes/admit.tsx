import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Camera, Check as Tick, FileCheck2, Search, X } from "lucide-react";
import { toast } from "@/components/edu/words";
import { Btn, Check, Field } from "@/components/edu/bits";
import { PublicPage, useSay } from "@/components/edu/public";
import { shrink } from "@/components/edu/use-load";
import { useBusyPlain } from "@/components/edu/use-plain";
import { PAPER_KINDS, type PaperKind } from "@/lib/edubharat/journey";
import { admissionInfo, submitAdmission, trackAdmission, withdrawAdmission } from "@/lib/edubharat/journey-api";
import { listLiveSchools } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/admit")({
  validateSearch: (search: Record<string, unknown>) => ({ org: String(search.org ?? "").replace(/\D/g, "").slice(0, 6) }),
  component: Admit,
});

type School = Awaited<ReturnType<typeof listLiveSchools>>[number];
type Info = Awaited<ReturnType<typeof admissionInfo>>;
type Track = Awaited<ReturnType<typeof trackAdmission>>;
const KEPT = "eb-admission";

/** What the office's own status words mean to a parent. */
const STATUS: Record<string, [string, string]> = {
  new: ["The school has the form.", "फ़ॉर्म स्कूल के पास है।"], pending: ["The school is checking the form.", "स्कूल फ़ॉर्म जाँच रहा है।"], documents: ["The school needs papers.", "स्कूल को काग़ज़ चाहिए।"],
  waiting: ["On the waiting list. Seats are full.", "प्रतीक्षा सूची में है। सीटें भर गई हैं।"], approved: ["Admission is done.", "प्रवेश हो गया।"], rejected: ["The school did not approve this form.", "स्कूल ने फ़ॉर्म मंज़ूर नहीं किया।"], withdrawn: ["You took this form back.", "आपने यह फ़ॉर्म वापस ले लिया।"],
};

function Admit() {
  const say = useSay();
  const { t, hi } = say;
  const { org } = Route.useSearch();
  const { busy, run } = useBusyPlain();
  const [schools, setSchools] = useState<School[] | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [query, setQuery] = useState("");
  const [gender, setGender] = useState("");
  const [klass, setKlass] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [papers, setPapers] = useState<Partial<Record<PaperKind, string>>>({});
  const [slip, setSlip] = useState<{ number: string; school: string; status: string } | null>(null);
  const [track, setTrack] = useState({ number: "", phone: "" });
  const [found, setFound] = useState<Track | null>(null);

  const choose = (next: School | null) => {
    setSchool(next); setInfo(null); setKlass("");
    if (next) void admissionInfo({ data: { orgCode: next.orgCode } }).then(setInfo).catch((error: Error) => toast.error(error.message));
  };
  useEffect(() => {
    void listLiveSchools().then((rows) => { setSchools(rows); const asked = rows.find((row) => org && row.orgCode.replace(/\D/g, "") === org); if (asked) choose(asked); }).catch(() => setSchools([]));
    try { const kept = JSON.parse(localStorage.getItem(KEPT) ?? "null") as { number?: string; phone?: string } | null; if (kept?.number) setTrack({ number: kept.number, phone: kept.phone ?? "" }); } catch { /* Only saves typing. */ }
  }, [org]);

  const visible = (schools ?? []).filter((row) => `${row.displayName} ${row.city} ${row.district} ${row.orgCode}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 30);
  const label = (name: string) => (/^\d/.test(name) ? (hi ? `कक्षा ${name}` : `Class ${name}`) : name);
  const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(hi ? "hi-IN" : "en-IN", { day: "numeric", month: "long", timeZone: "UTC" });

  const send = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const at = (name: string) => String(form.get(name) ?? "");
    void run(async () => {
      const result = await submitAdmission({ data: {
        orgCode: school!.orgCode, studentName: at("studentName"), dob: at("dob"), gender, fatherName: at("fatherName"), motherName: at("motherName"), phone: at("phone"), address: at("address"), previousSchool: at("previousSchool"), previousClass: at("previousClass"),
        applyingClass: klass, documentNote: "", agreed, papers: Object.entries(papers).map(([kind, image]) => ({ kind, image: image! })),
      } });
      try { localStorage.setItem(KEPT, JSON.stringify({ number: result.number, phone: at("phone") })); } catch { /* The number is on the screen too. */ }
      setSlip(result);
      setTrack({ number: result.number, phone: at("phone") });
      setPapers({});
      choose(null);
      window.scrollTo(0, 0);
    });
  };
  const look = () => run(async () => setFound(await trackAdmission({ data: track })));

  const card = "mt-3 rounded-card bg-surface p-4 shadow-lift";
  const step = (n: number, title: string) => <h2 className="mb-3 flex items-center gap-2.5 text-xl"><span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-base font-bold text-white tabular-nums">{n}</span>{title}</h2>;
  const face = (row: School) => <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl text-lg font-bold text-white" style={{ background: row.color }}>{row.logoUrl ? <img src={row.logoUrl} alt="" className="h-full w-full object-cover" /> : row.displayName.slice(0, 1)}</span>;

  return (
    <PublicPage wide say={say} scene="student" title={t("Take admission", "प्रवेश लें")} sub={t("Choose one school and fill one form.", "एक स्कूल चुनें, एक फ़ॉर्म भरें।")}>
      {slip ? (
        <section className="rounded-card bg-surface p-5 shadow-lift">
          <h2 className="flex items-center gap-2 text-2xl text-green"><FileCheck2 aria-hidden className="h-7 w-7" />{t("Form sent", "फ़ॉर्म पहुँच गया")}</h2>
          <p className="mt-1">{slip.school}</p>
          <p className="mt-3 text-3xl font-bold tracking-wide tabular-nums select-all">{slip.number}</p>
          <p className="mt-1 text-muted">{slip.status === "waiting" ? t("Seats are full. This form is on the waiting list.", "सीटें भर गई हैं। फ़ॉर्म प्रतीक्षा सूची में है।") : t("Write down this number. You need it to see the status.", "यह नंबर लिख लें। स्थिति देखने के लिए चाहिए।")}</p>
          <Btn className="mt-4" kind="line" onClick={() => setSlip(null)}>{t("Form for another child", "दूसरे बच्चे का फ़ॉर्म")}</Btn>
        </section>
      ) : (
        <form onSubmit={send}>
          <section className={card.replace("mt-3 ", "")}>
            {step(1, t("Choose one school", "एक स्कूल चुनें"))}
            {school ? (
              <>
                <div className="flex items-center gap-3 rounded-xl border-2 border-green bg-mint p-3">
                  {face(school)}
                  <span className="min-w-0 flex-1"><span className="block text-lg leading-tight font-semibold">{school.displayName}</span><span className="block text-sm text-muted">{school.city}</span></span>
                  <button type="button" onClick={() => choose(null)} className="min-h-11 shrink-0 font-semibold text-blue">{t("Change", "बदलें")}</button>
                </div>
                {info ? (
                  <dl className="mt-3 grid gap-1.5">
                    {([
                      [t("Last date", "आख़िरी तारीख़"), info.closeOn ? day(info.closeOn) : ""], [t("Admission fee", "प्रवेश फीस"), info.feeRupees ? `₹${info.feeRupees.toLocaleString("en-IN")}` : ""],
                      [t("Papers to bring", "ये काग़ज़ लाएँ"), info.documents], [t("From the school", "स्कूल की बात"), info.instructions],
                    ] as const).filter(([, text]) => text).map(([name, text]) => <div key={name} className="flex gap-3"><dt className="w-28 shrink-0 text-muted">{name}</dt><dd className="min-w-0 font-medium whitespace-pre-line">{text}</dd></div>)}
                  </dl>
                ) : null}
                {info && info.state !== "open" ? <p className="mt-3 rounded-xl bg-yellow-tint p-3 font-semibold text-marigold">{info.state === "soon" ? t(`Admissions open on ${day(info.openOn)}.`, `प्रवेश ${day(info.openOn)} से शुरू होंगे।`) : t("Admissions are closed now.", "प्रवेश अभी बंद हैं।")}</p> : null}
              </>
            ) : (
              <>
                {(schools?.length ?? 0) > 4 ? <div className="relative mb-3"><Search aria-hidden className="pointer-events-none absolute bottom-3.5 left-3.5 h-5 w-5 text-muted" /><input aria-label={t("School or place", "स्कूल या जगह")} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("School or place", "स्कूल या जगह")} className="min-h-12 w-full rounded-xl border border-line bg-sunk pr-3 pl-11" /></div> : null}
                <div role="radiogroup" aria-label={t("Choose one school", "एक स्कूल चुनें")} className="grid gap-2">
                  {visible.map((row) => <button key={row.orgCode} type="button" role="radio" aria-checked={false} onClick={() => choose(row)} className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left">{face(row)}<span className="min-w-0 flex-1"><span className="block text-lg leading-tight font-semibold">{row.displayName}</span><span className="block text-sm text-muted">{row.city}</span></span><span aria-hidden className="h-7 w-7 shrink-0 rounded-full border-2 border-line" /></button>)}
                </div>
                {schools && !visible.length ? <p className="text-muted">{schools.length ? t("No school matches this name.", "इस नाम का स्कूल नहीं मिला।") : t("No school here takes online forms yet.", "यहाँ अभी कोई स्कूल ऑनलाइन फ़ॉर्म नहीं ले रहा।")}</p> : null}
              </>
            )}
          </section>
          {school && info?.state === "open" ? (
            <>
              <section className={card}>
                {step(2, t("The child", "बच्चा"))}
                <div className="grid gap-3">
                  <Field label={t("Child's name", "बच्चे का नाम")} name="studentName" required minLength={2} />
                  <Field label={t("Date of birth", "जन्म तिथि")} name="dob" type="date" required max={new Date().toISOString().slice(0, 10)} />
                  <div>
                    <p className="mb-1.5 font-medium">{t("Class wanted", "किस कक्षा में")}</p>
                    <div role="radiogroup" aria-label={t("Class wanted", "किस कक्षा में")} className="flex flex-wrap gap-2">
                      {info.classes.map((name) => <button key={name} type="button" role="radio" aria-checked={klass === name} onClick={() => setKlass(name)} className={`min-h-11 min-w-12 rounded-xl border px-3.5 font-semibold ${klass === name ? "border-green bg-green text-green-ink" : "border-line"}`}>{name}{info.full.includes(name) ? <span className="block text-xs font-normal">{t("full", "भरी")}</span> : null}</button>)}
                    </div>
                  </div>
                  <div role="radiogroup" aria-label={t("Girl or boy", "लड़की या लड़का")} className="grid grid-cols-3 gap-2">
                    {([["Girl", t("Girl", "लड़की")], ["Boy", t("Boy", "लड़का")], ["Other", t("Other", "अन्य")]] as const).map(([id, name]) => <button key={id} type="button" role="radio" aria-checked={gender === id} onClick={() => setGender(id)} className={`min-h-12 rounded-xl border font-semibold ${gender === id ? "border-green bg-mint text-green" : "border-line"}`}>{name}</button>)}
                  </div>
                </div>
              </section>
              <section className={card}>
                {step(3, t("Parents", "माता-पिता"))}
                <div className="grid gap-3">
                  <Field label={t("Mobile with WhatsApp, 10 digits", "WhatsApp वाला मोबाइल, 10 अंक")} name="phone" required inputMode="tel" autoComplete="tel" />
                  <Field label={t("Father's name", "पिता का नाम")} name="fatherName" required />
                  <Field label={t("Mother's name", "माता का नाम")} name="motherName" />
                  <Field label={t("Address", "पता")} name="address" autoComplete="street-address" />
                </div>
              </section>
              <section className={card}>
                {step(4, t("Old school and papers", "पुराना स्कूल और काग़ज़"))}
                <div className="grid grid-cols-2 gap-2">
                  <Field label={t("Old school", "पुराना स्कूल")} name="previousSchool" />
                  <Field label={t("Old class", "पुरानी कक्षा")} name="previousClass" />
                </div>
                <p className="mt-3 text-muted">{t("Take photos of the papers you have. The rest can be given at the school.", "जो काग़ज़ पास हैं उनकी फ़ोटो लें। बाक़ी स्कूल में दे सकते हैं।")}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(Object.entries(PAPER_KINDS) as [PaperKind, readonly [string, string]][]).map(([kind, name]) => (
                    <div key={kind} className={`relative rounded-xl border ${papers[kind] ? "border-green" : "border-dashed border-line"}`}>
                      <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl p-2 text-center text-sm leading-tight font-medium">
                        {papers[kind] ? <><img src={papers[kind]} alt="" className="h-16 w-full rounded-lg object-contain" /><span className="flex items-center gap-1 text-green"><Tick aria-hidden className="h-4 w-4" />{t(...name)}</span></> : <><Camera aria-hidden className="h-6 w-6 text-blue" />{t(...name)}</>}
                        <input type="file" accept="image/*" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void run(async () => { const image = await shrink(file, kind === "photo" ? 480 : 1400, kind === "photo" ? 88_000 : 500_000); setPapers((old) => ({ ...old, [kind]: image })); }); }} />
                      </label>
                      {papers[kind] ? <button type="button" aria-label={`${t("Remove", "हटाएँ")}: ${t(...name)}`} onClick={() => setPapers((old) => ({ ...old, [kind]: undefined }))} className="absolute top-0 right-0 grid h-11 w-11 place-items-center"><span className="grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white"><X aria-hidden className="h-4 w-4" /></span></button> : null}
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-xl bg-sunk px-3"><Check on={agreed} onChange={setAgreed} label={t("I am the parent or guardian. The school may keep these details for admission.", "मैं माता-पिता या अभिभावक हूँ। स्कूल प्रवेश के लिए यह जानकारी रख सकता है।")} /></div>
                <Btn type="submit" disabled={busy || !klass || !agreed} className="mt-4 min-h-14 w-full text-lg">{busy ? t("Sending…", "भेज रहे हैं…") : !klass ? t("Choose the class", "कक्षा चुनें") : t(`Send to ${school.displayName}`, `${school.displayName} को भेजें`)}</Btn>
              </section>
            </>
          ) : null}
        </form>
      )}

      <form className="mt-8 grid gap-3 rounded-card bg-surface p-4 shadow-lift" onSubmit={(event) => { event.preventDefault(); void look(); }}>
        <h2 className="text-xl">{t("Already sent? See the status", "फ़ॉर्म भेज चुके हैं? स्थिति देखें")}</h2>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("Form number", "फ़ॉर्म नंबर")} value={track.number} onChange={(event) => setTrack({ ...track, number: event.target.value })} placeholder="ADM000000" required />
          <Field label={t("The same mobile", "वही मोबाइल")} value={track.phone} inputMode="tel" onChange={(event) => setTrack({ ...track, phone: event.target.value })} required />
        </div>
        <Btn type="submit" kind="line" disabled={busy}>{t("See status", "स्थिति देखें")}</Btn>
        {found ? (
          <div role="status" className="rounded-xl bg-mint p-3.5">
            <p className="font-semibold">{found.school}: {found.studentName}, {label(found.applyingClass)}</p>
            <p className="mt-0.5 text-lg font-bold text-green">{t(...(STATUS[found.status] ?? [found.status, found.status]))}</p>
            {found.reply ? <p className="mt-1">{found.reply}</p> : null}
            {found.register ? (
              <div className="mt-2 rounded-lg bg-surface p-3">
                <p>{t("Register number", "रजिस्टर नंबर")}: <strong className="text-xl">{found.register}</strong></p>
                <p className="text-sm text-muted">{t("The student signs in with this number and the date of birth.", "विद्यार्थी इसी नंबर और जन्म तिथि से लॉगिन करेगा।")}</p>
                <Link to="/login" search={{ org: found.org }} className="mt-1 inline-flex min-h-11 items-center font-semibold text-blue">{t("Open the login", "लॉगिन खोलें")}</Link>
              </div>
            ) : null}
            {["new", "pending", "documents", "waiting"].includes(found.status) ? <button type="button" disabled={busy} className="mt-1 min-h-11 font-semibold text-berry" onClick={() => { if (window.confirm(t("Take this form back? You can then choose another school.", "यह फ़ॉर्म वापस लें? फिर दूसरा स्कूल चुन सकते हैं।"))) void run(async () => { await withdrawAdmission({ data: track }); setFound({ ...found, status: "withdrawn" }); }); }}>{t("Take the form back", "फ़ॉर्म वापस लें")}</button> : null}
          </div>
        ) : null}
      </form>
    </PublicPage>
  );
}
