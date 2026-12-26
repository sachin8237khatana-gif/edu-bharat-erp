import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Face, Scene, type Who } from "@/components/edu/art";
import { IconTile, Mark, Waiting } from "@/components/edu/bits";
import { SchoolMap } from "@/components/edu/landing";
import { groupsFor, hueOf } from "@/components/edu/nav";
import { PublicTop, useSay, type Say } from "@/components/edu/public";
import { listLiveSchools } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Edu Bharat: the whole school in one app" }, { name: "description", content: "One school app for fees, homework, exams, live classes, books, the bus and parents. In Hindi and English." }] }),
  component: Home,
});

type LiveSchool = Awaited<ReturnType<typeof listLiveSchools>>[number];

/** The app's own menu, as the office sees it, without the desks a visitor cannot picture. */
const SHOWN = "fees messages staff reports timetable marks exams omr qpaper live board slides books play photos admit cards website posters gov batches print results leave".split(" ");

function Home() {
  const navigate = useNavigate();
  const say = useSay();
  const { t, hi } = say;
  const [schools, setSchools] = useState<LiveSchool[] | null>(null);
  const [org, setOrg] = useState("");
  useEffect(() => { void listLiveSchools().then(setSchools).catch(() => setSchools([])); }, []);

  const people: [Who, string, string][] = [
    ["school", t("Principal", "प्रधानाचार्य"), t("The whole school, fees and staff on one screen.", "पूरा स्कूल, फीस और स्टाफ़ एक स्क्रीन पर।")],
    ["teacher", t("Teacher", "शिक्षक"), t("Homework, marks, whiteboard and live class.", "गृहकार्य, अंक, व्हाइटबोर्ड और लाइव कक्षा।")],
    ["parent", t("Parent", "अभिभावक"), t("Only their own child: work, marks and fees.", "सिर्फ़ अपना बच्चा: पढ़ाई, अंक और फीस।")],
    ["student", t("Student", "विद्यार्थी"), t("Books, homework and an AI teacher.", "किताबें, गृहकार्य और एआई शिक्षक।")],
    ["driver", t("Driver", "चालक"), t("One button that shows where the bus is.", "एक बटन, बस की जगह सबको दिखे।")],
  ];
  const steps: [string, string][] = [
    [t("Fill a short form", "छोटा फ़ॉर्म भरें"), t("School's name and mobile number.", "स्कूल का नाम और मोबाइल नंबर।")],
    [t("Get your school's ID", "स्कूल की आईडी पाएँ"), t("We check the school and open its office.", "हम स्कूल जाँचकर उसका दफ़्तर खोलते हैं।")],
    [t("Add the children", "बच्चे जोड़ें"), t("From Excel, or a photo of the register.", "एक्सेल से, या रजिस्टर की फ़ोटो से।")],
    [t("Give the slips", "पर्ची बाँटें"), t("Parents open the app with the slip.", "अभिभावक पर्ची से ऐप खोलते हैं।")],
  ];
  const asked: [string, string][] = [
    [t("Do we need a computer?", "क्या कंप्यूटर चाहिए?"), t("No. Everything works in the phone's browser. A computer or smart TV helps with printing and the whiteboard.", "नहीं। सब कुछ फ़ोन के ब्राउज़र में चलता है। प्रिंट और व्हाइटबोर्ड के लिए कंप्यूटर या स्मार्ट टीवी अच्छा रहता है।")],
    [t("Can a parent see other children?", "क्या अभिभावक दूसरे बच्चों को देख सकते हैं?"), t("No. A parent sees only their own child. Salary and school money open only in the office.", "नहीं। अभिभावक को सिर्फ़ अपना बच्चा दिखता है। वेतन और स्कूल का पैसा सिर्फ़ दफ़्तर में खुलता है।")],
    [t("Is it for coaching centres too?", "क्या कोचिंग के लिए भी है?"), t("Yes. Make batches with their own time, teacher and fee.", "हाँ। अलग समय, शिक्षक और फीस वाले बैच बनाएँ।")],
    [t("Are AI, calls and SMS included?", "क्या एआई, कॉल और एसएमएस शामिल हैं?"), t("They are built in. Edu Bharat switches them on for each school. Calls and SMS have a charge.", "ये ऐप में बने हुए हैं। Edu Bharat इन्हें हर स्कूल के लिए चालू करता है। कॉल और एसएमएस का शुल्क लगता है।")],
  ];
  const all = groupsFor("school", say.lang).flatMap((group) => group.items);
  const wrap = "mx-auto max-w-6xl px-4";
  const h2 = "text-[2rem] leading-[1.1] md:text-[2.6rem]";
  return (
    <main lang={say.lang} className="min-h-dvh overflow-x-clip bg-bg text-ink">
      <div className="bg-linear-to-b from-[#a9dcf8] to-[#e6f5fd] text-[#17224d]">
        <PublicTop say={say}><Link to="/login" search={{ org: "" }} className="inline-flex min-h-11 items-center rounded-full bg-[#22346f] px-4 font-semibold whitespace-nowrap text-white">{t("Sign in", "लॉगिन")}</Link></PublicTop>
        <section className={`grid gap-1 pt-3 md:pt-6 lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-8 ${wrap}`}>
          <div className="lg:self-center">
            <h1 className="max-w-md text-[2.9rem] leading-[1] font-extrabold tracking-[-0.02em] sm:text-6xl lg:text-[3.9rem]">{t("Your whole school in one app", "पूरा स्कूल एक ऐप में")}</h1>
            <p className="mt-3 max-w-sm text-xl leading-snug">{t("Tap a room to see what the app does there.", "किसी कमरे को दबाकर देखें, ऐप वहाँ क्या करता है।")}</p>
            <div className="mt-6 hidden gap-3 lg:grid"><Doors t={t} /></div>
          </div>
          <div className="-mt-5 text-ink sm:mt-2 lg:mt-0"><SchoolMap t={t} hi={hi} /></div>
        </section>
      </div>

      <section className={`${wrap} grid gap-3 pt-6 lg:pt-10`}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden"><Doors t={t} /></div>
        <form className="grid gap-3 rounded-card bg-surface p-4 shadow-lift sm:grid-cols-[1fr_auto] sm:items-end" onSubmit={(event) => { event.preventDefault(); void navigate({ to: "/login", search: { org: org.replace(/\D/g, "").slice(0, 6) } }); }}>
          <label className="text-lg font-semibold">{t("Your school already uses it? Write its Organization ID", "स्कूल पहले से जुड़ा है? Organization ID लिखें")}
            <input value={org} onChange={(event) => setOrg(event.target.value.toUpperCase())} autoComplete="off" placeholder="EB-482931" className="mt-1.5 block min-h-14 w-full rounded-xl border border-line px-4 text-2xl font-bold tracking-wide text-ink" />
          </label>
          <button type="submit" className="min-h-14 rounded-xl bg-green px-7 text-lg font-semibold text-green-ink transition active:scale-[0.98]">{t("Open my school", "मेरा स्कूल खोलें")}</button>
        </form>
      </section>

      <section className={`${wrap} pt-14`}>
        <h2 className={h2}>{t("Everyone gets their own screen", "हर किसी की अपनी स्क्रीन")}</h2>
        <ul className="mt-5 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-x-5">
          {people.map(([who, name, line]) => (
            <li key={who} className="flex items-center gap-4 border-b border-line py-3 last:border-0 lg:block lg:border-0">
              <Face who={who} className="h-20 w-20 lg:h-auto lg:w-full" />
              <div className="lg:mt-3"><h3 className="text-xl">{name}</h3><p className="text-lg leading-snug text-muted">{line}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${wrap} pt-14`}>
        <h2 className={h2}>{t("What is inside", "अंदर क्या है")}</h2>
        <p className="mt-2 text-lg text-muted">{t("The same pictures are in the app's menu.", "ऐप के मेन्यू में यही चित्र मिलेंगे।")}</p>
        <ul className="mt-5 grid grid-cols-4 gap-x-1 gap-y-5 sm:grid-cols-6 lg:grid-cols-8">
          {SHOWN.flatMap((id) => all.filter((item) => item.id === id)).map((item) => (
            <li key={item.id} className="flex min-w-0 flex-col items-center gap-2 text-center">
              <IconTile icon={item.icon} hue={hueOf(item.id)} className="h-15 w-15 rounded-[1.2rem] md:h-18 md:w-18 md:rounded-[1.4rem]" />
              <span className="text-[0.9rem] leading-[1.2] font-medium break-words md:text-base">{item.label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 bg-[#22346f] py-12 text-white">
        <div className={wrap}>
          <h2 className={h2}>{t("Start in four steps", "चार क़दम में शुरू")}</h2>
          <ol className="mt-5 grid grid-cols-1 md:grid-cols-4 md:gap-8">
            {steps.map(([title, body], index) => (
              <li key={title} className="flex items-center gap-4 border-b border-white/20 py-4 last:border-0 md:block md:border-0">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#f7b733] text-3xl font-bold text-[#17224d] tabular-nums">{index + 1}</span>
                <div className="md:mt-4"><h3 className="text-xl">{title}</h3><p className="text-lg leading-snug text-white/85">{body}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {schools === null || schools.length ? (
        <section className={`${wrap} pt-14`}>
          <h2 className={h2}>{t("Schools on Edu Bharat", "Edu Bharat पर स्कूल")}</h2>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(schools ?? []).map((school) => (
              <Link key={school.orgCode} to="/login" search={{ org: school.orgCode }} className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-lift transition active:scale-[0.98]">
                <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl text-2xl font-bold text-white" style={{ background: school.color }}>{school.logoUrl ? <img src={school.logoUrl} alt="" className="h-full w-full object-cover" /> : school.displayName.slice(0, 1)}</span>
                <span className="min-w-0 flex-1"><span className="block text-xl leading-tight font-semibold">{school.displayName}</span><span className="block text-muted">{school.city}</span></span>
                <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
              </Link>
            ))}
          </div>
          {!schools ? <Waiting label="Loading schools" /> : null}
        </section>
      ) : null}

      <section className={`${wrap} pt-14 pb-12`}>
        <h2 className={h2}>{t("Schools ask us", "स्कूल पूछते हैं")}</h2>
        <div className="mt-3 max-w-3xl">
          {asked.map(([question, answer]) => (
            <details key={question} className="group border-b border-line">
              <summary className="flex min-h-16 items-center justify-between gap-3 py-2 text-xl font-semibold">{question}<ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" /></summary>
              <p className="pb-4 text-lg leading-snug text-muted">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="relative overflow-hidden bg-[#bfe3f7] text-[#17224d]">
        <Scene name="bus" className="absolute inset-x-0 bottom-0 h-40 w-full md:h-52" />
        <div className={`relative pt-6 pb-40 md:pb-44 ${wrap}`}>
          <p className="flex items-center gap-2.5 text-xl font-bold"><Mark className="h-9 w-9" />Edu Bharat</p>
          <nav aria-label={t("More pages", "और पेज")} className="mt-2 flex flex-col items-start sm:flex-row sm:gap-x-7">
            <Link to="/register" className="inline-flex min-h-11 items-center font-semibold">{t("Bring your school", "अपना स्कूल जोड़ें")}</Link>
            <Link to="/admit" search={{ org: "" }} className="inline-flex min-h-11 items-center font-semibold">{t("Take admission", "प्रवेश लें")}</Link>
            <Link to="/login" search={{ org: "" }} className="inline-flex min-h-11 items-center font-semibold">{t("Sign in", "लॉगिन")}</Link>
            <Link to="/privacy" className="inline-flex min-h-11 items-center font-semibold">{t("Privacy", "निजता")}</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}

function Doors({ t }: { t: Say }) {
  return (
    <>
      <Link to="/register" className="inline-flex min-h-14 items-center justify-center rounded-xl bg-[#f7b733] px-6 text-xl font-bold whitespace-nowrap text-[#17224d] transition active:scale-[0.98]">{t("Bring your school", "अपना स्कूल जोड़ें")}</Link>
      <Link to="/admit" search={{ org: "" }} className="inline-flex min-h-14 items-center justify-center rounded-xl bg-white px-6 text-xl font-bold whitespace-nowrap text-[#17224d] shadow-lift transition active:scale-[0.98]">{t("Take admission", "प्रवेश लें")}</Link>
    </>
  );
}
