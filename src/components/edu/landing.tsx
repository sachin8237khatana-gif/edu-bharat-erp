import { Bell, BriefcaseBusiness, Bus, Check, IndianRupee, MapPin, NotebookPen, Phone, Play, UserRound, Users, Video, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

export type Say = (en: string, hindi: string) => string;
type Mark = "P" | "A" | "L";

/**
 * The model of the app in one touch: a tap in the teacher's register changes the parent's phone, the principal's screen
 * and the month's register at the same moment. The three children are made up.
 */
export function RegisterDemo({ t, hi }: { t: Say; hi: boolean }) {
  const kids = [t("Aarav", "आरव"), t("Diya", "दीया"), t("Kabir", "कबीर")];
  const before = [21, 23, 19];
  const [marks, setMarks] = useState<Mark[]>(["P", "P", "P"]);
  const [last, setLast] = useState(0);
  const [turn, setTurn] = useState(0);
  const ink: Record<Mark, string> = { P: "border-[#14694b] bg-[#e2f3eb] text-[#14694b]", A: "border-[#c0273a] bg-[#fdeaec] text-[#c0273a]", L: "border-[#8a5a00] bg-[#fdf1d3] text-[#8a5a00]" };
  const mark = marks[last]!;
  const name = kids[last]!;
  const note = mark === "A" ? t(`${name} is marked absent today.`, `${name} आज अनुपस्थित है।`) : mark === "L" ? t(`${name} came late today.`, `${name} आज देर से ${last === 1 ? "आई" : "आया"}।`) : t(`${name} is in school today.`, `${name} आज स्कूल में है।`);
  const absent = kids.filter((_, index) => marks[index] === "A");
  const came = marks.filter((value) => value !== "A").length;
  return (
    <div className="mx-auto w-full max-w-md text-[#17224d]">
      <section aria-label={t("Teacher's register, try it", "शिक्षक का रजिस्टर, दबाकर देखें")} className="rounded-t-2xl bg-white px-4 pt-3 pb-4">
        <p className="flex items-baseline justify-between"><span className="text-lg font-bold">{t("Class 5 register", "कक्षा 5 का रजिस्टर")}</span><span className="text-sm text-[#56617f]">{t("Tap P, A or L", "P, A या L दबाएँ")}</span></p>
        <div className="mt-2 border-t-2 border-[#e59aa6]">
          {kids.map((kid, index) => (
            <div key={kid} className="flex min-h-14 items-center gap-2 border-b border-[#c4d2f0]">
              <span className="w-5 text-sm text-[#56617f] tabular-nums">{index + 1}</span>
              <span className="flex-1 text-lg">{kid}</span>
              {(["P", "A", "L"] as const).map((value) => (
                <button key={value} type="button" aria-pressed={marks[index] === value} aria-label={`${kid}: ${value === "P" ? t("present", "उपस्थित") : value === "A" ? t("absent", "अनुपस्थित") : t("late", "देर से")}`} onClick={() => { setMarks(marks.map((old, n) => (n === index ? value : old))); setLast(index); setTurn(turn + 1); }} className={`h-11 w-11 rounded-lg border text-lg font-bold transition active:scale-90 ${marks[index] === value ? ink[value] : "border-[#d9e0ec] text-[#8a94ad]"}`}>{value}</button>
              ))}
            </div>
          ))}
        </div>
      </section>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-b-2xl bg-[#c9d2e4]" aria-live="polite">
        <div className="col-span-2 bg-[#0f1b3d] p-3 text-white">
          <p className="text-sm text-white/75">{t("Parent's phone, the same moment", "अभिभावक का फ़ोन, उसी समय")}</p>
          <p key={`${turn}-note`} className={`mt-1.5 flex items-center gap-3 rounded-xl bg-white p-3 text-[#17224d] ${turn ? "land-in" : ""}`}><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${ink[mark]}`}>{mark === "P" ? <Check aria-hidden className="h-5 w-5" /> : <Bell aria-hidden className="h-5 w-5" />}</span><span className="leading-snug font-semibold">{note}</span></p>
        </div>
        <div className="bg-[#eff3f9] p-3">
          <p className="text-sm text-[#56617f]">{t("Principal sees", "प्रधानाचार्य को")}</p>
          <p className="mt-1 text-2xl leading-none font-bold tabular-nums">{came}/3</p>
          <p className="mt-1 text-sm leading-tight">{absent.length ? `${t("Absent:", "अनुपस्थित:")} ${absent.join(", ")}` : t("Everyone came", "सब आए")}</p>
        </div>
        <div className="bg-[#eff3f9] p-3">
          <p className="text-sm text-[#56617f]">{t("Month's record", "महीने का रिकॉर्ड")}</p>
          <p className="mt-1 text-2xl leading-none font-bold tabular-nums">{before[last]! + (mark === "A" ? 0 : 1)}<span className="text-base font-normal"> / 24</span></p>
          <p className="mt-1 text-sm leading-tight">{hi ? `${name}, इस महीने के दिन` : `${name}'s days this month`}</p>
        </div>
      </div>
    </div>
  );
}

function Screen({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div aria-hidden className="mx-auto w-full max-w-[17.5rem] rounded-[2rem] border-[7px] border-[#17224d] bg-[#eff3f9] text-[#17224d] shadow-lift">
      <div className="rounded-t-[1.45rem] bg-[#145a41] px-4 pt-3 pb-2.5 text-white"><p className="leading-tight font-bold">{title}</p><p className="text-sm text-white/80">{sub}</p></div>
      <div className="grid min-h-[17.5rem] content-start gap-2 p-3">{children}</div>
    </div>
  );
}
const Slip = ({ children, tone = "bg-white" }: { children: ReactNode; tone?: string }) => <div className={`rounded-xl p-2.5 leading-tight ${tone}`}>{children}</div>;
const Number = ({ value, label, ink }: { value: string; label: string; ink: string }) => <div className="rounded-xl bg-white p-2.5"><p className={`text-xl leading-none font-bold tabular-nums ${ink}`}>{value}</p><p className="mt-1 text-xs text-[#56617f]">{label}</p></div>;

export function rolesOf(t: Say): { id: string; icon: LucideIcon; name: string; line: string; can: string[]; not: string; screen: ReactNode }[] {
  const row = (left: ReactNode, right: ReactNode) => <p className="flex items-center justify-between gap-2 text-sm"><span>{left}</span><span className="font-semibold">{right}</span></p>;
  return [
    {
      id: "office", icon: BriefcaseBusiness, name: t("Principal and office", "प्रधानाचार्य और दफ़्तर"), line: t("See the whole school in one minute", "एक मिनट में पूरा स्कूल देखें"),
      can: [t("Who came, who is absent most, which fee is due", "कौन आया, कौन सबसे अनुपस्थित, किसकी फीस बाक़ी"), t("Receipts, part payments and concessions", "रसीद, थोड़ी-थोड़ी फीस और छूट"), t("Staff attendance, leave and salary slips", "स्टाफ़ की हाज़िरी, छुट्टी और वेतन पर्ची"), t("UDISE+ file, ID cards, certificates, timetable", "यूडाइस+ फ़ाइल, पहचान पत्र, प्रमाणपत्र, समय-सारणी")],
      not: t("Only the office opens salary, spending and stock.", "वेतन, ख़र्च और सामान सिर्फ़ दफ़्तर खोल सकता है।"),
      screen: <Screen title={t("Your school", "आपका स्कूल")} sub={t("School office", "स्कूल दफ़्तर")}><div className="grid grid-cols-2 gap-2"><Number value="412" label={t("Present today", "आज उपस्थित")} ink="text-[#14694b]" /><Number value="23" label={t("Absent", "अनुपस्थित")} ink="text-[#c0273a]" /></div><Slip><p className="text-sm font-bold">{t("Absent three days in a row", "लगातार तीन दिन अनुपस्थित")}</p>{row(t("Rohit, class 7", "रोहित, कक्षा 7"), <Phone className="h-4 w-4 text-[#14694b]" />)}{row(t("Meena, class 4", "मीना, कक्षा 4"), <Phone className="h-4 w-4 text-[#14694b]" />)}</Slip><Slip tone="bg-[#fdf1d3]">{row(t("Fee due this month", "इस महीने बाक़ी फीस"), "₹84,500")}</Slip></Screen>,
    },
    {
      id: "teacher", icon: NotebookPen, name: t("Teacher", "शिक्षक"), line: t("Less register work, more teaching", "रजिस्टर कम, पढ़ाई ज़्यादा"),
      can: [t("Attendance for a class in one minute, even without network", "एक मिनट में कक्षा की हाज़िरी, नेटवर्क न हो तब भी"), t("Homework, marks and report cards", "गृहकार्य, अंक और रिपोर्ट कार्ड"), t("Whiteboard, slides and live classes", "व्हाइटबोर्ड, स्लाइड और लाइव कक्षा"), t("Print OMR sheets and check them with the phone camera", "ओएमआर शीट प्रिंट करें और फ़ोन के कैमरे से जाँचें")],
      not: t("A teacher sees only the classes the office gives.", "शिक्षक को सिर्फ़ वही कक्षाएँ दिखती हैं जो दफ़्तर देता है।"),
      screen: <Screen title={t("Class 9, Science", "कक्षा 9, विज्ञान")} sub={t("Teacher", "शिक्षक")}><Slip tone="bg-[#22346f] text-white">{row(t("Attendance is done", "हाज़िरी हो गई"), "38 / 38")}</Slip><Slip><p className="text-sm font-bold">{t("OMR test, 30 questions", "ओएमआर टेस्ट, 30 प्रश्न")}</p>{["ABCD", "ABCD"].map((letters, line) => <p key={line} className="mt-1.5 flex items-center gap-1.5 text-xs"><span className="w-4 font-bold">{line + 1}</span>{[...letters].map((letter, n) => <span key={letter} className={`grid h-6 w-6 place-items-center rounded-full border border-[#17224d] ${n === (line ? 3 : 1) ? "bg-[#17224d] text-white" : ""}`}>{letter}</span>)}<Check className="ml-auto h-4 w-4 text-[#14694b]" /></p>)}</Slip><Slip tone="bg-[#e2f3eb]">{row(t("36 sheets checked", "36 शीट जाँची"), t("average 71%", "औसत 71%"))}</Slip></Screen>,
    },
    {
      id: "parent", icon: Users, name: t("Parent", "अभिभावक"), line: t("Know the child's day from home", "घर बैठे बच्चे का पूरा दिन"),
      can: [t("A note on the phone when the child is absent", "बच्चा अनुपस्थित हो तो फ़ोन पर सूचना"), t("Homework, marks, timetable and exam dates", "गृहकार्य, अंक, समय-सारणी और परीक्षा तिथि"), t("Fee receipts on WhatsApp", "फीस की रसीद व्हाट्सऐप पर"), t("Write to the school and ask for leave", "स्कूल को संदेश और छुट्टी की अर्ज़ी")],
      not: t("A parent sees only their own child. Never any other child, salary or school money.", "अभिभावक को सिर्फ़ अपना बच्चा दिखता है। किसी और का बच्चा, वेतन या स्कूल का पैसा कभी नहीं।"),
      screen: <Screen title={t("Aarav, class 5", "आरव, कक्षा 5")} sub={t("Parent", "अभिभावक")}><Slip><p className="text-sm font-bold">{t("This week", "इस सप्ताह")}</p><p className="mt-1.5 grid grid-cols-6 gap-1 text-center text-sm font-bold">{["P", "P", "A", "P", "P", "L"].map((mark, n) => <span key={n} className={`rounded-md py-1 ${mark === "P" ? "bg-[#e2f3eb] text-[#14694b]" : mark === "A" ? "bg-[#fdeaec] text-[#c0273a]" : "bg-[#fdf1d3] text-[#8a5a00]"}`}>{mark}</span>)}</p></Slip><Slip>{row(t("Mathematics, unit test", "गणित, इकाई परीक्षा"), "18 / 20")}</Slip><Slip tone="bg-[#e2f3eb]"><p className="flex items-center gap-2 text-sm font-semibold text-[#14694b]"><IndianRupee className="h-4 w-4" />{t("December fee paid, receipt ready", "दिसंबर की फीस जमा, रसीद तैयार")}</p></Slip></Screen>,
    },
    {
      id: "student", icon: UserRound, name: t("Student", "विद्यार्थी"), line: t("The class stays open after the bell", "घंटी के बाद भी कक्षा खुली"),
      can: [t("Homework, books and practice of their own class", "अपनी कक्षा का गृहकार्य, किताबें और अभ्यास"), t("Live classes and the teacher's board", "लाइव कक्षा और शिक्षक का बोर्ड"), t("AI teacher that explains at class level", "कक्षा के स्तर पर समझाने वाला एआई शिक्षक"), t("LKG and UKG learn by listening and playing", "एलकेजी और यूकेजी सुनकर और खेलकर सीखते हैं")],
      not: t("A class 8 child sees only class 8.", "कक्षा 8 के बच्चे को सिर्फ़ कक्षा 8 दिखती है।"),
      screen: <Screen title={t("Diya, class 8", "दीया, कक्षा 8")} sub={t("Student", "विद्यार्थी")}><Slip tone="bg-[#fdeaec]"><p className="flex items-center gap-2 text-sm font-semibold text-[#c0273a]"><Video className="h-4 w-4" />{t("Science class is live now", "विज्ञान की कक्षा अभी लाइव है")}</p></Slip><Slip><p className="text-sm font-bold">{t("Homework", "गृहकार्य")}</p>{row(t("Fractions, 5 sums", "भिन्न, 5 सवाल"), t("Tomorrow", "कल"))}</Slip><div className="rounded-xl bg-[#17483a] p-3 text-white"><p className="text-lg">3/4 + 1/8 = 7/8</p><p className="text-xs text-white/75">{t("Teacher's board, today", "शिक्षक का बोर्ड, आज")}</p></div><Slip><p className="flex items-center gap-2 text-sm"><Play className="h-4 w-4 text-[#2549c9]" />{t("Listen and play", "सुनो और खेलो")}</p></Slip></Screen>,
    },
    {
      id: "driver", icon: Bus, name: t("Bus driver", "बस चालक"), line: t("One button shows where the bus is", "एक बटन से बस की जगह"),
      can: [t("Starts and stops sharing the bus's place", "बस की जगह दिखाना शुरू और बंद"), t("That school's parents see it on the map", "उसी स्कूल के अभिभावक नक़्शे पर देखते हैं")],
      not: t("The driver sees no student's record.", "चालक को किसी विद्यार्थी का रिकॉर्ड नहीं दिखता।"),
      screen: <Screen title={t("Bus 2, Nawalgarh road", "बस 2, नवलगढ़ रोड")} sub={t("Driver", "चालक")}><div className="relative h-40 overflow-hidden rounded-xl bg-[#dcebdc]"><svg viewBox="0 0 240 160" className="h-full w-full"><path d="M-10 130C50 120 60 60 120 70S190 40 250 20" fill="none" stroke="#fff" strokeWidth="16" /><path d="M-10 130C50 120 60 60 120 70" fill="none" stroke="#2549c9" strokeWidth="5" /></svg><span className="absolute top-[34%] left-[44%] grid h-9 w-9 place-items-center rounded-full bg-[#f3b52b]"><Bus className="h-5 w-5" /></span><MapPin className="absolute top-1 right-3 h-6 w-6 text-[#c0273a]" /></div><Slip tone="bg-[#14694b] text-white text-center font-semibold">{t("Sharing the bus's place", "बस की जगह दिख रही है")}</Slip></Screen>,
    },
  ];
}
