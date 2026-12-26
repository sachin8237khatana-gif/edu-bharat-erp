import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronDown, Mail, MapPin, Menu, MessageCircle, Phone, Smartphone, X, type LucideIcon } from "lucide-react";
import { askDemo, type openFront } from "@/lib/edubharat/front-api";
import { PLAN_IDS, type PlanId } from "@/lib/edubharat/front";
import { Mark } from "./bits";
import { LangSwitch, type Speech } from "./public";
import { useBusyPlain } from "./use-plain";

export type Front = Awaited<ReturnType<typeof openFront>>;
export const wrap = "mx-auto w-full max-w-[76rem] px-4 sm:px-6";
export const h2 = "text-[2.05rem] leading-[1.12] sm:text-[2.7rem]";
export const solid = "inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-green px-6 text-[1.05rem] font-semibold text-white transition hover:bg-[#096647] active:scale-[0.98]";
export const quiet = "inline-flex min-h-13 items-center justify-center gap-2 rounded-xl border border-[#b9c4da] bg-surface px-6 text-[1.05rem] font-semibold text-ink transition hover:border-navy hover:bg-sunk active:scale-[0.98]";

/* ---------- Top ---------- */

export function FrontTop({ say }: { say: Speech }) {
  const { t } = say;
  const [open, setOpen] = useState(false);
  const [down, setDown] = useState(false);
  useEffect(() => { const look = () => setDown(window.scrollY > 12); look(); window.addEventListener("scroll", look, { passive: true }); return () => window.removeEventListener("scroll", look); }, []);
  useEffect(() => { if (!open) return; const key = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); }; window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, [open]);
  const links: [string, string][] = [["#how", t("How it works", "कैसे चलता है")], ["#people", t("Who does what", "किसका क्या काम")], ["#features", t("Everything in it", "क्या-क्या है")], ["#start", t("How to start", "शुरू कैसे करें")], ["#pricing", t("Price", "क़ीमत")], ["#faq", t("Questions", "सवाल")]];
  return (
    <header className={`sticky top-0 z-40 border-b bg-surface/95 backdrop-blur transition-colors ${down || open ? "border-line" : "border-transparent"}`}>
      <div className={`flex h-16 items-center gap-3 lg:h-19 ${wrap}`}>
        <a href="#home" className="flex min-h-11 items-center gap-2.5 text-xl font-bold whitespace-nowrap"><Mark className="h-9 w-9" />Edu Bharat</a>
        <nav aria-label={t("Page sections", "पेज के हिस्से")} className="ml-auto hidden items-center xl:flex">
          {links.map(([href, name]) => <a key={href} href={href} className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-muted transition-colors hover:text-ink">{name}</a>)}
        </nav>
        <div className="ml-auto flex items-center gap-2 xl:ml-3">
          <LangSwitch lang={say.lang} choose={say.choose} className="bg-sunk" />
          <Link to="/login" search={{ org: "" }} className="hidden min-h-11 items-center rounded-xl px-3 font-semibold hover:bg-sunk sm:inline-flex">{t("Sign in", "लॉगिन")}</Link>
          <a href="#contact" className="hidden min-h-11 items-center rounded-xl bg-navy px-4 font-semibold whitespace-nowrap text-white transition hover:bg-[#0f1c47] sm:inline-flex">{t("Talk to us", "हमसे बात करें")}</a>
          <button type="button" aria-expanded={open} aria-controls="front-menu" aria-label={open ? t("Close menu", "मेन्यू बंद करें") : t("Open menu", "मेन्यू खोलें")} onClick={() => setOpen(!open)} className="grid h-11 w-11 place-items-center rounded-xl border border-line xl:hidden">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </div>
      {open ? (
        <nav id="front-menu" aria-label={t("Menu", "मेन्यू")} className="absolute inset-x-0 top-full border-b border-line bg-surface px-4 pb-5 shadow-lift xl:hidden">
          {links.map(([href, name]) => <a key={href} href={href} onClick={() => setOpen(false)} className="flex min-h-13 items-center border-b border-line text-lg font-medium">{name}</a>)}
          <div className="mt-4 grid grid-cols-2 gap-2.5"><Link to="/login" search={{ org: "" }} className={quiet}>{t("Sign in", "लॉगिन")}</Link><a href="#contact" onClick={() => setOpen(false)} className={`${solid} px-3 whitespace-nowrap`}>{t("Talk to us", "हमसे बात करें")}</a></div>
        </nav>
      ) : null}
    </header>
  );
}

/* ---------- Price ---------- */

export function Prices({ say, front }: { say: Speech; front: Front | null }) {
  const { t } = say;
  const plans: Record<PlanId, { name: string; who: string; has: string[] }> = {
    basic: { name: t("Basic", "बेसिक"), who: t("For a school leaving paper registers", "काग़ज़ के रजिस्टर छोड़ने वाले स्कूल के लिए"), has: [t("Students and admissions", "विद्यार्थी और प्रवेश"), t("Attendance and homework", "हाज़िरी और गृहकार्य"), t("Fees and receipts", "फीस और रसीद"), t("Parent and student login", "अभिभावक और विद्यार्थी लॉगिन")] },
    standard: { name: t("Standard", "स्टैंडर्ड"), who: t("For a school that wants every desk in one place", "जो स्कूल पूरा दफ़्तर एक जगह चाहे"), has: [t("Everything in Basic", "बेसिक का सब कुछ"), t("Exams, OMR and report cards", "परीक्षा, ओएमआर और रिपोर्ट कार्ड"), t("Timetable, staff and salary", "समय-सारणी, स्टाफ़ और वेतन"), t("Library, bus and stock", "पुस्तकालय, बस और सामान")] },
    premium: { name: t("Premium", "प्रीमियम"), who: t("For a school that wants AI to share the work", "जो स्कूल एआई से काम हल्का चाहे"), has: [t("Everything in Standard", "स्टैंडर्ड का सब कुछ"), t("AI teacher, scans and reports", "एआई शिक्षक, स्कैन और रिपोर्ट"), t("Live classes, slides and board", "लाइव कक्षा, स्लाइड और बोर्ड"), t("WhatsApp messages and calls", "व्हाट्सऐप संदेश और कॉल")] },
  };
  return (
    <div className="mt-9 grid items-stretch gap-4 lg:grid-cols-3">
      {PLAN_IDS.map((id) => {
        const plan = plans[id];
        const set = front?.prices[id];
        const main = id === "standard";
        return (
          <article key={id} className={`rise flex flex-col rounded-3xl p-6 transition duration-300 hover:-translate-y-1 sm:p-7 ${main ? "bg-navy text-white shadow-[0_40px_70px_-40px_rgb(19_31_69/0.7)]" : "border border-line bg-surface"}`}>
            <h3 className="text-2xl font-semibold">{plan.name}</h3>
            <p className={`mt-1 leading-snug ${main ? "text-white/80" : "text-muted"}`}>{plan.who}</p>
            <p className="mt-5 text-[2rem] leading-none font-bold">{set?.price || t("Ask for the price", "क़ीमत पूछें")}</p>
            <p className={`mt-1.5 min-h-6 ${main ? "text-white/80" : "text-muted"}`}>{set?.note || (set?.price ? "" : t("It depends on the number of students.", "यह विद्यार्थियों की संख्या पर है।"))}</p>
            <ul className="mt-5 mb-7 grid gap-2.5">{plan.has.map((line) => <li key={line} className="flex items-start gap-2.5"><Check aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 ${main ? "text-[#6fdcb2]" : "text-green"}`} />{line}</li>)}</ul>
            <a href="#contact" className={`mt-auto ${main ? "inline-flex min-h-13 items-center justify-center rounded-xl bg-white px-6 text-[1.05rem] font-semibold text-navy transition hover:bg-mint active:scale-[0.98]" : quiet}`}>{t(`Talk about ${plan.name}`, `${plan.name} के बारे में बात करें`)}</a>
          </article>
        );
      })}
    </div>
  );
}

/* ---------- Questions and contact ---------- */

export function Asked({ rows }: { rows: [string, string][] }) {
  return (
    <div className="border-t border-line">
      {rows.map(([question, answer]) => (
        <details key={question} className="group border-b border-line">
          <summary className="flex min-h-17 items-center justify-between gap-4 py-3 text-xl leading-tight font-semibold">{question}<ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" /></summary>
          <p className="max-w-2xl pb-6 text-lg leading-relaxed text-muted">{answer}</p>
        </details>
      ))}
    </div>
  );
}

export function Contact({ say, front }: { say: Speech; front: Front | null }) {
  const { t } = say;
  const { busy, run } = useBusyPlain();
  const [sent, setSent] = useState(false);
  const input = "mt-1.5 block min-h-13 w-full rounded-xl border border-line px-4 text-ink";
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "");
    void run(async () => { await askDemo({ data: { name: get("name"), school: get("school"), phone: get("phone"), city: get("city"), students: get("students"), message: get("message"), website: get("website") } }); setSent(true); });
  };
  const ways: [LucideIcon, string, string, string][] = front ? ([
    [MessageCircle, "WhatsApp", front.whatsapp ? `+91 ${front.whatsapp}` : "", `https://wa.me/91${front.whatsapp}`], [Phone, t("Call", "फ़ोन"), front.phone, `tel:${front.phone.replace(/[^\d+]/g, "")}`],
    [Mail, t("Email", "ईमेल"), front.email, `mailto:${front.email}`], [MapPin, t("Office", "दफ़्तर"), front.address, ""],
  ] as [LucideIcon, string, string, string][]).filter(([, , value]) => value) : [];
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
      <div>
        <h2 className={h2}>{t("Talk to us", "हमसे बात करें")}</h2>
        <p className="mt-4 max-w-md text-xl leading-snug text-white/80">{t("Leave your number. We will call, show how the app works, and answer your questions.", "अपना नंबर छोड़ दें। हम फ़ोन करेंगे, ऐप चलाकर दिखाएँगे और आपके सवालों का जवाब देंगे।")}</p>
        {ways.length ? <ul className="mt-8 grid gap-1">{ways.map(([Icon, name, value, href]) => <li key={name}>{href ? <a href={href} className="inline-flex min-h-13 items-center gap-3.5 text-lg hover:underline"><Icon aria-hidden className="h-5 w-5 text-[#6fdcb2]" /><span className="sr-only">{name}: </span>{value}</a> : <p className="flex min-h-13 items-center gap-3.5 text-lg"><Icon aria-hidden className="h-5 w-5 shrink-0 text-[#6fdcb2]" />{value}</p>}</li>)}</ul> : null}
        <p className="mt-8 flex items-center gap-3 text-white/80"><Smartphone aria-hidden className="h-5 w-5 shrink-0" />{t("Decided already?", "मन बना लिया?")} <Link to="/register" className="inline-flex min-h-11 items-center font-semibold text-white underline underline-offset-4">{t("Register the school", "स्कूल जोड़ें")}</Link></p>
      </div>
      {sent ? (
        <div role="status" className="grid content-center rounded-3xl bg-surface p-7 text-ink sm:p-10"><span className="grid h-14 w-14 place-items-center rounded-full bg-mint text-green"><Check aria-hidden className="h-7 w-7" /></span><h3 className="mt-5 text-2xl font-semibold">{t("Your request has reached us", "आपका अनुरोध मिल गया")}</h3><p className="mt-2 text-lg leading-snug text-muted">{t("We will call the number you gave to fix a time.", "समय तय करने के लिए हम दिए गए नंबर पर फ़ोन करेंगे।")}</p></div>
      ) : (
        <form onSubmit={send} className="grid gap-4 rounded-3xl bg-surface p-5 text-ink sm:grid-cols-2 sm:p-8">
          <label className="font-medium">{t("Your name", "आपका नाम")}<input name="name" required minLength={2} maxLength={80} autoComplete="name" className={input} /></label>
          <label className="font-medium">{t("Mobile number", "मोबाइल नंबर")}<input name="phone" required inputMode="tel" autoComplete="tel" maxLength={16} className={input} /></label>
          <label className="font-medium sm:col-span-2">{t("School's name", "स्कूल का नाम")}<input name="school" required minLength={2} maxLength={120} autoComplete="organization" className={input} /></label>
          <label className="font-medium">{t("City or village", "शहर या गाँव")}<input name="city" maxLength={80} autoComplete="address-level2" className={input} /></label>
          <label className="font-medium">{t("How many students?", "कितने विद्यार्थी?")}<select name="students" defaultValue="" className={input}><option value="">{t("Choose", "चुनें")}</option>{["1-200", "200-500", "500-1000", "1000+"].map((size) => <option key={size}>{size}</option>)}</select></label>
          <label className="font-medium sm:col-span-2">{t("Anything we should know?", "कुछ और बताना है?")}<textarea name="message" maxLength={600} rows={3} className={`${input} py-3`} /></label>
          <label aria-hidden className="absolute -left-[999rem]">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          <button type="submit" disabled={busy} className={`${solid} disabled:opacity-60 sm:col-span-2`}>{busy ? t("Sending…", "भेज रहे हैं…") : t("Ask for a call", "फ़ोन के लिए कहें")}</button>
          <p className="text-sm text-muted sm:col-span-2">{t("We use these details only to call you about Edu Bharat.", "यह जानकारी सिर्फ़ Edu Bharat के बारे में फ़ोन करने के लिए है।")}</p>
        </form>
      )}
    </div>
  );
}
