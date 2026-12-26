import { useState, type ReactNode } from "react";
import { Bus, CalendarCheck, CircleCheck, ClipboardPen, GraduationCap, IndianRupee, LayoutDashboard, MapPin, MessageCircle, Search, UserPlus, Users, type LucideIcon } from "lucide-react";
import { Mark } from "./bits";
import type { Speech } from "./public";

/** The office screen drawn with sample numbers. It is built from the same parts as the app, so it stays sharp on every screen and speaks both languages. */
export type View = "overview" | "fees" | "exams" | "bus";
type Say = Speech["t"];

const MONTHS: [string, string, number][] = [["Jul", "जुल", 612], ["Aug", "अग", 744], ["Sep", "सित", 701], ["Oct", "अक्टू", 838], ["Nov", "नव", 792], ["Dec", "दिस", 846]];
const RATE = [93, 95, 94, 91, 96, 95, 92, 94, 97, 95, 93, 94];
const views = (t: Say): [View, string, LucideIcon][] => [["overview", t("Overview", "झलक"), LayoutDashboard], ["fees", t("Fees", "फीस"), IndianRupee], ["exams", t("Exams", "परीक्षा"), ClipboardPen], ["bus", t("Transport", "बस"), Bus]];

function Panel({ title, side, children, className = "" }: { title: string; side?: string; children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-line bg-surface p-3 @2xl:p-4 ${className}`}><p className="mb-2.5 flex items-baseline justify-between gap-2 text-[0.8rem] font-semibold @2xl:text-[0.9rem]">{title}{side ? <span className="font-normal text-muted">{side}</span> : null}</p>{children}</section>;
}
function Number({ label, value, note, dot = "bg-green" }: { label: string; value: string; note: string; dot?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3 @2xl:p-3.5">
      <p className="flex items-center gap-1.5 text-[0.75rem] leading-tight text-muted @2xl:text-[0.82rem]"><span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />{label}</p>
      <p className="mt-1 text-[1.3rem] leading-none font-bold tabular-nums @2xl:text-[1.6rem]">{value}</p>
      <p className="mt-1 truncate text-[0.72rem] leading-tight text-muted @2xl:text-[0.8rem]">{note}</p>
    </div>
  );
}
function Row({ left, sub, right, tone = "" }: { left: string; sub: string; right: string; tone?: string }) {
  return <p className="flex items-center justify-between gap-3 border-b border-line py-2 text-[0.8rem] last:border-0 last:pb-0 @2xl:text-[0.88rem]"><span className="min-w-0"><span className="block truncate leading-tight font-semibold">{left}</span><span className="block truncate text-[0.74rem] text-muted @2xl:text-[0.8rem]">{sub}</span></span><span className={`shrink-0 font-semibold tabular-nums ${tone}`}>{right}</span></p>;
}
function Bar({ name, share, text }: { name: string; share: number; text: string }) {
  return <div className="mb-2.5 last:mb-0"><p className="flex justify-between gap-2 text-[0.78rem] @2xl:text-[0.86rem]"><span>{name}</span><span className="font-semibold tabular-nums">{text}</span></p><span aria-hidden className="mt-1 block h-2 rounded-[4px] bg-sunk"><span className="block h-full rounded-[4px] bg-green" style={{ width: `${share}%` }} /></span></div>;
}

function FeeColumns({ t, hi, tall = "h-24 @2xl:h-32" }: { t: Say; hi: boolean; tall?: string }) {
  const top = Math.max(...MONTHS.map((row) => row[2]));
  return (
    <div role="img" aria-label={MONTHS.map(([en, hindi, value]) => `${t(en, hindi)}: ₹${(value / 100).toFixed(2)} ${t("lakh", "लाख")}`).join(", ")} className={`flex items-end gap-2 @2xl:gap-3 ${tall}`}>
      {MONTHS.map(([en, hindi, value], index) => (
        <span key={en} className="flex h-full flex-1 flex-col justify-end text-center">
          {index === MONTHS.length - 1 ? <span className="mb-1 text-[0.7rem] font-semibold tabular-nums">{(value / 100).toFixed(1)}</span> : null}
          <span className={`front-grow block rounded-t-[4px] ${index === MONTHS.length - 1 ? "bg-green" : "bg-[#b9dccd]"}`} style={{ height: `${(value / top) * 78}%`, animationDelay: `${index * 70}ms` }} />
          <span className="mt-1 text-[0.68rem] text-muted @2xl:text-[0.76rem]">{hi ? hindi : en}</span>
        </span>
      ))}
    </div>
  );
}

function RateLine({ label }: { label: string }) {
  const at = (index: number, value: number) => [8 + index * 24.9, 94 - (value - 88) * 8.2] as const;
  const path = RATE.map((value, index) => at(index, value).join(",")).join(" L");
  const [endX, endY] = at(RATE.length - 1, RATE.at(-1)!);
  return (
    <svg viewBox="0 0 300 104" className="block w-full" role="img" aria-label={label}>
      {[90, 94, 98].map((value) => <g key={value}><line x1="8" x2="284" y1={at(0, value)[1]} y2={at(0, value)[1]} stroke="var(--line)" /><text x="299" y={at(0, value)[1] + 3} fontSize="8.5" textAnchor="end" fill="var(--muted)">{value}</text></g>)}
      <path d={`M${path} L${endX},100 L8,100 Z`} fill="var(--navy)" opacity="0.07" />
      <path d={`M${path}`} pathLength={1} fill="none" stroke="var(--navy)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" className="front-draw" />
      <circle cx={endX} cy={endY} r="4" fill="var(--navy)" stroke="var(--surface)" strokeWidth="2" />
    </svg>
  );
}

function Overview({ say, short }: { say: Speech; short: boolean }) {
  const { t, hi } = say;
  return (
    <div className="grid gap-2.5 @2xl:gap-3">
      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-3 @2xl:gap-3 @4xl:grid-cols-5">
        <Number label={t("Total students", "कुल विद्यार्थी")} value="1,248" note={t("32 sections", "32 वर्ग")} dot="bg-navy" />
        <Number label={t("Total teachers", "कुल शिक्षक")} value="64" note={t("and 21 other staff", "और 21 अन्य स्टाफ़")} dot="bg-navy" />
        <Number label={t("Today's attendance", "आज की हाज़िरी")} value="94%" note={t("All classes done", "सब कक्षाएँ पूरी")} />
        <Number label={t("Fees this month", "इस महीने की फीस")} value={`₹8.46 ${t("L", "लाख")}`} note={t("412 receipts", "412 रसीदें")} />
        <Number label={t("Fees pending", "बाक़ी फीस")} value={`₹2.13 ${t("L", "लाख")}`} note={t("96 families", "96 परिवार")} dot="bg-[#d99a1c]" />
        <div className="@4xl:hidden"><Number label={t("New admissions", "नए प्रवेश")} value="17" note={t("this month", "इस महीने")} dot="bg-navy" /></div>
      </div>
      <div className="grid gap-2.5 @2xl:grid-cols-2 @2xl:gap-3">
        <Panel title={t("Fee collection", "फीस वसूली")} side={t("₹ lakh", "₹ लाख")}><FeeColumns t={t} hi={hi} /></Panel>
        <Panel title={t("Attendance trend", "हाज़िरी का रुझान")} side={t("12 days, %", "12 दिन, %")} className={short ? "hidden @2xl:block" : ""}><RateLine label={`${t("Attendance trend", "हाज़िरी का रुझान")}: ${RATE.join(", ")}%`} /></Panel>
      </div>
      {short ? null : (
        <div className="grid gap-2.5 @2xl:grid-cols-2 @2xl:gap-3">
          <Panel title={t("Recent admissions", "नए प्रवेश")} side={t("17 this month", "इस महीने 17")}>
            <Row left={t("Aarohi Sharma", "आरोही शर्मा")} sub={t("Class 6", "कक्षा 6")} right={t("Approved", "मंज़ूर")} tone="text-green" />
            <Row left={t("Vivaan Meena", "विवान मीणा")} sub={t("Class 9", "कक्षा 9")} right={t("Papers due", "काग़ज़ बाक़ी")} tone="text-marigold" />
            <Row left={t("Zoya Khan", "ज़ोया ख़ान")} sub={t("Class 1", "कक्षा 1")} right={t("New form", "नया फ़ॉर्म")} />
          </Panel>
          <Panel title={t("Recent activity", "अभी-अभी")}>
            <Row left={t("Fee received, receipt sent", "फीस आई, रसीद गई")} sub={t("Class 8, ₹4,500", "कक्षा 8, ₹4,500")} right="10:42" />
            <Row left={t("Half-yearly marks added", "अर्धवार्षिक अंक भरे")} sub={t("Class 10, Mathematics", "कक्षा 10, गणित")} right="10:15" />
            <Row left={t("Bus 3 has reached", "बस 3 पहुँच गई")} sub={t("Station Road route", "स्टेशन रोड रूट")} right="08:06" />
          </Panel>
        </div>
      )}
    </div>
  );
}

function Fees({ say }: { say: Speech }) {
  const { t, hi } = say;
  const klass = (n: number) => t(`Class ${n}`, `कक्षा ${n}`);
  return (
    <div className="grid gap-2.5 @2xl:gap-3">
      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-4 @2xl:gap-3">
        <Number label={t("Received today", "आज आई")} value="₹64,500" note={t("18 receipts", "18 रसीदें")} />
        <Number label={t("This month", "इस महीने")} value={`₹8.46 ${t("L", "लाख")}`} note={t("412 receipts", "412 रसीदें")} />
        <Number label={t("Pending", "बाक़ी")} value={`₹2.13 ${t("L", "लाख")}`} note={t("96 families", "96 परिवार")} dot="bg-[#d99a1c]" />
        <Number label={t("In parts", "किस्त में")} value="138" note={t("students", "विद्यार्थी")} dot="bg-navy" />
      </div>
      <div className="grid gap-2.5 @2xl:grid-cols-2 @2xl:gap-3">
        <Panel title={t("Last six months", "पिछले छह महीने")} side={t("₹ lakh", "₹ लाख")}><FeeColumns t={t} hi={hi} tall="h-36 @2xl:h-48" /></Panel>
        <Panel title={t("Latest receipts", "नई रसीदें")}>
          <Row left={t("Kabir Singh", "कबीर सिंह")} sub={`${klass(8)}, UPI`} right="₹4,500" />
          <Row left={t("Ananya Gupta", "अनन्या गुप्ता")} sub={`${klass(5)}, ${t("cash", "नकद")}`} right="₹3,200" />
          <Row left={t("Rehan Ali", "रेहान अली")} sub={`${klass(11)}, UPI`} right="₹6,000" />
          <Row left={t("Pihu Yadav", "पीहू यादव")} sub={`${klass(2)}, ${t("part 2 of 3", "3 में से 2री किस्त")}`} right="₹2,400" />
        </Panel>
      </div>
    </div>
  );
}

function Exams({ say }: { say: Speech }) {
  const { t } = say;
  return (
    <div className="grid gap-2.5 @2xl:grid-cols-[1.1fr_1fr] @2xl:gap-3">
      <Panel title={t("Class 10, half-yearly average", "कक्षा 10, अर्धवार्षिक औसत")}>
        <Bar name={t("Hindi", "हिंदी")} share={78} text="78%" /><Bar name={t("English", "अंग्रेज़ी")} share={71} text="71%" /><Bar name={t("Mathematics", "गणित")} share={63} text="63%" /><Bar name={t("Science", "विज्ञान")} share={74} text="74%" /><Bar name={t("Social Science", "सामाजिक विज्ञान")} share={81} text="81%" />
      </Panel>
      <Panel title={t("Report cards", "रिपोर्ट कार्ड")} side={t("36 of 38 ready", "38 में 36 तैयार")}>
        <Row left={t("Ishita Verma", "इशिता वर्मा")} sub={t("Total 462 of 500", "कुल 500 में 462")} right="92%" />
        <Row left={t("Mohit Jat", "मोहित जाट")} sub={t("Total 438 of 500", "कुल 500 में 438")} right="88%" />
        <Row left={t("Sana Parveen", "सना परवीन")} sub={t("Total 431 of 500", "कुल 500 में 431")} right="86%" />
        <Row left={t("Dev Kumawat", "देव कुमावत")} sub={t("Total 417 of 500", "कुल 500 में 417")} right="83%" />
      </Panel>
    </div>
  );
}

function BusView({ say }: { say: Speech }) {
  const { t } = say;
  return (
    <div className="grid gap-2.5 @2xl:grid-cols-[1.25fr_1fr] @2xl:gap-3">
      <Panel title={t("Bus 3, on the way", "बस 3, रास्ते में")} side={t("moved a minute ago", "एक मिनट पहले")}>
        <svg viewBox="0 0 320 178" className="block w-full rounded-lg" role="img" aria-label={t("Map of the bus route", "बस के रास्ते का नक़्शा")}>
          <rect width="320" height="178" fill="#eaf1ee" />
          <path d="M0 44H320M0 122H320M70 0V178M168 0V178M262 0V178" stroke="#fff" strokeWidth="9" />
          <path d="M210 0c-8 50 38 70 20 178" stroke="#c9dff2" strokeWidth="13" fill="none" />
          {[[12, 58, 44, 48], [86, 58, 66, 22], [86, 88, 40, 20], [12, 136, 44, 30], [184, 136, 26, 30], [276, 58, 36, 50]].map(([x, y, w, h]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="3" fill="#dbe6e1" />)}
          <path d="M18 122H168V44H290" fill="none" stroke="#9fb0cf" strokeWidth="4" strokeDasharray="2 7" strokeLinecap="round" />
          <path d="M18 122H168V84" fill="none" stroke="var(--green)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="70" cy="122" r="5" fill="#fff" stroke="var(--green)" strokeWidth="3" /><circle cx="290" cy="44" r="6" fill="var(--navy)" stroke="#fff" strokeWidth="2.5" />
          <g transform="translate(154 70)"><rect width="28" height="28" rx="9" fill="var(--green)" stroke="#fff" strokeWidth="2.5" /><path d="M8 9h12v8H8zM10 20h2M16 20h2" stroke="#fff" strokeWidth="2" fill="none" strokeLinejoin="round" strokeLinecap="round" /></g>
        </svg>
      </Panel>
      <Panel title={t("Stops", "ठहराव")}>
        <Row left={t("Collectorate", "कलेक्ट्रेट")} sub={t("11 children", "11 बच्चे")} right="07:28" tone="text-green" />
        <Row left={t("Main bazaar", "मुख्य बाज़ार")} sub={t("9 children", "9 बच्चे")} right="07:36" tone="text-green" />
        <Row left={t("Station Road", "स्टेशन रोड")} sub={t("14 children", "14 बच्चे")} right={t("Next", "अगला")} />
        <Row left={t("School", "स्कूल")} sub={t("34 seats filled", "34 सीटें भरीं")} right="08:05" />
      </Panel>
    </div>
  );
}

/** Without pick the rail is only a picture. With it, each name opens that screen. */
export function Dash({ say, view = "overview", pick, short = false }: { say: Speech; view?: View; pick?: (next: View) => void; short?: boolean }) {
  const { t } = say;
  const extra: [string, LucideIcon][] = [[t("Students", "विद्यार्थी"), Users], [t("Staff", "स्टाफ़"), GraduationCap], [t("Attendance", "हाज़िरी"), CalendarCheck], [t("Admissions", "प्रवेश"), UserPlus]];
  const cell = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[0.86rem]";
  return (
    <div className="@container overflow-hidden rounded-2xl border border-line bg-sunk text-ink shadow-[0_40px_80px_-40px_rgb(19_31_69/0.45),0_2px_6px_rgb(19_31_69/0.06)]">
      <div className="flex">
        <div className="hidden w-44 shrink-0 flex-col gap-0.5 bg-navy p-3 text-white/80 @3xl:flex">
          <p className="mb-3 flex items-center gap-2 px-1 font-semibold text-white"><Mark className="h-7 w-7" />Edu Bharat</p>
          {views(t).map(([id, name, Icon]) => pick
            ? <button key={id} type="button" aria-pressed={view === id} onClick={() => pick(id)} className={`${cell} transition-colors ${view === id ? "bg-white font-semibold text-navy" : "hover:bg-white/10"}`}><Icon aria-hidden className="h-4 w-4" />{name}</button>
            : <span key={id} className={`${cell} ${view === id ? "bg-white font-semibold text-navy" : ""}`}><Icon aria-hidden className="h-4 w-4" />{name}</span>)}
          {extra.map(([name, Icon]) => <span key={name} className={cell}><Icon aria-hidden className="h-4 w-4" />{name}</span>)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 border-b border-line bg-surface px-3.5 py-2.5 @2xl:px-4">
            <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-[0.92rem] font-semibold @2xl:text-base">{t("Sunrise Public School", "सनराइज़ पब्लिक स्कूल")}</span><span className="text-[0.74rem] text-muted">{t("Sample data", "नमूना डेटा")}</span></span>
            <span className="hidden items-center gap-2 rounded-lg bg-sunk px-3 py-1.5 text-[0.82rem] text-muted @2xl:flex"><Search aria-hidden className="h-3.5 w-3.5" />{t("Find a student", "विद्यार्थी खोजें")}</span>
            <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-mint text-[0.8rem] font-bold text-green">SP</span>
          </div>
          <div key={view} className="p-2.5 @2xl:p-4">{view === "fees" ? <Fees say={say} /> : view === "exams" ? <Exams say={say} /> : view === "bus" ? <BusView say={say} /> : <Overview say={say} short={short} />}</div>
        </div>
      </div>
    </div>
  );
}

/** The dashboard a visitor can use: four screens, one tap each. */
export function LiveDash({ say }: { say: Speech }) {
  const [view, setView] = useState<View>("overview");
  return (
    <div>
      <div role="group" aria-label={say.t("Choose a screen", "स्क्रीन चुनें")} className="no-bar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 lg:justify-center">
        {views(say.t).map(([id, name, Icon]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4.5 font-semibold transition ${view === id ? "bg-white text-navy" : "bg-white/10 text-white hover:bg-white/20"}`}><Icon aria-hidden className="h-4 w-4" />{name}</button>)}
      </div>
      <Dash say={say} view={view} pick={setView} />
    </div>
  );
}

/** Three small things that happen by themselves, resting on the edge of the hero's dashboard. */
export function Floats({ t }: { t: Say }) {
  const card = "absolute z-10 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 pr-4 text-ink shadow-[0_24px_48px_-20px_rgb(19_31_69/0.4)]";
  const tile = "grid h-10 w-10 shrink-0 place-items-center rounded-xl";
  return (
    <>
      <div className={`${card} front-float -top-12 right-0 sm:right-10`}><span className={`${tile} bg-mint text-green`}><CircleCheck aria-hidden className="h-5 w-5" /></span><span className="leading-tight"><span className="block text-[0.9rem] font-semibold">{t("Fee received ₹4,500", "फीस आई ₹4,500")}</span><span className="text-[0.8rem] text-muted">{t("Receipt no. 2417", "रसीद नं. 2417")}</span></span></div>
      <div className={`${card} front-float -bottom-12 left-0 [animation-delay:-2.5s] sm:-left-6`}><span className={`${tile} bg-green text-white`}><MessageCircle aria-hidden className="h-5 w-5" /></span><span className="leading-tight"><span className="block text-[0.9rem] font-semibold">{t("Sent on WhatsApp", "व्हाट्सऐप पर भेजी")}</span><span className="text-[0.8rem] text-muted">{t("Receipt to the parent", "अभिभावक को रसीद")}</span></span></div>
      <div className={`${card} front-float right-6 -bottom-12 hidden [animation-delay:-4.5s] sm:flex`}><span className={`${tile} bg-blue-tint text-blue`}><MapPin aria-hidden className="h-5 w-5" /></span><span className="leading-tight"><span className="block text-[0.9rem] font-semibold">{t("Bus 3 is near", "बस 3 पास में है")}</span><span className="text-[0.8rem] text-muted">{t("Reaching in 4 minutes", "4 मिनट में पहुँचेगी")}</span></span></div>
    </>
  );
}
