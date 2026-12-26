import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Mark, Waiting } from "@/components/edu/bits";
import { RegisterDemo, rolesOf, type Say } from "@/components/edu/landing";
import { listLiveSchools } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Edu Bharat: the whole school in one app" }, { name: "description", content: "One school app for attendance, fees, homework, exams, live classes and parents. In Hindi and English." }] }),
  component: Home,
});

type LiveSchool = Awaited<ReturnType<typeof listLiveSchools>>[number];

function insideOf(t: Say): [string, string, string[]][] {
  return [
    [t("Every morning", "रोज़ सुबह"), "/photos/yellow-room.webp", [t("Attendance", "हाज़िरी"), t("Who is absent most", "कौन सबसे अनुपस्थित"), t("Teacher duty", "शिक्षक ड्यूटी"), t("Live bus map", "बस का लाइव नक़्शा"), t("Visitors", "आगंतुक")]],
    [t("Teaching", "पढ़ाई"), "/photos/classroom.webp", [t("Smart whiteboard", "स्मार्ट व्हाइटबोर्ड"), t("Slides", "स्लाइड"), t("Live classes", "लाइव कक्षा"), t("Homework", "गृहकार्य"), t("Books by class", "कक्षा की किताबें"), t("AI teacher", "एआई शिक्षक"), t("Timetable", "समय-सारणी")]],
    [t("Exams", "परीक्षा"), "/photos/books.webp", [t("OMR answer sheets", "ओएमआर शीट"), t("AI question paper", "एआई प्रश्न पत्र"), t("Exam dates", "परीक्षा तिथि"), t("Marks and rank", "अंक और स्थान"), t("Report cards", "रिपोर्ट कार्ड")]],
    [t("Little children", "छोटे बच्चे"), "/photos/blocks.webp", [t("Letters and numbers that speak", "बोलने वाले अक्षर और गिनती"), t("Listening games", "सुनने वाले खेल"), t("Rhymes and stars", "कविता और सितारे")]],
    [t("Money and office", "पैसा और दफ़्तर"), "", [t("Fees and receipts", "फीस और रसीद"), t("Staff salary", "स्टाफ़ वेतन"), t("Spending", "ख़र्च"), t("Library", "पुस्तकालय"), t("Hostel", "छात्रावास"), t("Stock", "सामान"), t("UDISE+ file", "यूडाइस+ फ़ाइल"), t("ID cards", "पहचान पत्र"), t("Reports", "रिपोर्ट"), t("Full backup", "पूरा बैकअप")]],
    [t("Your school's name outside", "बाहर स्कूल का नाम"), "", [t("School website", "स्कूल की वेबसाइट"), t("Poster studio", "पोस्टर स्टूडियो"), t("Online admission", "ऑनलाइन प्रवेश"), t("Photo album", "फ़ोटो एल्बम"), t("Notices", "सूचनाएँ")]],
  ];
}

function Home() {
  const navigate = useNavigate();
  const [schools, setSchools] = useState<LiveSchool[] | null>(null);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [org, setOrg] = useState("");
  const [role, setRole] = useState("office");
  const hi = lang === "hi";
  const t: Say = (en, hindi) => (hi ? hindi : en);
  useEffect(() => {
    void listLiveSchools().then(setSchools).catch(() => setSchools([]));
    let saved: string | null = null;
    try { saved = localStorage.getItem("eb-home-lang"); } catch { /* A private window may refuse storage. */ }
    if (saved === "hi" || (!saved && navigator.language.toLowerCase().startsWith("hi"))) setLang("hi");
  }, []);
  const choose = (next: "en" | "hi") => { setLang(next); try { localStorage.setItem("eb-home-lang", next); } catch { /* Only a convenience. */ } };
  const roles = rolesOf(t);
  const person = roles.find((item) => item.id === role) ?? roles[0]!;
  const steps: [string, string][] = [
    [t("Send a request", "अनुरोध भेजें"), t("Fill one short form with the school's name and mobile.", "स्कूल का नाम और मोबाइल लिखकर एक छोटा फ़ॉर्म भरें।")],
    [t("Get your school's ID", "स्कूल की आईडी पाएँ"), t("We check the school and give it an Organization ID and an office login.", "हम स्कूल जाँचकर उसे Organization ID और दफ़्तर का लॉगिन देते हैं।")],
    [t("Bring your register", "अपना रजिस्टर लाएँ"), t("Upload an Excel list, or take a photo of the register. Add teachers and their classes.", "एक्सेल सूची डालें, या रजिस्टर की फ़ोटो लें। शिक्षक और उनकी कक्षाएँ जोड़ें।")],
    [t("Hand out the login slips", "लॉगिन की पर्ची बाँटें"), t("Print one slip for each child. Parents make their own password and it starts.", "हर बच्चे की एक पर्ची प्रिंट करें। अभिभावक अपना पासवर्ड बनाते हैं और काम शुरू।")],
  ];
  const asked: [string, string][] = [
    [t("Do we need a computer?", "क्या कंप्यूटर चाहिए?"), t("No. Every desk works in the phone's browser. A computer or smart TV is useful for printing and for the whiteboard.", "नहीं। हर काम फ़ोन के ब्राउज़र में होता है। प्रिंट और व्हाइटबोर्ड के लिए कंप्यूटर या स्मार्ट टीवी अच्छा रहता है।")],
    [t("What if the network goes?", "नेटवर्क चला जाए तो?"), t("Attendance is kept on the teacher's phone and goes up when the network is back. Other work needs internet.", "हाज़िरी शिक्षक के फ़ोन में रहती है और नेटवर्क आने पर चली जाती है। बाक़ी कामों के लिए इंटरनेट चाहिए।")],
    [t("Is it for coaching centres too?", "क्या कोचिंग के लिए भी है?"), t("Yes. Make batches with their own timing, teacher and fee.", "हाँ। अलग समय, शिक्षक और फीस वाले बैच बनाएँ।")],
    [t("Are AI, calls and SMS included?", "क्या एआई, कॉल और एसएमएस शामिल हैं?"), t("They are built in. Edu Bharat switches them on for each school, and calls and SMS have a charge.", "ये ऐप में बने हुए हैं। Edu Bharat इन्हें हर स्कूल के लिए चालू करता है। कॉल और एसएमएस का शुल्क लगता है।")],
  ];
  const wrap = "mx-auto max-w-6xl px-4";
  return (
    <main lang={lang} className="min-h-dvh overflow-x-clip bg-bg text-ink">
      <div className="relative overflow-hidden bg-cover text-white">
        <img src="/photos/classroom.webp" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        <span aria-hidden className="absolute inset-0 bg-linear-to-b from-[#0c3a2a]/90 via-[#0f4733]/88 to-[#0c3a2a]/95" />
        <header className={`relative flex h-16 items-center gap-2 ${wrap}`}>
          <Mark className="h-9 w-9 rounded-[0.6rem] ring-1 ring-white/30" />
          <p className="text-xl font-bold">Edu Bharat</p>
          <div role="radiogroup" aria-label="Language / भाषा" className="ml-auto flex rounded-xl bg-black/25 p-0.5">
            {([["en", "EN", "English"], ["hi", "हिं", "हिन्दी"]] as const).map(([id, short, name]) => <button key={id} type="button" role="radio" aria-checked={lang === id} aria-label={name} onClick={() => choose(id)} className={`min-h-10 rounded-[0.65rem] px-3 font-semibold ${lang === id ? "bg-white text-[#145a41]" : ""}`}>{short}</button>)}
          </div>
          <Link to="/login" search={{ org: "" }} className="inline-flex min-h-11 items-center px-2 font-semibold">{t("Sign in", "लॉगिन")}</Link>
        </header>
        <section className={`relative grid gap-7 pt-5 pb-10 md:grid-cols-[1.05fr_0.95fr] md:items-center md:gap-12 md:pt-10 md:pb-16 ${wrap}`}>
          <div>
            <h1 className="text-[2.7rem] leading-[1.04] font-bold md:text-[4.2rem]">{t("Write it once. The whole school knows.", "एक बार लिखो, पूरे स्कूल को पता।")}</h1>
            <p className="mt-4 max-w-lg text-lg leading-snug text-white/90">{t("One app for the office, teachers, parents, students and the bus. Tap a letter in the register and see what happens.", "दफ़्तर, शिक्षक, अभिभावक, विद्यार्थी और बस, सबका एक ऐप। रजिस्टर में एक अक्षर दबाकर देखें क्या होता है।")}</p>
            <div className="mt-6 hidden flex-wrap gap-3 md:flex"><Doors t={t} /></div>
          </div>
          <RegisterDemo t={t} hi={hi} />
          <div className="flex flex-wrap gap-3 md:hidden"><Doors t={t} /></div>
        </section>
      </div>

      <form className={`${wrap} -mt-px`} onSubmit={(event) => { event.preventDefault(); void navigate({ to: "/login", search: { org: org.replace(/\D/g, "").slice(0, 6) } }); }}>
        <div className="my-6 flex flex-wrap items-end gap-x-4 gap-y-3 rounded-card bg-surface p-4 shadow-lift">
          <label className="min-w-full flex-1 text-sm text-muted sm:min-w-44">{t("Already with us? Write your school's Organization ID", "पहले से जुड़े हैं? स्कूल की Organization ID लिखें")}
            <input value={org} onChange={(event) => setOrg(event.target.value.toUpperCase())} autoComplete="off" placeholder="EB-482931" className="mt-1 block min-h-12 w-full rounded-xl border border-line px-3 text-xl font-bold tracking-wide text-ink" />
          </label>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-green px-6 font-semibold text-green-ink sm:w-auto">{t("Open my school", "मेरा स्कूल खोलें")}</button>
        </div>
      </form>

      <section className={`${wrap} py-8`}>
        <h2 className="text-3xl md:text-4xl">{t("Five people, one record", "पाँच लोग, एक रिकॉर्ड")}</h2>
        <p className="mt-2 max-w-2xl text-lg text-muted">{t("Everyone opens the same app and gets a different desk. Choose a person.", "ऐप सबका एक है, पर हर किसी को अपना अलग काम दिखता है। किसी एक को चुनें।")}</p>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-[17rem_1fr] md:gap-10">
          <div role="tablist" aria-label={t("People in the school", "स्कूल के लोग")} className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:grid md:content-start md:px-0">
            {roles.map(({ id, icon: Icon, name }) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls="role-panel" aria-selected={person.id === id} onClick={() => setRole(id)} className={`inline-flex min-h-13 shrink-0 items-center gap-2.5 rounded-xl px-4 font-semibold ${person.id === id ? "bg-navy text-white" : "border border-line bg-surface"}`}><Icon aria-hidden className="h-5 w-5" />{name}</button>)}
          </div>
          <div role="tabpanel" id="role-panel" aria-labelledby={`tab-${person.id}`} className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_19rem]">
            <div>
              <h3 className="text-2xl">{person.line}</h3>
              <ul className="mt-3">{person.can.map((line) => <li key={line} className="border-b border-line py-2.5 text-lg leading-snug last:border-0">{line}</li>)}</ul>
              <p className="mt-3 rounded-xl bg-mint p-3 font-semibold text-green">{person.not}</p>
            </div>
            <div>{person.screen}<p className="mt-2 text-center text-sm text-muted">{t("Names and numbers are examples.", "नाम और संख्याएँ उदाहरण हैं।")}</p></div>
          </div>
        </div>
      </section>

      <section className="mt-6 bg-navy py-10 text-white">
        <div className={wrap}>
          <h2 className="text-3xl md:text-4xl">{t("How a school starts", "स्कूल कैसे शुरू करता है")}</h2>
          <ol className="mt-5 grid grid-cols-1 md:grid-cols-4 md:gap-6">
            {steps.map(([title, body], index) => (
              <li key={title} className="flex gap-4 border-b border-white/20 py-4 last:border-0 md:block md:border-0">
                <span className="text-4xl leading-none font-bold text-yellow tabular-nums md:text-5xl">{index + 1}</span>
                <div className="md:mt-3"><h3 className="text-xl">{title}</h3><p className="mt-1 leading-snug text-white/85">{body}</p></div>
              </li>
            ))}
          </ol>
          <Link to="/register" className="mt-6 inline-flex min-h-13 items-center gap-2 rounded-xl bg-yellow px-6 text-lg font-semibold text-[#17224d]">{t("Send the request", "अनुरोध भेजें")}<ChevronRight aria-hidden className="h-5 w-5" /></Link>
        </div>
      </section>

      <section className={`${wrap} py-10`}>
        <h2 className="text-3xl md:text-4xl">{t("Everything inside", "ऐप के अंदर सब कुछ")}</h2>
        <p className="mt-2 text-lg text-muted">{t("All of this works today.", "यह सब आज चल रहा है।")}</p>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {insideOf(t).map(([title, photo, items]) => (
            <article key={title} className={`overflow-hidden rounded-card bg-surface shadow-lift ${photo ? "" : "sm:col-span-2 lg:col-span-2"}`}>
              {photo ? <img src={photo} alt="" loading="lazy" className="h-28 w-full object-cover" /> : null}
              <div className="p-4"><h3 className="text-xl">{title}</h3><ul className="mt-2 flex flex-wrap gap-x-1.5 gap-y-1.5">{items.map((item) => <li key={item} className="rounded-lg bg-sunk px-2.5 py-1 text-[0.95rem]">{item}</li>)}</ul></div>
            </article>
          ))}
        </div>
      </section>

      {schools === null || schools.length ? (
        <section className={`${wrap} py-6`}>
          <h2 className="text-3xl md:text-4xl">{t("Schools on Edu Bharat", "Edu Bharat पर स्कूल")}</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(schools ?? []).map((school) => (
              <Link key={school.orgCode} to="/login" search={{ org: school.orgCode }} className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-lift">
                <span className="grid h-13 w-13 shrink-0 place-items-center overflow-hidden rounded-xl text-xl font-bold text-white" style={{ background: school.color }}>{school.logoUrl ? <img src={school.logoUrl} alt="" className="h-full w-full object-cover" /> : school.displayName.slice(0, 1)}</span>
                <span className="min-w-0 flex-1"><span className="block text-lg leading-tight font-semibold">{school.displayName}</span><span className="block text-sm text-muted">{school.city}, {school.orgCode}</span></span>
                <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
              </Link>
            ))}
          </div>
          {!schools ? <Waiting label="Loading schools" /> : null}
        </section>
      ) : null}

      <section className={`${wrap} py-8`}>
        <h2 className="text-3xl md:text-4xl">{t("Schools ask us", "स्कूल पूछते हैं")}</h2>
        <div className="mt-3 max-w-3xl">
          {asked.map(([question, answer]) => (
            <details key={question} className="group border-b border-line">
              <summary className="flex min-h-14 items-center justify-between gap-3 py-2 text-lg font-semibold">{question}<ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" /></summary>
              <p className="pb-4 text-lg leading-snug text-muted">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="mt-4 border-t border-line">
        <div className={`flex flex-wrap items-center gap-x-6 gap-y-1 py-6 ${wrap}`}>
          <Mark className="h-9 w-9" />
          <Link to="/register" className="inline-flex min-h-11 items-center font-semibold text-blue">{t("Bring your school", "अपना स्कूल जोड़ें")}</Link>
          <Link to="/admit" className="inline-flex min-h-11 items-center font-semibold text-blue">{t("Apply for admission", "प्रवेश के लिए आवेदन")}</Link>
          <Link to="/login" search={{ org: "" }} className="inline-flex min-h-11 items-center font-semibold text-blue">{t("Sign in", "लॉगिन")}</Link>
          <p className="w-full text-sm text-muted">{t("A school opens only after its request is approved.", "स्कूल का अनुरोध मंज़ूर होने के बाद ही वह ऐप में खुलता है।")}</p>
        </div>
      </footer>
    </main>
  );
}

function Doors({ t }: { t: Say }) {
  return (
    <>
      <Link to="/register" className="inline-flex min-h-13 flex-1 items-center justify-center rounded-xl bg-yellow px-6 text-lg font-semibold whitespace-nowrap text-[#17224d] md:flex-none">{t("Bring your school", "अपना स्कूल जोड़ें")}</Link>
      <Link to="/admit" className="inline-flex min-h-13 flex-1 items-center justify-center rounded-xl border border-white/60 px-5 text-lg font-semibold whitespace-nowrap md:flex-none">{t("Take admission", "प्रवेश लें")}</Link>
    </>
  );
}
