import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, MessageCircle } from "lucide-react";
import { Mark } from "@/components/edu/bits";
import { Asked, Contact, FrontTop, h2, Prices, quiet, solid, wrap, type Front } from "@/components/edu/front-parts";
import { Everyone, Everything, Follow, PhoneShot } from "@/components/edu/front-story";
import { useSay } from "@/components/edu/public";
import { openFront } from "@/lib/edubharat/front-api";
import { listLiveSchools } from "@/lib/edubharat/platform-api";
import latin from "@fontsource-variable/eczar/files/eczar-latin-wght-normal.woff2?url";

const TITLE = "Edu Bharat: one app for the whole school";
const ABOUT = "The principal, teachers, parents and students use the same school app. Attendance, fees, homework, exams, admission and bus. On any phone, in Hindi and English.";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: TITLE }, { name: "description", content: ABOUT }, { property: "og:title", content: TITLE }, { property: "og:description", content: ABOUT }, { property: "og:type", content: "website" }, { name: "theme-color", content: "#ffffff" }],
    links: [{ rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous", href: latin }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Edu Bharat", applicationCategory: "BusinessApplication", operatingSystem: "Web", inLanguage: ["en", "hi"], description: ABOUT }) }],
  }),
  component: Home,
});

type LiveSchool = Awaited<ReturnType<typeof listLiveSchools>>[number];

function Home() {
  const navigate = useNavigate();
  const say = useSay();
  const { t } = say;
  const [schools, setSchools] = useState<LiveSchool[]>([]);
  const [front, setFront] = useState<Front | null>(null);
  const [org, setOrg] = useState("");
  useEffect(() => { void listLiveSchools().then(setSchools).catch(() => undefined); void openFront().then(setFront).catch(() => undefined); }, []);

  const steps: [string, string][] = [
    [t("Fill a short form", "छोटा फ़ॉर्म भरें"), t("School's name and mobile number.", "स्कूल का नाम और मोबाइल नंबर।")],
    [t("Get your school's ID", "स्कूल की आईडी पाएँ"), t("We check the school and open its office.", "हम स्कूल जाँचकर उसका दफ़्तर खोलते हैं।")],
    [t("Bring the old records", "पुराना रिकॉर्ड लाएँ"), t("From Excel, or a photo of the register.", "एक्सेल से, या रजिस्टर की फ़ोटो से।")],
    [t("Give out the logins", "लॉगिन बाँटें"), t("Teachers and parents open the app with a slip.", "शिक्षक और अभिभावक पर्ची से ऐप खोलें।")],
  ];
  const asked: [string, string][] = [
    [t("Do we need a computer?", "क्या कंप्यूटर चाहिए?"), t("No. Everything works in the phone's browser. A computer or smart TV helps with printing and the whiteboard.", "नहीं। सब कुछ फ़ोन के ब्राउज़र में चलता है। प्रिंट और व्हाइटबोर्ड के लिए कंप्यूटर या स्मार्ट टीवी अच्छा रहता है।")],
    [t("Can we bring our old data?", "क्या पुराना डेटा ला सकते हैं?"), t("Yes. Upload an Excel file, or take a photo of the register. You check every name before it is saved.", "हाँ। एक्सेल फ़ाइल डालें या रजिस्टर की फ़ोटो लें। सहेजने से पहले हर नाम आप जाँचते हैं।")],
    [t("Who can see salaries and school money?", "वेतन और स्कूल का पैसा कौन देख सकता है?"), t("Only the school's office login. Teachers, parents and students never see it.", "सिर्फ़ स्कूल के दफ़्तर का लॉगिन। शिक्षक, अभिभावक और विद्यार्थी को यह नहीं दिखता।")],
    [t("Can parents pay fees online?", "क्या फीस ऑनलाइन भर सकते हैं?"), t("Yes, by UPI to the school's own account. The office checks the payment and the receipt goes out. The money never passes through Edu Bharat.", "हाँ, UPI से सीधे स्कूल के खाते में। दफ़्तर भुगतान जाँचता है और रसीद चली जाती है। पैसा Edu Bharat से होकर नहीं जाता।")],
    [t("Are AI, calls and WhatsApp included?", "क्या एआई, कॉल और व्हाट्सऐप शामिल हैं?"), t("They are built in, and Edu Bharat switches them on for each school. Calls and messages have a charge.", "ये ऐप में बने हुए हैं और Edu Bharat हर स्कूल के लिए चालू करता है। कॉल और संदेश का शुल्क लगता है।")],
  ];
  const heroes: [string, string][] = [["marks", t("Teacher", "शिक्षक")], ["office", t("Principal", "प्रधानाचार्य")], ["card", t("Parent", "अभिभावक")]];
  return (
    <main id="home" lang={say.lang} className="front min-h-dvh overflow-x-clip">
      <FrontTop say={say} />

      <section className={`grid items-center gap-10 pt-8 pb-14 sm:pt-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12 lg:pt-14 lg:pb-20 ${wrap}`}>
        <div>
          <h1 className="text-[2.6rem] leading-[1.08] sm:text-[3.6rem] xl:text-[4rem]">{t("One app for the whole school", "पूरे स्कूल का एक ऐप")}</h1>
          <p className="mt-5 max-w-xl text-xl leading-relaxed text-muted sm:text-[1.4rem]">{t("The principal, teachers, parents and students open the same app. Each one sees their own work, on their own phone.", "प्रधानाचार्य, शिक्षक, अभिभावक और विद्यार्थी एक ही ऐप खोलते हैं। हर किसी को अपने फ़ोन पर अपना काम दिखता है।")}</p>
          <div className="mt-8 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:flex"><Link to="/register" className={solid}>{t("Add my school", "अपना स्कूल जोड़ें")}</Link><a href="#how" className={quiet}>{t("See how it works", "कैसे चलता है देखें")}</a></div>
          <p className="mt-5 text-lg text-muted">{t("Nothing to install. Hindi and English.", "कुछ इंस्टॉल नहीं करना। हिंदी और अंग्रेज़ी।")}</p>
        </div>
        <div className="relative isolate">
          <div aria-hidden className="absolute inset-x-0 top-[14%] bottom-8 -z-10 rounded-[2.5rem] bg-mint" />
          <div className="flex items-end justify-center gap-2 px-3 sm:gap-4 sm:px-6">
            {heroes.map(([shot, name], index) => (
              <figure key={shot} className={index === 1 ? "w-[38%] max-w-60" : "w-[30%] max-w-48"}>
                <PhoneShot shot={`${shot}-${say.lang}`} alt={t(`What the ${name.toLowerCase()} sees`, `${name} को यह दिखता है`)} className="max-sm:rounded-[1.1rem] max-sm:border-4" />
                <figcaption className="mt-3 text-center text-[0.95rem] font-semibold sm:text-xl">{name}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-sunk">
        <form className={`grid gap-3 py-6 md:grid-cols-[1fr_minmax(0,20rem)_auto] md:items-center md:gap-4 ${wrap}`} onSubmit={(event) => { event.preventDefault(); void navigate({ to: "/login", search: { org: org.replace(/\D/g, "").slice(0, 6) } }); }}>
          <label htmlFor="org" className="text-lg leading-snug font-semibold">{t("Is your school already here? Write its Organization ID.", "स्कूल पहले से जुड़ा है? उसकी Organization ID लिखें।")}</label>
          <input id="org" value={org} onChange={(event) => setOrg(event.target.value.toUpperCase())} autoComplete="off" placeholder="EB-482931" className="min-h-13 w-full rounded-xl border border-line !bg-white px-4 !text-lg font-semibold tracking-wide" />
          <button type="submit" className="min-h-13 rounded-xl bg-navy px-6 text-[1.05rem] font-semibold text-white transition hover:bg-[#0f1c47] active:scale-[0.98]">{t("Open my school", "मेरा स्कूल खोलें")}</button>
        </form>
      </section>

      <section id="how" className="bg-mint py-16 lg:py-24">
        <div className={wrap}><h2 className={h2}>{t("Do it once, and everyone has it", "एक बार करें, सबको मिल जाए")}</h2><p className="mt-3 max-w-2xl text-xl leading-snug text-muted">{t("Choose a job and see where it goes.", "एक काम चुनें और देखें वह कहाँ-कहाँ पहुँचता है।")}</p><Follow say={say} /></div>
      </section>

      <section id="people" className={`pt-16 lg:pt-24 ${wrap}`}><h2 className={h2}>{t("Who does what in the app", "ऐप में किसका क्या काम")}</h2><p className="mt-3 max-w-2xl text-xl leading-snug text-muted">{t("A parent sees only their own child. Salaries and school money stay with the office.", "अभिभावक को सिर्फ़ अपना बच्चा दिखता है। वेतन और स्कूल का पैसा सिर्फ़ दफ़्तर को।")}</p><Everyone say={say} /></section>

      <section id="features" className={`pt-16 lg:pt-24 ${wrap}`}><h2 className={h2}>{t("Everything in it", "इसमें क्या-क्या है")}</h2><Everything say={say} /></section>

      <section id="start" className="mt-16 bg-sunk py-16 lg:mt-24 lg:py-24">
        <div className={`grid items-center gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16 ${wrap}`}>
          <div><h2 className={h2}>{t("Start in four steps", "चार क़दम में शुरू")}</h2>
            <ol className="mt-8 grid gap-6">{steps.map(([name, line], index) => <li key={name} className="flex gap-5"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-green font-[Eczar] text-2xl font-semibold text-white tabular-nums">{index + 1}</span><div><h3 className="text-xl font-semibold sm:text-2xl">{name}</h3><p className="mt-0.5 text-lg leading-snug text-muted">{line}</p></div></li>)}</ol>
            <Link to="/register" className={`mt-8 ${solid}`}>{t("Add my school", "अपना स्कूल जोड़ें")}</Link>
          </div>
          <div className="grid gap-4">{[front?.photos.school || "/photos/classroom.webp", front?.photos.teacher || ""].filter(Boolean).map((photo) => <img key={photo} src={photo} width={1080} height={709} loading="lazy" decoding="async" alt="" className="aspect-[4/3] w-full rounded-3xl object-cover" />)}</div>
        </div>
      </section>

      <section id="pricing" className={`pt-16 lg:pt-24 ${wrap}`}><h2 className={h2}>{t("Three plans", "तीन प्लान")}</h2><p className="mt-3 max-w-xl text-xl leading-snug text-muted">{t("Start small and move up when the school is ready.", "छोटे से शुरू करें, स्कूल तैयार हो तब आगे बढ़ें।")}</p><Prices say={say} front={front} /></section>

      {front?.quotes.length ? (
        <section id="words" className={`pt-16 lg:pt-28 ${wrap}`}><h2 className={h2}>{t("In the schools' own words", "स्कूलों की अपनी बात")}</h2>
          <div className="mt-8 grid gap-10 md:grid-cols-2 lg:grid-cols-3">{front.quotes.map((quote) => <figure key={quote.name + quote.words} className="rise border-l-2 border-green pl-5"><blockquote className="text-xl leading-relaxed">{quote.words}</blockquote><figcaption className="mt-4"><strong className="block">{quote.name}</strong><span className="text-muted">{[quote.role, quote.school].filter(Boolean).join(", ")}</span></figcaption></figure>)}</div>
        </section>
      ) : null}

      {schools.length ? (
        <section id="schools" className={`pt-16 lg:pt-28 ${wrap}`}><h2 className={h2}>{t("Schools on Edu Bharat", "Edu Bharat पर स्कूल")}</h2>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{schools.map((school) => (
            <Link key={school.orgCode} to="/login" search={{ org: school.orgCode }} className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:shadow-lift">
              <span className="grid h-13 w-13 shrink-0 place-items-center overflow-hidden rounded-xl text-2xl font-bold text-white" style={{ background: school.color }}>{school.logoUrl ? <img src={school.logoUrl} alt="" className="h-full w-full object-cover" /> : school.displayName.slice(0, 1)}</span>
              <span className="min-w-0 flex-1"><span className="block text-lg leading-tight font-semibold">{school.displayName}</span><span className="block text-muted">{school.city}</span></span><ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
            </Link>
          ))}</div>
        </section>
      ) : null}

      <section id="faq" className={`grid gap-8 py-16 lg:grid-cols-[1fr_1.6fr] lg:gap-16 lg:py-24 ${wrap}`}><h2 className={h2}>{t("Questions schools ask", "स्कूल जो पूछते हैं")}</h2><Asked rows={asked} /></section>

      <section id="contact" className="bg-navy py-16 text-white lg:py-24"><div className={wrap}><Contact say={say} front={front} /></div></section>

      <footer className="bg-[#0f1b42] text-white">
        <div className={`grid gap-8 py-12 sm:grid-cols-[1.4fr_1fr_1fr] ${wrap}`}>
          <div><p className="flex items-center gap-2.5 text-xl font-bold"><Mark className="h-9 w-9" />Edu Bharat</p><p className="mt-3 max-w-xs text-lg leading-snug text-white/75">{t("One app for the whole school.", "पूरे स्कूल का एक ऐप।")}</p></div>
          <nav aria-label={t("On this page", "इस पेज पर")} className="grid content-start">{([["#how", t("How it works", "कैसे चलता है")], ["#features", t("Everything in it", "क्या-क्या है")], ["#pricing", t("Price", "क़ीमत")], ["#contact", t("Talk to us", "हमसे बात करें")]] as const).map(([href, name]) => <a key={href} href={href} className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{name}</a>)}</nav>
          <nav aria-label={t("More pages", "और पेज")} className="grid content-start"><Link to="/register" className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{t("Register a school", "स्कूल जोड़ें")}</Link><Link to="/admit" search={{ org: "" }} className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{t("Take admission", "प्रवेश लें")}</Link><Link to="/login" search={{ org: "" }} className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{t("Sign in", "लॉगिन")}</Link><Link to="/privacy" className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{t("Privacy", "निजता")}</Link></nav>
        </div>
      </footer>
      {front?.whatsapp ? <a href={`https://wa.me/91${front.whatsapp}?text=${encodeURIComponent(t("Namaste, I want to know about Edu Bharat for our school.", "नमस्ते, मुझे अपने स्कूल के लिए Edu Bharat के बारे में जानना है।"))}`} target="_blank" rel="noreferrer" aria-label={t("Write to us on WhatsApp", "व्हाट्सऐप पर लिखें")} className="fixed right-4 bottom-4 z-30 grid h-15 w-15 place-items-center rounded-full bg-green text-white shadow-[0_16px_32px_-10px_rgb(11_122_85/0.8)] transition hover:scale-105 active:scale-95"><MessageCircle aria-hidden className="h-7 w-7" /></a> : null}
    </main>
  );
}
