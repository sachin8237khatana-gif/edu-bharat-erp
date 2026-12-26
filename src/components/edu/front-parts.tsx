import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, BookOpen, Bus, CalendarCheck, ChartColumn, Check, ChevronDown, ClipboardPen, GraduationCap, House, IndianRupee, Mail, MapPin, Menu, MessageCircle, MessagesSquare, Phone, Presentation, Smartphone, Users, Wallet, BriefcaseBusiness, X, type LucideIcon } from "lucide-react";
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
  const links: [string, string][] = [["#home", t("Home", "होम")], ["#features", t("Features", "सुविधाएँ")], ["#solutions", t("Solutions", "किसके लिए")], ["#pricing", t("Pricing", "क़ीमत")], ["#about", t("About us", "हमारे बारे में")], ["#contact", t("Contact", "संपर्क")]];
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
          <a href="#contact" className="hidden min-h-11 items-center rounded-xl bg-navy px-4 font-semibold whitespace-nowrap text-white transition hover:bg-[#0f1c47] sm:inline-flex">{t("Book a demo", "डेमो बुक करें")}</a>
          <button type="button" aria-expanded={open} aria-controls="front-menu" aria-label={open ? t("Close menu", "मेन्यू बंद करें") : t("Open menu", "मेन्यू खोलें")} onClick={() => setOpen(!open)} className="grid h-11 w-11 place-items-center rounded-xl border border-line xl:hidden">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </div>
      {open ? (
        <nav id="front-menu" aria-label={t("Menu", "मेन्यू")} className="absolute inset-x-0 top-full border-b border-line bg-surface px-4 pb-5 shadow-lift xl:hidden">
          {links.map(([href, name]) => <a key={href} href={href} onClick={() => setOpen(false)} className="flex min-h-13 items-center border-b border-line text-lg font-medium">{name}</a>)}
          <div className="mt-4 grid grid-cols-2 gap-2.5"><Link to="/login" search={{ org: "" }} className={quiet}>{t("Sign in", "लॉगिन")}</Link><a href="#contact" onClick={() => setOpen(false)} className={`${solid} px-3 whitespace-nowrap`}>{t("Book a demo", "डेमो बुक करें")}</a></div>
        </nav>
      ) : null}
    </header>
  );
}

/* ---------- Features ---------- */

export function Features({ say }: { say: Speech }) {
  const { t } = say;
  const small: [LucideIcon, string, string][] = [
    [Users, t("Student management", "विद्यार्थी प्रबंधन"), t("Admission form to transfer certificate, one record for each child.", "प्रवेश फ़ॉर्म से टीसी तक, हर बच्चे का एक रिकॉर्ड।")],
    [GraduationCap, t("Teacher management", "शिक्षक प्रबंधन"), t("Classes, subjects, timetable and homework in one login.", "कक्षा, विषय, समय-सारणी और गृहकार्य एक लॉगिन में।")],
    [CalendarCheck, t("Attendance management", "हाज़िरी प्रबंधन"), t("One tap for the class, or a photo of the register.", "पूरी कक्षा एक टैप में, या रजिस्टर की फ़ोटो से।")],
    [ClipboardPen, t("Examination management", "परीक्षा प्रबंधन"), t("Question papers, OMR sheets, marks and report cards.", "प्रश्न पत्र, ओएमआर शीट, अंक और रिपोर्ट कार्ड।")],
    [BookOpen, t("Library management", "पुस्तकालय प्रबंधन"), t("Who has which book, and when it is due back.", "कौन सी किताब किसके पास है और कब लौटेगी।")],
    [Bus, t("Transport management", "बस प्रबंधन"), t("Routes, stops, and the bus on a live map.", "रूट, ठहराव और नक़्शे पर चलती बस।")],
    [MessagesSquare, t("Parent communication", "अभिभावक से बातचीत"), t("Messages, notices and meeting times in the app.", "संदेश, सूचना और मीटिंग का समय ऐप में।")],
    [BriefcaseBusiness, t("Staff management", "स्टाफ़ प्रबंधन"), t("Leave, salary slips and documents, seen by the office only.", "छुट्टी, वेतन पर्ची और काग़ज़, सिर्फ़ दफ़्तर को दिखें।")],
    [IndianRupee, t("Online fee collection", "ऑनलाइन फीस"), t("Parents pay on the school's own UPI. The office checks it and gives the receipt.", "अभिभावक स्कूल के UPI पर भरें। दफ़्तर जाँचकर रसीद दे।")],
  ];
  const big = "rise group flex flex-col justify-between gap-6 overflow-hidden rounded-3xl p-6 sm:p-7";
  return (
    <div className="mt-9 grid gap-4 lg:grid-cols-3">
      <article className={`${big} bg-navy text-white`}>
        <div><h3 className="text-2xl font-semibold">{t("Fee management", "फीस प्रबंधन")}</h3><p className="mt-1.5 text-lg leading-snug text-white/80">{t("Class fees, instalments, concessions, receipts and what is left to collect.", "कक्षा की फीस, किस्त, छूट, रसीद और कितना बाक़ी है।")}</p></div>
        <div className="rounded-2xl bg-white p-4 text-ink transition-transform duration-300 group-hover:-translate-y-1.5">
          <p className="flex justify-between text-sm text-muted"><span>{t("Receipt 2417", "रसीद 2417")}</span><span>{t("12 December", "12 दिसंबर")}</span></p>
          <p className="mt-2 flex items-end justify-between border-b border-dashed border-line pb-3"><span className="font-semibold">{t("Tuition fee, part 2 of 3", "शिक्षण शुल्क, 3 में से 2री किस्त")}</span><strong className="text-xl tabular-nums">₹4,500</strong></p>
          <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-green"><Check aria-hidden className="h-4 w-4" />{t("Received by UPI", "UPI से मिली")}</p>
        </div>
      </article>
      <article className={`${big} bg-[#0b7a55] text-white`}>
        <div><h3 className="text-2xl font-semibold">{t("WhatsApp notifications", "व्हाट्सऐप सूचना")}</h3><p className="mt-1.5 text-lg leading-snug text-white/85">{t("Attendance and fee messages go to the parent by themselves. Nothing else, so nobody mutes them.", "हाज़िरी और फीस के संदेश अपने आप जाते हैं। सिर्फ़ यही दो, ताकि कोई म्यूट न करे।")}</p></div>
        <div className="grid gap-2 transition-transform duration-300 group-hover:-translate-y-1.5">
          <p className="mr-8 rounded-2xl rounded-tl-md bg-white p-3.5 leading-snug text-ink">{t("Namaste. ₹4,500 received for Kabir, class 8. Receipt 2417.", "नमस्ते। कबीर, कक्षा 8 की ₹4,500 फीस मिल गई। रसीद 2417।")}<span className="mt-0.5 block text-right text-xs text-muted">10:42</span></p>
          <p className="mr-8 rounded-2xl rounded-tl-md bg-white p-3.5 leading-snug text-ink">{t("The next part of ₹4,500 is due on 10 January.", "अगली किस्त ₹4,500 की तारीख़ 10 जनवरी है।")}<span className="mt-0.5 block text-right text-xs text-muted">09:00</span></p>
        </div>
      </article>
      <article className={`${big} bg-mint`}>
        <div><h3 className="text-2xl font-semibold">{t("Reports and analytics", "रिपोर्ट और आँकड़े")}</h3><p className="mt-1.5 text-lg leading-snug text-muted">{t("One day, one month or the whole year. A report is written every evening.", "एक दिन, एक महीना या पूरा साल। हर शाम रिपोर्ट अपने आप।")}</p></div>
        <div className="rounded-2xl bg-white p-4 transition-transform duration-300 group-hover:-translate-y-1.5">
          <p className="text-sm text-muted">{t("Average marks by class", "कक्षा से औसत अंक")}</p>
          <div className="mt-3 flex h-28 items-end gap-2.5" role="img" aria-label={t("Bars for classes 6 to 10: 71, 64, 77, 69 and 74 percent", "कक्षा 6 से 10: 71, 64, 77, 69 और 74 प्रतिशत")}>{[[6, 71], [7, 64], [8, 77], [9, 69], [10, 74]].map(([label, value]) => <span key={label} className="flex h-full flex-1 flex-col justify-end text-center text-sm tabular-nums"><span className="font-semibold">{value}</span><span className="front-grow mt-1 block rounded-t-[4px] bg-green" style={{ height: `${value! * 0.72}%` }} /><span className="mt-1 text-muted">{label}</span></span>)}</div>
        </div>
      </article>
      <ul className="grid gap-x-10 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-3">
        {small.map(([Icon, title, line]) => (
          <li key={title} className="rise group flex gap-4 border-b border-line py-6">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-sunk text-navy transition-colors duration-300 group-hover:bg-green group-hover:text-white"><Icon aria-hidden className="h-6 w-6" strokeWidth={1.8} /></span>
            <div><h3 className="text-xl leading-tight font-semibold">{title}</h3><p className="mt-1 leading-snug text-muted">{line}</p></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Phones ---------- */

function PhoneFrame({ shot, alt, className = "" }: { shot: string; alt: string; className?: string }) {
  return <div className={`aspect-[390/800] overflow-hidden rounded-[2.4rem] border-[9px] border-[#0e1836] bg-sunk shadow-[0_40px_70px_-34px_rgb(19_31_69/0.6)] ${className}`}><img key={shot} src={`/front/${shot}.webp`} width={390} height={800} loading="lazy" decoding="async" alt={alt} className="land-in block h-full w-full object-cover object-top" /></div>;
}

/** The app's real screens. The chosen one stands in front, the two beside it behind. */
export function Phones({ say }: { say: Speech }) {
  const { t, lang } = say;
  const list: [string, LucideIcon, string, string][] = [
    ["student", GraduationCap, t("Student app", "विद्यार्थी ऐप"), t("Books, homework, live class and an AI teacher.", "किताबें, गृहकार्य, लाइव कक्षा और एआई शिक्षक।")],
    ["parent", House, t("Parent app", "अभिभावक ऐप"), t("Only their own child. Two or three children in one login.", "सिर्फ़ अपना बच्चा। दो-तीन बच्चे हों तो एक ही लॉगिन।")],
    ["teacher", Presentation, t("Teacher app", "शिक्षक ऐप"), t("The day's periods and work, ready in the morning.", "दिन की घंटियाँ और काम, सुबह से तैयार।")],
    ["fees", Wallet, t("Fee payment", "फीस भरना"), t("What is due, the last date, and every old receipt.", "कितनी बाक़ी, आख़िरी तारीख़ और पुरानी सब रसीदें।")],
    ["attendance", ChartColumn, t("Attendance", "हाज़िरी"), t("How each class is doing, at a glance.", "हर कक्षा का हाल, एक नज़र में।")],
    ["notice", Bell, t("Notifications", "सूचनाएँ"), t("Everything new from the school in one list.", "स्कूल की हर नई बात एक सूची में।")],
  ];
  const [at, setAt] = useState(1);
  const n = list.length;
  const near = (by: number) => list[(at + by + n) % n]!;
  const row = useRef<HTMLDivElement>(null);
  return (
    <div className="mt-8 grid items-center gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
      <div ref={row} role="group" aria-label={t("Choose a screen", "स्क्रीन चुनें")} className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:grid lg:gap-0 lg:px-0">
        {list.map(([id, Icon, name, line], index) => (
          <button key={id} type="button" aria-pressed={at === index} onClick={(event) => { setAt(index); const box = row.current; if (box && box.scrollWidth > box.clientWidth) box.scrollTo({ left: event.currentTarget.offsetLeft - 60, behavior: "smooth" }); }} className={`flex shrink-0 items-center gap-3 rounded-full border px-4 py-2 text-left transition lg:rounded-2xl lg:border-0 lg:px-4 lg:py-3.5 ${at === index ? "border-navy bg-navy text-white lg:bg-surface lg:text-ink lg:shadow-lift" : "border-line bg-surface lg:bg-transparent lg:hover:bg-surface/60"}`}>
            <span className={`hidden h-11 w-11 shrink-0 place-items-center rounded-xl lg:grid ${at === index ? "bg-green text-white" : "bg-surface text-navy"}`}><Icon aria-hidden className="h-5 w-5" /></span>
            <span><span className="block font-semibold whitespace-nowrap lg:text-lg">{name}</span><span className="hidden leading-snug text-muted lg:block">{line}</span></span>
          </button>
        ))}
      </div>
      <div className="relative mx-auto grid w-full max-w-[34rem] place-items-center py-4">
        <PhoneFrame shot={`${near(-1)[0]}-${lang}`} alt="" className="absolute left-0 hidden w-[38%] -rotate-3 opacity-70 sm:block" />
        <PhoneFrame shot={`${near(1)[0]}-${lang}`} alt="" className="absolute right-0 hidden w-[38%] rotate-3 opacity-70 sm:block" />
        <PhoneFrame shot={`${list[at]![0]}-${lang}`} alt={t(`Edu Bharat on a phone: ${list[at]![2]}`, `फ़ोन पर Edu Bharat: ${list[at]![2]}`)} className="relative w-[17rem] max-w-[80vw]" />
        <p aria-live="polite" className="mt-5 min-h-12 max-w-xs text-center text-lg leading-snug lg:hidden">{list[at]![3]}</p>
      </div>
    </div>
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
        <h2 className={h2}>{t("See it with your own school's data", "अपने स्कूल के डेटा के साथ देखें")}</h2>
        <p className="mt-4 max-w-md text-xl leading-snug text-white/80">{t("Leave a number. We call, show the app on your phone, and answer what your office wants to know.", "नंबर छोड़ दें। हम फ़ोन करके आपके फ़ोन पर ऐप दिखाएँगे और दफ़्तर के हर सवाल का जवाब देंगे।")}</p>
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
          <button type="submit" disabled={busy} className={`${solid} disabled:opacity-60 sm:col-span-2`}>{busy ? t("Sending…", "भेज रहे हैं…") : t("Book a free demo", "मुफ़्त डेमो बुक करें")}</button>
          <p className="text-sm text-muted sm:col-span-2">{t("We use these details only to call you about Edu Bharat.", "यह जानकारी सिर्फ़ Edu Bharat के बारे में फ़ोन करने के लिए है।")}</p>
        </form>
      )}
    </div>
  );
}
