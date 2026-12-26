import { Check as Tick, CheckCheck, CircleAlert, Clock3, Copy, ExternalLink } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { controlHome, saveServiceKey } from "@/lib/edubharat/power-api";
import { WA, WA_FOOTER, WA_KINDS, waText, type WaKind, type WaLang } from "@/lib/edubharat/whatsapp";
import { askTemplates, checkTemplates, saveWaOwner, saveWaSchool, waAgain, waFamily, waOwner, waSchool, waTest } from "@/lib/edubharat/whatsapp-api";
import { Badge, Btn, Card, Check, Empty, Field, Fold, PageTitle, SectionTitle, Stat, Waiting, type Tone } from "./bits";
import { useCampus } from "./provider";
import { useBusy, useFill, useLoad, useT } from "./use-load";
import { toast, trLine } from "./words";

/** One message drawn the way a parent sees it. */
function Bubble({ text, lang }: { text: string; lang: WaLang }) {
  return (
    <div className="rounded-card bg-[#e7ddd2] p-3">
      <div lang={lang} className="max-w-[19rem] rounded-xl rounded-tl-sm bg-white p-3 leading-snug text-[#17224d]">
        <p>{text}</p>
        <p className="mt-1.5 text-sm text-[#56617f]">{WA_FOOTER[lang]}</p>
      </div>
    </div>
  );
}

const states: Record<string, [Tone, string, string]> = {
  queued: ["yellow", "Waiting", "इंतज़ार में"], sending: ["yellow", "Going now", "जा रहा है"], sent: ["blue", "Sent", "भेजा"], delivered: ["green", "Reached", "पहुँचा"], read: ["green", "Read", "पढ़ा"],
  failed: ["red", "Did not go", "नहीं गया"], cancelled: ["plain", "Not needed", "ज़रूरत नहीं रही"], expired: ["plain", "Too late", "देर हो गई"],
};

/* ---------- The school office ---------- */

export function WaSchoolDesk() {
  const { school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(`wa-${schoolId}`, () => waSchool({ data: { schoolId } }));
  const { busy, run } = useBusy();
  const [off, setOff] = useState<string[]>([]);
  const [lang, setLang] = useState<WaLang>("hi");
  const [agreed, setAgreed] = useState(false);
  const [look, setLook] = useState<WaKind>("absent");
  const [most, setMost] = useState(12);
  useFill(data && { off: data.off, lang: data.lang, agreed: data.agreed }, (now) => { setOff(now.off); setLang(now.lang); setAgreed(now.agreed); });
  // Reports come back from WhatsApp within seconds, so the list looks again by itself while something is on its way.
  const moving = Boolean(data && (data.today.waiting || data.list.some((row) => row.status === "sent")));
  useEffect(() => { if (!moving) return; const timer = setInterval(() => void reload(), 20_000); return () => clearInterval(timer); }, [moving, reload]);
  if (error) return <Empty action={<Btn kind="line" onClick={() => void reload()}>{t("Try again", "फिर कोशिश करें")}</Btn>}>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening WhatsApp", "व्हाट्सऐप खुल रहा है")} />;
  const save = (enabled: boolean) => run(async () => {
    await saveWaSchool({ data: { schoolId, enabled, lang, off, agreed } });
    toast.success(enabled ? t("WhatsApp updates are on.", "व्हाट्सऐप अपडेट चालू हैं।") : t("WhatsApp updates are off.", "व्हाट्सऐप अपडेट बंद हैं।"));
    await reload();
  });
  const title = (kind: WaKind) => WA[kind].title[hi ? 1 : 0];
  const shown = WA_KINDS.filter((kind) => kind !== "corrected");
  return (
    <div>
      <PageTitle title={t("WhatsApp updates", "व्हाट्सऐप अपडेट")} eyebrow={t("Absence and fees go to parents by themselves", "अनुपस्थिति और फीस के संदेश अपने आप जाते हैं")} />
      {data.demo ? <p className="mb-3 rounded-card bg-yellow-tint p-4">{t("This is a demo school. Its phone numbers are made up, so nothing is sent from here.", "यह नमूना स्कूल है। इसके मोबाइल नंबर बनाए हुए हैं, इसलिए यहाँ से कुछ नहीं भेजा जाता।")}</p>
        : !data.platform ? <p className="mb-3 rounded-card bg-yellow-tint p-4">{t("Edu Bharat has not switched WhatsApp on yet. You can choose here now. Messages start when it is on.", "Edu Bharat ने अभी व्हाट्सऐप चालू नहीं किया है। आप यहाँ अभी चुन सकते हैं। चालू होने पर संदेश जाने लगेंगे।")}</p>
          : data.held ? <p role="alert" className="mb-3 rounded-card bg-red-tint p-4">{t("WhatsApp is refusing messages just now. Edu Bharat has been shown the reason. Waiting messages will go when it is fixed.", "व्हाट्सऐप अभी संदेश नहीं ले रहा। कारण Edu Bharat को दिख रहा है। ठीक होने पर रुके हुए संदेश चले जाएँगे।")}</p> : null}

      <Card>
        <div className="flex items-center justify-between gap-3">
          <p className="text-xl font-semibold">{data.enabled ? t("On for this school", "इस स्कूल में चालू है") : t("Off for this school", "इस स्कूल में बंद है")}</p>
          <Badge tone={data.enabled ? "green" : "plain"}>{data.enabled ? t("On", "चालू") : t("Off", "बंद")}</Badge>
        </div>
        <h2 className="mt-4 text-lg">{t("Send by itself", "अपने आप भेजें")}</h2>
        <div className="mt-1 grid">
          {shown.map((kind) => (
            <div key={kind} className="flex items-center justify-between gap-2 border-b border-line py-1 last:border-0">
              <Check on={!off.includes(kind)} onChange={(on) => setOff(on ? off.filter((item) => item !== kind) : [...off, kind])} label={<span><span className="block font-medium">{title(kind)}</span><span className="block text-sm text-muted">{WA[kind].when[hi ? 1 : 0]}{data.ready.includes(kind) ? "" : t(". Meta has not approved this wording yet.", "। Meta ने यह संदेश अभी मंज़ूर नहीं किया है।")}</span></span>} />
              <button type="button" aria-pressed={look === kind} onClick={() => setLook(kind)} className="min-h-11 shrink-0 px-2 font-semibold text-blue">{t("See", "देखें")}</button>
            </div>
          ))}
        </div>
        <div className="mt-3"><p className="mb-1.5 font-semibold">{title(look)}</p><Bubble lang={lang} text={waText(look, lang, [school?.appDisplayName || school?.name || WA[look][lang].sample[0]!, ...WA[look][lang].sample.slice(1)])} /></div>
        <p className="mt-4 font-medium">{t("Language of the messages", "संदेश किस भाषा में")}</p>
        <div role="radiogroup" className="mt-1.5 grid grid-cols-2 gap-2">
          {([["hi", "हिंदी"], ["en", "English"]] as const).map(([id, name]) => <button key={id} type="button" role="radio" aria-checked={lang === id} onClick={() => setLang(id)} className={`min-h-12 rounded-xl border font-semibold ${lang === id ? "border-green bg-mint text-green" : "border-line"}`}>{name}</button>)}
        </div>
        <p className="mt-1.5 text-sm text-muted">{t("A parent who uses the app gets the language chosen in the app.", "जो अभिभावक ऐप चलाते हैं, उन्हें ऐप में चुनी हुई भाषा में मिलता है।")}</p>
        <div className="mt-3 rounded-xl bg-sunk px-3"><Check on={agreed} onChange={(on) => { if (!data.agreed) setAgreed(on); }} label={t("The parents have agreed to get school updates on WhatsApp, for example on the admission form.", "अभिभावकों ने स्कूल के अपडेट व्हाट्सऐप पर लेने की सहमति दी है, जैसे प्रवेश फ़ॉर्म में।")} /></div>
        <div className="mt-4 flex flex-wrap gap-2">
          {data.enabled ? <><Btn disabled={busy} onClick={() => void save(true)}>{t("Save changes", "बदलाव सहेजें")}</Btn><Btn kind="line" disabled={busy} onClick={() => void save(false)}>{t("Switch off", "बंद करें")}</Btn></>
            : <Btn className="w-full text-lg" disabled={busy || data.demo || !agreed} onClick={() => void save(true)}>{t("Switch on WhatsApp updates", "व्हाट्सऐप अपडेट चालू करें")}</Btn>}
        </div>
        <p className="mt-2 text-sm text-muted">{data.paise ? t(`₹${(data.paise / 100).toFixed(2)} for each message WhatsApp accepts. A message that does not reach is ₹0.`, `हर स्वीकार संदेश के ₹${(data.paise / 100).toFixed(2)}। जो नहीं पहुँचता उसके ₹0।`) : ""} {t("Messages go between 7 am and 9 pm.", "संदेश सुबह 7 से रात 9 के बीच जाते हैं।")}</p>
      </Card>

      <SectionTitle title={t("Today", "आज")} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={t("Sent", "भेजे")} value={data.today.sent} tone="blue" />
        <Stat label={t("Reached, {n} read", "पहुँचे, {n} पढ़े").replace("{n}", String(data.today.read))} value={data.today.reached} tone="green" />
        <Stat label={t("Waiting", "इंतज़ार में")} value={data.today.waiting} tone={data.today.waiting ? "yellow" : "plain"} />
        <Stat label={t("Did not go", "नहीं गए")} value={data.today.failed} tone={data.today.failed ? "red" : "plain"} />
      </div>
      {data.missingCount ? (
        <Fold title={hi ? `${data.missingCount} बच्चों का सही मोबाइल नहीं है` : `${data.missingCount} children have no right mobile`} hint={t("Their parents get nothing. Correct it under People.", "इनके अभिभावकों को कुछ नहीं जाता। “लोग” में ठीक करें।")}>
          <p>{data.missing.map((row) => `${row.name} (${row.classLabel})`).join(", ")}{data.missingCount > data.missing.length ? "…" : ""}</p>
        </Fold>
      ) : null}
      {data.stopped ? <p className="mt-3 text-muted">{hi ? `${data.stopped} बच्चों के अभिभावकों ने संदेश बंद किए हैं। उन्हें नहीं भेजा जाता।` : `Parents of ${data.stopped} children have stopped the messages. Nothing is sent to them.`}</p> : null}

      <SectionTitle title={t("Last messages", "पिछले संदेश")}><Btn kind="ghost" onClick={() => void reload()}>{t("Look again", "फिर देखें")}</Btn></SectionTitle>
      {data.list.length ? (
        <div className="overflow-hidden rounded-card bg-surface shadow-lift">
          {data.list.slice(0, most).map((row) => {
            const [tone, en, hindi] = states[row.status] ?? ["plain", row.status, row.status];
            const Icon = row.status === "read" || row.status === "delivered" ? CheckCheck : row.status === "sent" ? Tick : row.status === "failed" ? CircleAlert : Clock3;
            return (
              <details key={row.id} className="border-b border-line last:border-0">
                <summary className="flex min-h-16 items-center gap-3 px-4 py-2">
                  <Icon aria-hidden className={`h-5 w-5 shrink-0 ${row.status === "read" ? "text-blue" : row.status === "failed" ? "text-berry" : "text-muted"}`} />
                  <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.name || t("Child removed", "बच्चा हटाया गया")}</span><span className="block text-sm text-muted">{title(row.kind)}, ··{row.tail}</span></span>
                  <Badge tone={tone}>{t(en, hindi)}</Badge>
                </summary>
                <div className="bg-sunk px-4 py-3">
                  <p className="leading-snug">{row.body}</p>
                  {row.detail ? <p className="mt-2 text-sm text-berry">{trLine(row.detail)}</p> : null}
                  {row.status === "failed" ? <Btn className="mt-2" kind="line" disabled={busy} onClick={() => void run(async () => { await waAgain({ data: { schoolId, id: row.id } }); await reload(); })}>{t("Send again", "फिर भेजें")}</Btn> : null}
                </div>
              </details>
            );
          })}
          {data.list.length > most ? <button type="button" className="min-h-12 w-full font-semibold text-blue" onClick={() => setMost(80)}>{t("Show more", "और देखें")}</button> : null}
        </div>
      ) : <Empty>{t("No message yet. The first one goes when a child is marked absent or a fee is made.", "अभी कोई संदेश नहीं। बच्चा अनुपस्थित लगे या फीस बने, तब पहला संदेश जाएगा।")}</Empty>}
    </div>
  );
}

/* ---------- The parent ---------- */

export function WaParentSwitch() {
  const { t } = useT();
  const { data, reload } = useLoad("wa-family", () => waFamily({ data: {} }), "waFamily");
  const { busy, run } = useBusy();
  if (!data?.school || !data.tail) return null;
  return (
    <Card className="mt-3">
      <h2 className="text-lg">{t("School updates on WhatsApp", "व्हाट्सऐप पर स्कूल के अपडेट")}</h2>
      <Check on={data.on} onChange={(on) => { if (!busy) void run(async () => { await waFamily({ data: { want: on } }); await reload(); }); }} label={t(`Send them to the number ending ${data.tail}`, `${data.tail} पर ख़त्म होने वाले नंबर पर भेजें`)} />
      <p className="text-sm text-muted">{t("You can also reply STOP to any message.", "किसी भी संदेश पर STOP लिखकर भी बंद कर सकते हैं।")}</p>
    </Card>
  );
}

/* ---------- The platform owner ---------- */

const keyNames = [["WHATSAPP_PHONE_ID", "Phone number ID", "फ़ोन नंबर आईडी"], ["WHATSAPP_BUSINESS_ID", "WhatsApp Business Account ID", "WhatsApp Business Account ID"], ["WHATSAPP_TOKEN", "Permanent access token", "स्थायी access token"], ["WHATSAPP_APP_SECRET", "App secret", "App secret"]] as const;

function Step({ n, done, title, children }: { n: number; done: boolean; title: string; children: ReactNode }) {
  return (
    <section className="mt-3 rounded-card bg-surface p-4 shadow-lift">
      <h2 className="flex items-center gap-3 text-lg"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-bold tabular-nums ${done ? "bg-green text-green-ink" : "bg-navy text-white"}`}>{done ? <Tick aria-label="✓" className="h-5 w-5" /> : n}</span>{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
const Go = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-blue">{children}<ExternalLink aria-hidden className="h-4 w-4" /></a>;

function CopyLine({ label, value }: { label: string; value: string }) {
  const { t } = useT();
  return (
    <div className="mt-2 flex items-end gap-2">
      <div className="min-w-0 flex-1"><Field label={label} value={value} readOnly onFocus={(event) => event.target.select()} /></div>
      <Btn kind="line" aria-label={`${t("Copy", "कॉपी करें")}: ${label}`} onClick={() => void navigator.clipboard.writeText(value).then(() => toast.success(t("Copied.", "कॉपी हो गया।")))}><Copy aria-hidden className="h-5 w-5" /></Btn>
    </div>
  );
}

export function WaOwnerDesk() {
  const { hi, t } = useT();
  const { data, error, reload } = useLoad("wa-owner", async () => ({ wa: await waOwner(), keys: (await controlHome()).keys }));
  const { busy, run } = useBusy();
  const [values, setValues] = useState<Record<string, string>>({});
  const [phone, setPhone] = useState("");
  const [limit, setLimit] = useState("250");
  const [rupees, setRupees] = useState("0");
  useFill(data && { limit: data.wa.limit, paise: data.wa.paise }, (now) => { setLimit(String(now.limit)); setRupees((now.paise / 100).toString()); });
  if (error) return <Empty action={<Btn kind="line" onClick={() => void reload()}>{t("Try again", "फिर कोशिश करें")}</Btn>}>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening WhatsApp", "व्हाट्सऐप खुल रहा है")} />;
  const { wa } = data;
  const from = (name: string) => data.keys.find((row) => row.name === name)?.from ?? "none";
  const keysDone = keyNames.every(([name]) => from(name) !== "none");
  const passed = wa.templates.filter((row) => row.status === "APPROVED").length;
  const codesOk = wa.codes.filter((row) => row.status === "APPROVED").length;
  const all = wa.templates.length + wa.codes.length;
  const costly = wa.templates.filter((row) => row.category && row.category !== "UTILITY");
  const saveOwner = (enabled: boolean) => run(async () => {
    await saveWaOwner({ data: { enabled, limit: Number(limit), rupees: Number(rupees), origin: location.origin } });
    toast.success(enabled ? t("WhatsApp is on. Each school now switches it on for itself.", "व्हाट्सऐप चालू है। अब हर स्कूल अपने यहाँ चालू करेगा।") : t("WhatsApp is off for every school.", "हर स्कूल के लिए व्हाट्सऐप बंद है।"));
    await reload();
  });
  const li = "border-b border-line py-2.5 leading-snug last:border-0";
  const word = (status: string): [Tone, string] => status === "APPROVED" ? ["green", t("Approved", "मंज़ूर")] : status === "REJECTED" ? ["red", t("Refused", "मंज़ूर नहीं")] : status === "NONE" ? ["plain", t("Not sent", "नहीं भेजा")] : status === "PAUSED" || status === "DISABLED" ? ["red", t("Stopped by Meta", "Meta ने रोका")] : ["yellow", t("Meta is checking", "Meta जाँच रहा है")];
  return (
    <div>
      <PageTitle title={t("WhatsApp setup", "व्हाट्सऐप सेटअप")} eyebrow={t("One number of Edu Bharat writes for every school", "Edu Bharat के एक नंबर से हर स्कूल के संदेश")}><Badge tone={wa.enabled ? "green" : "plain"}>{wa.enabled ? t("On", "चालू") : t("Off", "बंद")}</Badge></PageTitle>
      {wa.problem ? <p role="alert" className="mb-3 rounded-card bg-red-tint p-4">{t("Meta is refusing every message, so sending is held:", "Meta कोई संदेश नहीं ले रहा, इसलिए भेजना रुका है:")} <strong>{wa.problem}</strong></p> : null}
      {wa.enabled ? (
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label={t("Sent in 24 hours", "24 घंटे में भेजे")} value={wa.today.sent} tone="blue" />
          <Stat label={hi ? `नंबर, सीमा ${wa.limit}` : `Numbers, limit ${wa.limit}`} value={wa.today.phones} tone={wa.today.phones >= wa.limit ? "red" : "plain"} />
          <Stat label={t("Waiting", "इंतज़ार में")} value={wa.today.waiting} tone={wa.today.waiting ? "yellow" : "plain"} />
          <Stat label={t("Did not go", "नहीं गए")} value={wa.today.failed} tone={wa.today.failed ? "red" : "plain"} />
        </div>
      ) : null}

      <Step n={1} done={keysDone} title={t("Make the account at Meta", "Meta पर खाता बनाएँ")}>
        <p className="text-muted">{t("Do this once, best on a computer. You need a Facebook login, your business papers, a card, and a mobile number that is not used on WhatsApp now.", "यह एक बार करना है, कंप्यूटर पर आसान रहता है। Facebook लॉगिन, कारोबार के काग़ज़, एक कार्ड, और ऐसा मोबाइल नंबर चाहिए जो अभी WhatsApp पर न चल रहा हो।")}</p>
        <ol className="mt-1 list-decimal pl-6">
          <li className={li}>{t("Open Meta for Developers, press Create App, and choose “Connect with customers through WhatsApp”. Choose or make your business portfolio.", "Meta for Developers खोलें, Create App दबाएँ और “Connect with customers through WhatsApp” चुनें। अपना business portfolio चुनें या बनाएँ।")} <Go href="https://developers.facebook.com/apps">Meta for Developers</Go></li>
          <li className={li}>{t("In WhatsApp Manager, add your own phone number under Phone numbers and enter the code that comes to it. Add a card under payment settings.", "WhatsApp Manager में Phone numbers के अंदर अपना नंबर जोड़ें और उस पर आया कोड भरें। Payment settings में कार्ड जोड़ें।")} <Go href="https://business.facebook.com/wa/manage/phone-numbers/">WhatsApp Manager</Go></li>
          <li className={li}>{t("In your app open WhatsApp, then API Setup. Copy the Phone number ID and the WhatsApp Business Account ID. The App secret is under App settings, Basic.", "अपने ऐप में WhatsApp, फिर API Setup खोलें। Phone number ID और WhatsApp Business Account ID कॉपी करें। App secret, App settings के Basic में है।")}</li>
          <li className={li}>{t("In Business settings open System users, press Add, give it full control of the app and the WhatsApp account, then press Generate token. Choose Never for the expiry and tick whatsapp_business_messaging and whatsapp_business_management.", "Business settings में System users खोलें, Add दबाएँ, ऐप और WhatsApp account का पूरा अधिकार दें, फिर Generate token दबाएँ। Expiry में Never चुनें और whatsapp_business_messaging और whatsapp_business_management पर निशान लगाएँ।")} <Go href="https://business.facebook.com/latest/settings/system_users">System users</Go></li>
          <li className={li}>{t("Verify the business in Security centre. Until then Meta allows 250 parents a day. After that 2,000, and it grows by itself.", "Security centre में कारोबार verify कराएँ। तब तक Meta दिन में 250 अभिभावकों को भेजने देता है। उसके बाद 2,000, और आगे अपने आप बढ़ता है।")}</li>
        </ol>
        <div className="mt-3 grid gap-3">
          {keyNames.map(([name, en, hindi]) => (
            <div key={name}>
              <Field label={t(en, hindi)} type={/TOKEN|SECRET/.test(name) ? "password" : "text"} inputMode={/ID$/.test(name) ? "numeric" : undefined} autoComplete="off" value={values[name] ?? ""} onChange={(event) => setValues({ ...values, [name]: event.target.value })} placeholder={from(name) === "none" ? "" : t("Saved. Type to change.", "भरा हुआ है। बदलने के लिए लिखें।")} />
              <p className="mt-1"><Badge tone={from(name) === "none" ? "red" : "green"}>{from(name) === "none" ? t("Not saved", "नहीं भरा") : from(name) === "host" ? t("From Vercel", "Vercel से") : t("Saved", "भरा है")}</Badge></p>
            </div>
          ))}
          <Btn disabled={busy || !Object.values(values).some((value) => value.trim())} onClick={() => void run(async () => { for (const [name] of keyNames) if (values[name]?.trim()) await saveServiceKey({ data: { name, value: values[name]!.trim() } }); setValues({}); toast.success(t("Saved.", "सहेजा गया।")); await reload(); })}>{t("Save", "सहेजें")}</Btn>
          <p className="text-sm text-muted">{t("Paste these only here. Never send them in a chat or put them in the code.", "इन्हें सिर्फ़ यहीं डालें। किसी चैट में न भेजें और कोड में न रखें।")}</p>
        </div>
      </Step>

      <Step n={2} done={Boolean(wa.hookAt)} title={t("Connect delivery reports", "पहुँचने की सूचना जोड़ें")}>
        <p>{t("In your app at Meta open Use cases, Customize, then Configuration. Paste these two there and press Verify and save. Then subscribe to “messages” and “message_template_status_update”.", "Meta के अपने ऐप में Use cases, Customize, फिर Configuration खोलें। ये दोनों वहाँ डालें और Verify and save दबाएँ। फिर “messages” और “message_template_status_update” को subscribe करें।")}</p>
        <CopyLine label="Callback URL" value={`${typeof location === "undefined" ? "" : location.origin}/api/whatsapp`} />
        <CopyLine label="Verify token" value={wa.verify} />
        <p className="mt-2">{wa.hookAt ? <Badge tone="green">{t("Meta has reached this address", "Meta इस पते तक पहुँचा है")}</Badge> : <Badge tone="yellow">{t("Meta has not come here yet", "Meta अभी यहाँ नहीं आया")}</Badge>}</p>
        <p className="mt-2 text-sm text-muted">{t("Set the app to Live at Meta. It asks for a privacy page, use this one:", "Meta पर ऐप को Live करें। वह privacy page माँगता है, यह दें:")} {typeof location === "undefined" ? "" : location.origin}/privacy</p>
      </Step>

      <Step n={3} done={passed + codesOk === all} title={t("Get the wording approved", "संदेश मंज़ूर कराएँ")}>
        <p>{hi ? `ऐप के ${all} संदेश, हिंदी और अंग्रेज़ी में। ${passed + codesOk} मंज़ूर हैं।` : `The app has ${all} wordings, in Hindi and English. ${passed + codesOk} are approved.`} {t("Meta may take up to a day.", "Meta को एक दिन तक लग सकता है।")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Btn disabled={busy || from("WHATSAPP_TOKEN") === "none" || from("WHATSAPP_BUSINESS_ID") === "none"} onClick={() => void run(async () => { const made = await askTemplates(); if (made.refused) toast.error(made.refused); toast.success(hi ? `${made.asked} संदेश Meta को भेजे।` : `${made.asked} wordings sent to Meta.`); await reload(); })}>{t("Send all to Meta", "सब Meta को भेजें")}</Btn>
          <Btn kind="line" disabled={busy || from("WHATSAPP_TOKEN") === "none"} onClick={() => void run(async () => { await checkTemplates(); await reload(); })}>{t("Check approval", "मंज़ूरी देखें")}</Btn>
        </div>
        {costly.length ? <p className="mt-3 rounded-xl bg-yellow-tint p-3">{t("Meta has put these under marketing, which costs more:", "Meta ने इन्हें marketing में रखा है, जो महँगा है:")} {[...new Set(costly.map((row) => WA[row.kind].title[hi ? 1 : 0]))].join(", ")}</p> : null}
        <div className="mt-3">
          {WA_KINDS.map((kind) => (
            <details key={kind} className="border-b border-line last:border-0">
              <summary className="flex min-h-13 flex-wrap items-center gap-2 py-1.5"><span className="flex-1 font-medium">{WA[kind].title[hi ? 1 : 0]}</span>{wa.templates.filter((row) => row.kind === kind).map((row) => { const [tone, name] = word(row.status); return <Badge key={row.lang} tone={tone}>{row.lang === "hi" ? "हिं" : "EN"} {name}</Badge>; })}</summary>
              <div className="grid gap-2 pb-3">{(["hi", "en"] as const).map((lang) => <Bubble key={lang} lang={lang} text={waText(kind, lang, WA[kind][lang].sample)} />)}{wa.templates.filter((row) => row.kind === kind && row.reason).map((row) => <p key={row.lang} className="text-sm text-berry">{row.lang === "hi" ? "हिं" : "EN"}: {row.reason}</p>)}</div>
            </details>
          ))}
          <div className="flex min-h-13 flex-wrap items-center gap-2 py-1.5"><span className="flex-1 font-medium">{t("Login code (OTP)", "लॉगिन कोड (OTP)")}</span>{wa.codes.map((row) => { const [tone, name] = word(row.status); return <Badge key={row.lang} tone={tone}>{row.lang === "hi" ? "हिं" : "EN"} {name}</Badge>; })}</div>
          {wa.codes.filter((row) => row.reason).map((row) => <p key={row.lang} className="pb-2 text-sm text-berry">{row.reason}</p>)}
        </div>
      </Step>

      <Step n={4} done={wa.enabled} title={t("Try it, then switch on", "आज़माएँ, फिर चालू करें")}>
        <div className="flex items-end gap-2"><div className="min-w-0 flex-1"><Field label={t("Your own mobile", "अपना मोबाइल")} inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></div><Btn kind="line" disabled={busy || !phone.trim()} onClick={() => void run(async () => { const sent = await waTest({ data: { phone, lang: hi ? "hi" : "en" } }); toast.success(hi ? `${sent.tail} वाले नंबर पर भेजा। WhatsApp देखें।` : `Sent to the number ending ${sent.tail}. Look in WhatsApp.`); await reload(); })}>{t("Send a test", "टेस्ट भेजें")}</Btn></div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Field label={t("Parents a day Meta allows", "Meta दिन में कितने अभिभावक देता है")} inputMode="numeric" value={limit} onChange={(event) => setLimit(event.target.value)} />
          <Field label={t("School pays, ₹ a message", "स्कूल देगा, ₹ हर संदेश")} inputMode="decimal" value={rupees} onChange={(event) => setRupees(event.target.value)} />
        </div>
        <p className="mt-1.5 text-sm text-muted">{t("The first message of a day goes to absent children's parents when the limit is short. The rate only fills the school's bill. It does not collect money.", "सीमा कम पड़े तो पहले अनुपस्थित बच्चों के अभिभावकों को जाता है। दर सिर्फ़ स्कूल के बिल में जुड़ती है, यहाँ से पैसा नहीं लिया जाता।")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Btn disabled={busy || (!wa.enabled && !passed)} onClick={() => void saveOwner(true)}>{wa.enabled ? t("Save", "सहेजें") : t("Switch on for schools", "स्कूलों के लिए चालू करें")}</Btn>
          {wa.enabled ? <Btn kind="line" disabled={busy} onClick={() => void saveOwner(false)}>{t("Switch off for all", "सबके लिए बंद करें")}</Btn> : null}
        </div>
        {!wa.cron ? <p className="mt-3 rounded-xl bg-yellow-tint p-3">{t("CRON_SECRET is not set on Vercel. Without it, fee reminders go only on a day when somebody opens the app.", "Vercel पर CRON_SECRET नहीं भरा है। उसके बिना फीस की याद उसी दिन जाएगी जब कोई ऐप खोले।")}</p> : null}
      </Step>

      {wa.schools.length ? <><SectionTitle title={t("Schools", "स्कूल")} /><Card>{wa.schools.map((row) => <p key={row.id} className="flex items-center justify-between gap-3 border-b border-line py-2.5 first:pt-0 last:border-0 last:pb-0"><span className="font-semibold">{row.name}</span><span className="flex items-center gap-2 text-sm text-muted">{hi ? `30 दिन में ${row.sent}` : `${row.sent} in 30 days`}<Badge tone={row.enabled ? "green" : "plain"}>{row.enabled ? t("On", "चालू") : t("Off", "बंद")}</Badge></span></p>)}</Card></> : null}
    </div>
  );
}
