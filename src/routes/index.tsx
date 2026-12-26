import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Clock, Gauge, Globe, Layers, MessageCircle, ShieldCheck, Smile, type LucideIcon } from "lucide-react";
import { Mark } from "@/components/edu/bits";
import { Dash, Floats, LiveDash } from "@/components/edu/front-dash";
import { Asked, Contact, Features, FrontTop, h2, Phones, Prices, quiet, solid, wrap, type Front } from "@/components/edu/front-parts";
import { useSay } from "@/components/edu/public";
import { openFront } from "@/lib/edubharat/front-api";
import { listLiveSchools } from "@/lib/edubharat/platform-api";
import latin from "@fontsource-variable/eczar/files/eczar-latin-wght-normal.woff2?url";

const TITLE = "Edu Bharat: school management software for the whole school";
const ABOUT = "Students, teachers, attendance, fees, exams, transport and parents in one school ERP. On any phone, in Hindi and English.";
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

  const roles: [string, string][] = [
    [t("Principals and owners", "प्रधानाचार्य और मालिक"), t("Fees, staff and results of the whole school on one screen, from anywhere.", "पूरे स्कूल की फीस, स्टाफ़ और परिणाम एक स्क्रीन पर, कहीं से भी।")],
    [t("The school office", "स्कूल का दफ़्तर"), t("Admissions, receipts, ID cards, certificates and government forms from one record.", "प्रवेश, रसीद, पहचान पत्र, प्रमाणपत्र और सरकारी फ़ॉर्म एक ही रिकॉर्ड से।")],
    [t("Teachers", "शिक्षक"), t("Homework, marks, question papers and live class on their own phone.", "गृहकार्य, अंक, प्रश्न पत्र और लाइव कक्षा अपने फ़ोन पर।")],
    [t("Parents and students", "अभिभावक और विद्यार्थी"), t("Their own studies, fees and bus, and a way to write to the school.", "अपनी पढ़ाई, फीस और बस, और स्कूल को संदेश लिखने का रास्ता।")],
    [t("Coaching centres", "कोचिंग संस्थान"), t("Batches with their own time, teacher and fee.", "अलग समय, शिक्षक और फीस वाले बैच।")],
  ];
  const why: [LucideIcon, string, string][] = [
    [Smile, t("Easy to use", "चलाना आसान"), t("Big buttons and plain words, in Hindi or English.", "बड़े बटन और सीधे शब्द, हिंदी या अंग्रेज़ी में।")],
    [ShieldCheck, t("Secure data", "सुरक्षित डेटा"), t("Each school's data is separate. A parent sees only their own child.", "हर स्कूल का डेटा अलग। अभिभावक को सिर्फ़ अपना बच्चा दिखे।")],
    [Clock, t("Time saving", "समय की बचत"), t("Write once. Receipts, lists and report cards make themselves.", "एक बार लिखें। रसीद, सूची और रिपोर्ट कार्ड ख़ुद बनें।")],
    [Gauge, t("Real-time reports", "उसी पल रिपोर्ट"), t("Open the app and see what the office saved a minute ago.", "ऐप खोलें और दफ़्तर ने एक मिनट पहले जो लिखा, वह देखें।")],
    [Globe, t("Anywhere access", "कहीं से भी"), t("Any phone, tablet or computer with a browser.", "ब्राउज़र वाला कोई भी फ़ोन, टैबलेट या कंप्यूटर।")],
    [Layers, t("Complete school management", "पूरा स्कूल एक जगह"), t("From the first enquiry to the transfer certificate.", "पहली पूछताछ से टीसी तक।")],
  ];
  const steps: [string, string][] = [
    [t("Fill a short form", "छोटा फ़ॉर्म भरें"), t("School's name and mobile number.", "स्कूल का नाम और मोबाइल नंबर।")],
    [t("Get your school's ID", "स्कूल की आईडी पाएँ"), t("We check the school and open its office.", "हम स्कूल जाँचकर उसका दफ़्तर खोलते हैं।")],
    [t("Bring the old records", "पुराना रिकॉर्ड लाएँ"), t("From Excel, or a photo of the register.", "एक्सेल से, या रजिस्टर की फ़ोटो से।")],
    [t("Give out the logins", "लॉगिन बाँटें"), t("Teachers and parents open the app with a slip.", "शिक्षक और अभिभावक पर्ची से ऐप खोलें।")],
  ];
  const change: [string, string][] = [
    [t("Adding up fee registers at night", "रात को फीस रजिस्टर जोड़ना"), t("Today's collection is already added up", "आज की वसूली पहले से जुड़ी हुई")],
    [t("Phoning the office to know how the day went", "दिन का हाल जानने के लिए दफ़्तर फ़ोन करना"), t("A report on your phone every evening", "हर शाम फ़ोन पर रिपोर्ट")],
    [t("Writing the same name in ten registers", "एक ही नाम दस रजिस्टर में लिखना"), t("One record, used by every desk", "एक रिकॉर्ड, हर काम में वही")],
    [t("Parents standing in line to ask", "पूछने के लिए लाइन में लगे अभिभावक"), t("Parents see it in their own app", "अभिभावक अपने ऐप में देख लें")],
  ];
  const asked: [string, string][] = [
    [t("Do we need a computer?", "क्या कंप्यूटर चाहिए?"), t("No. Everything works in the phone's browser. A computer or smart TV helps with printing and the whiteboard.", "नहीं। सब कुछ फ़ोन के ब्राउज़र में चलता है। प्रिंट और व्हाइटबोर्ड के लिए कंप्यूटर या स्मार्ट टीवी अच्छा रहता है।")],
    [t("Can we bring our old data?", "क्या पुराना डेटा ला सकते हैं?"), t("Yes. Upload an Excel file, or take a photo of the register. You check every name before it is saved.", "हाँ। एक्सेल फ़ाइल डालें या रजिस्टर की फ़ोटो लें। सहेजने से पहले हर नाम आप जाँचते हैं।")],
    [t("Who can see salaries and school money?", "वेतन और स्कूल का पैसा कौन देख सकता है?"), t("Only the school's office login. Teachers, parents and students never see it.", "सिर्फ़ स्कूल के दफ़्तर का लॉगिन। शिक्षक, अभिभावक और विद्यार्थी को यह नहीं दिखता।")],
    [t("Can parents pay fees online?", "क्या फीस ऑनलाइन भर सकते हैं?"), t("Yes, by UPI to the school's own account. The office checks the payment and the receipt goes out. The money never passes through Edu Bharat.", "हाँ, UPI से सीधे स्कूल के खाते में। दफ़्तर भुगतान जाँचता है और रसीद चली जाती है। पैसा Edu Bharat से होकर नहीं जाता।")],
    [t("Are AI, calls and WhatsApp included?", "क्या एआई, कॉल और व्हाट्सऐप शामिल हैं?"), t("They are built in, and Edu Bharat switches them on for each school. Calls and messages have a charge.", "ये ऐप में बने हुए हैं और Edu Bharat हर स्कूल के लिए चालू करता है। कॉल और संदेश का शुल्क लगता है।")],
  ];
  const photo = front?.photos.school || "/photos/classroom.webp";
  return (
    <main id="home" lang={say.lang} className="front min-h-dvh overflow-x-clip">
      <FrontTop say={say} />

      <section className={`relative isolate grid items-center gap-12 pt-8 pb-24 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.22fr)] lg:gap-14 lg:pt-16 lg:pb-32 ${wrap}`}>
        <div>
          <h1 className="text-[2.4rem] leading-[1.1] sm:text-[3.5rem] lg:text-[2.9rem] xl:text-[3.45rem]"><span className="block">{t("Your entire school.", "आपका पूरा स्कूल।")}</span> <span className="block text-green">{t("One smart platform.", "एक स्मार्ट प्लेटफ़ॉर्म।")}</span></h1>
          <p className="mt-5 max-w-xl text-xl leading-relaxed text-muted">{t("Manage students, teachers, attendance, fees, examinations, transport and more, all from one powerful school management platform.", "विद्यार्थी, शिक्षक, हाज़िरी, फीस, परीक्षा, बस और बाक़ी सब कुछ, एक ही स्कूल मैनेजमेंट प्लेटफ़ॉर्म से सँभालें।")}</p>
          <div className="mt-8 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:flex"><Link to="/register" className={solid}>{t("Get started", "शुरू करें")}</Link><a href="#contact" className={quiet}>{t("Book a free demo", "मुफ़्त डेमो बुक करें")}</a></div>
          <p className="mt-5 text-muted">{t("Works on any phone. Hindi and English.", "किसी भी फ़ोन पर। हिंदी और अंग्रेज़ी में।")}</p>
        </div>
        <div className="relative mt-6 lg:mt-0 min-[1400px]:-mr-24">
          <div aria-hidden className="absolute -inset-x-10 top-[18%] -bottom-16 -z-10 rounded-l-[2.5rem] bg-mint max-lg:-right-10 lg:-right-[40vw] lg:-left-8" />
          <Dash say={say} short />
          <Floats t={t} />
        </div>
      </section>

      <section className="border-y border-line bg-sunk">
        <form className={`grid gap-3 py-6 md:grid-cols-[1fr_minmax(0,20rem)_auto] md:items-center md:gap-4 ${wrap}`} onSubmit={(event) => { event.preventDefault(); void navigate({ to: "/login", search: { org: org.replace(/\D/g, "").slice(0, 6) } }); }}>
          <label htmlFor="org" className="text-lg leading-snug font-semibold">{t("Is your school already here? Write its Organization ID.", "स्कूल पहले से जुड़ा है? उसकी Organization ID लिखें।")}</label>
          <input id="org" value={org} onChange={(event) => setOrg(event.target.value.toUpperCase())} autoComplete="off" placeholder="EB-482931" className="min-h-13 w-full rounded-xl border border-line !bg-white px-4 !text-lg font-semibold tracking-wide" />
          <button type="submit" className="min-h-13 rounded-xl bg-navy px-6 text-[1.05rem] font-semibold text-white transition hover:bg-[#0f1c47] active:scale-[0.98]">{t("Open my school", "मेरा स्कूल खोलें")}</button>
        </form>
      </section>

      <section id="features" className={`pt-16 lg:pt-28 ${wrap}`}>
        <div className="grid gap-4 lg:grid-cols-2 lg:items-end"><h2 className={h2}>{t("Twelve registers, one login", "बारह रजिस्टर, एक लॉगिन")}</h2><p className="max-w-lg text-xl leading-snug text-muted lg:justify-self-end">{t("Write a thing once. Every desk that needs it already has it.", "एक बार लिखें। जिस-जिस को चाहिए, उसे वहीं मिल जाए।")}</p></div>
        <Features say={say} />
      </section>

      <section id="dashboard" className="mt-18 lg:mt-24 bg-navy py-16 text-white lg:py-28">
        <div className={wrap}>
          <div className="mx-auto max-w-2xl text-center"><h2 className={h2}>{t("Your morning, before the first bell", "पहली घंटी से पहले, पूरी सुबह सामने")}</h2><p className="mt-3 mb-8 text-xl leading-snug text-white/80">{t("Tap a name to open that screen.", "नाम दबाएँ, वही स्क्रीन खुलेगी।")}</p></div>
          <LiveDash say={say} />
        </div>
      </section>

      <section id="solutions" className={`grid gap-10 pt-16 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:pt-28 ${wrap}`}>
        <div className="rise lg:sticky lg:top-28 lg:self-start"><img src={front?.photos.teacher || "/photos/yellow-room.webp"} width={1080} height={709} loading="lazy" decoding="async" alt={front?.photos.teacher ? t("A teacher using a tablet", "टैबलेट पर काम करती शिक्षिका") : t("A bright classroom with wooden desks", "लकड़ी की मेज़ों वाली खुली कक्षा")} className="aspect-[4/3] w-full rounded-3xl object-cover lg:aspect-[4/4.4]" /></div>
        <div><h2 className={h2}>{t("Everyone opens their own school", "हर किसी का अपना स्कूल")}</h2>
          <dl className="mt-6">{roles.map(([name, line]) => <div key={name} className="rise border-t border-line py-5 last:border-b"><dt className="text-2xl font-semibold">{name}</dt><dd className="mt-1 text-lg leading-snug text-muted">{line}</dd></div>)}</dl>
        </div>
      </section>

      <section id="mobile" className="mt-18 lg:mt-24 overflow-hidden bg-mint py-16 lg:py-28"><div className={wrap}><h2 className={h2}>{t("Your school in your pocket", "आपका स्कूल आपकी जेब में")}</h2><p className="mt-3 max-w-xl text-xl leading-snug text-muted">{t("These are the app's own screens. Nothing to install: it opens in the browser.", "ये ऐप की असली स्क्रीन हैं। कुछ इंस्टॉल नहीं करना, ब्राउज़र में खुलता है।")}</p><Phones say={say} /></div></section>

      <section id="why" className={`pt-16 lg:pt-28 ${wrap}`}>
        <h2 className={h2}>{t("Why choose Edu Bharat", "Edu Bharat क्यों चुनें")}</h2>
        <ul className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2 sm:gap-y-9 lg:grid-cols-3">{why.map(([Icon, name, line]) => <li key={name} className="rise flex gap-4 sm:block"><Icon aria-hidden className="mt-0.5 h-8 w-8 shrink-0 text-green" strokeWidth={1.6} /><div><h3 className="text-xl font-semibold sm:mt-3">{name}</h3><p className="mt-1 text-lg leading-snug text-muted">{line}</p></div></li>)}</ul>
      </section>

      <section id="owners" className={`pt-16 lg:pt-28 ${wrap}`}>
        <h2 className={h2}>{t("What changes for the owner", "मालिक के लिए क्या बदलता है")}</h2>
        <div className="mt-8 overflow-hidden rounded-3xl border border-line">
          <div aria-hidden className="hidden grid-cols-2 border-b border-line bg-sunk font-semibold sm:grid"><p className="px-7 py-4 text-muted">{t("On paper", "काग़ज़ पर")}</p><p className="px-7 py-4">{t("With Edu Bharat", "Edu Bharat के साथ")}</p></div>
          {change.map(([before, after]) => <div key={before} className="grid border-b border-line text-lg leading-snug last:border-0 sm:grid-cols-2"><p className="px-5 pt-5 pb-1 text-muted sm:px-7 sm:py-5">{before}</p><p className="flex items-start gap-3 px-5 pt-1 pb-5 font-semibold sm:border-l sm:border-line sm:px-7 sm:py-5"><span aria-hidden className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-green" />{after}</p></div>)}
        </div>
      </section>

      <section id="how" className={`pt-16 lg:pt-28 ${wrap}`}>
        <h2 className={h2}>{t("Start in four steps", "चार क़दम में शुरू")}</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">{steps.map(([name, line], index) => <li key={name} className="rise relative flex gap-5 border-t-2 border-green pt-4 sm:block sm:pt-5"><span className="w-7 shrink-0 font-[Eczar] text-4xl leading-none font-semibold text-green tabular-nums">{index + 1}</span><div><h3 className="text-xl font-semibold sm:mt-3">{name}</h3><p className="mt-1 text-lg leading-snug text-muted">{line}</p></div></li>)}</ol>
      </section>

      <section id="pricing" className="mt-18 lg:mt-24 bg-sunk py-16 lg:py-28"><div className={wrap}><h2 className={h2}>{t("Three plans, one app", "तीन प्लान, एक ऐप")}</h2><p className="mt-3 max-w-xl text-xl leading-snug text-muted">{t("Start small and move up when the school is ready.", "छोटे से शुरू करें, स्कूल तैयार हो तब आगे बढ़ें।")}</p><Prices say={say} front={front} /></div></section>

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

      <section id="about" className={`grid items-center gap-10 pt-16 lg:grid-cols-2 lg:gap-16 lg:pt-28 ${wrap}`}>
        <div><h2 className={h2}>{t("Made for the schools around us", "हमारे आस-पास के स्कूलों के लिए बना")}</h2><div className="mt-5 grid max-w-xl gap-4 text-xl leading-relaxed text-muted"><p>{t("Most school software expects a computer room and an IT person. Edu Bharat expects a phone, a teacher and a busy office.", "ज़्यादातर स्कूल सॉफ़्टवेयर कंप्यूटर रूम और आईटी वाला माँगते हैं। Edu Bharat को सिर्फ़ एक फ़ोन, एक शिक्षक और एक व्यस्त दफ़्तर चाहिए।")}</p><p>{t("It is written in Hindi and English together, with CBSE and RBSE classes, UDISE+ details and the certificates an Indian school gives every day.", "यह हिंदी और अंग्रेज़ी दोनों में है, CBSE और RBSE की कक्षाओं, यूडाइस+ की जानकारी और रोज़ के प्रमाणपत्रों के साथ।")}</p></div></div>
        <img src={photo} width={1080} height={709} loading="lazy" decoding="async" alt={front?.photos.school ? t("A school building", "स्कूल की इमारत") : t("A classroom with a green board and a smart TV", "हरे बोर्ड और स्मार्ट टीवी वाली कक्षा")} className="rise aspect-[4/3] w-full rounded-3xl object-cover" />
      </section>

      <section id="faq" className={`grid gap-8 py-16 lg:grid-cols-[1fr_1.6fr] lg:gap-16 lg:py-28 ${wrap}`}><h2 className={h2}>{t("Questions schools ask", "स्कूल जो पूछते हैं")}</h2><Asked rows={asked} /></section>

      <section id="contact" className="bg-navy py-16 text-white lg:py-28"><div className={wrap}><Contact say={say} front={front} /></div></section>

      <footer className="bg-[#0f1b42] text-white">
        <div className={`grid gap-8 py-12 sm:grid-cols-[1.4fr_1fr_1fr] ${wrap}`}>
          <div><p className="flex items-center gap-2.5 text-xl font-bold"><Mark className="h-9 w-9" />Edu Bharat</p><p className="mt-3 max-w-xs text-lg leading-snug text-white/75">{t("The whole school on one phone.", "पूरा स्कूल एक फ़ोन पर।")}</p></div>
          <nav aria-label={t("On this page", "इस पेज पर")} className="grid content-start">{([["#features", t("Features", "सुविधाएँ")], ["#pricing", t("Pricing", "क़ीमत")], ["#about", t("About us", "हमारे बारे में")], ["#contact", t("Contact", "संपर्क")]] as const).map(([href, name]) => <a key={href} href={href} className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{name}</a>)}</nav>
          <nav aria-label={t("More pages", "और पेज")} className="grid content-start"><Link to="/register" className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{t("Register a school", "स्कूल जोड़ें")}</Link><Link to="/admit" search={{ org: "" }} className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{t("Take admission", "प्रवेश लें")}</Link><Link to="/login" search={{ org: "" }} className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{t("Sign in", "लॉगिन")}</Link><Link to="/privacy" className="inline-flex min-h-11 items-center text-white/85 hover:text-white">{t("Privacy", "निजता")}</Link></nav>
        </div>
      </footer>
      {front?.whatsapp ? <a href={`https://wa.me/91${front.whatsapp}?text=${encodeURIComponent(t("Namaste, I want to know about Edu Bharat for our school.", "नमस्ते, मुझे अपने स्कूल के लिए Edu Bharat के बारे में जानना है।"))}`} target="_blank" rel="noreferrer" aria-label={t("Write to us on WhatsApp", "व्हाट्सऐप पर लिखें")} className="fixed right-4 bottom-4 z-30 grid h-15 w-15 place-items-center rounded-full bg-green text-white shadow-[0_16px_32px_-10px_rgb(11_122_85/0.8)] transition hover:scale-105 active:scale-95"><MessageCircle aria-hidden className="h-7 w-7" /></a> : null}
    </main>
  );
}
