import { useState } from "react";
import { BookOpen, Bus, CalendarCheck, Check, ClipboardPen, FileText, IndianRupee, MessageCircle, Presentation, UserPlus, type LucideIcon } from "lucide-react";
import { Face, type Who } from "./art";
import { Mark } from "./bits";
import type { Speech } from "./public";

/** A screen of the app itself, taken from the app. The files are in public/front, one for each language. */
export function PhoneShot({ shot, alt, className = "" }: { shot: string; alt: string; className?: string }) {
  return <div className={`aspect-[390/800] overflow-hidden rounded-[2rem] border-[7px] border-[#0e1836] bg-sunk shadow-[0_36px_60px_-32px_rgb(19_31_69/0.6)] ${className}`}><img key={shot} src={`/front/${shot}.webp`} width={390} height={800} loading="lazy" decoding="async" alt={alt} className="land-in block h-full w-full object-cover object-top" /></div>;
}

type Hand = [who: Who | "app", name: string, does: string];

/** The clearest way to say what the app is: one job, and what each person sees of it. */
export function Follow({ say }: { say: Speech }) {
  const { t, lang } = say;
  const office = t("Office", "दफ़्तर"), teacher = t("Teacher", "शिक्षक"), parent = t("Parent", "अभिभावक"), student = t("Student", "विद्यार्थी"), principal = t("Principal", "प्रधानाचार्य"), driver = t("Driver", "चालक"), app = t("By itself", "अपने आप");
  const jobs: { id: string; Icon: LucideIcon; name: string; shot: string; hands: Hand[] }[] = [
    { id: "fee", Icon: IndianRupee, name: t("Fee", "फीस"), shot: "fees", hands: [
      ["school", office, t("Takes the fee and taps once.", "फीस लेता है और एक बार दबाता है।")], ["app", app, t("The receipt is made and the day's total is added up.", "रसीद बनती है और दिन का जोड़ हो जाता है।")],
      ["parent", parent, t("Gets the receipt on the phone.", "फ़ोन पर रसीद पाते हैं।")], ["school", principal, t("Sees what came in today and what is still due.", "देखते हैं आज कितना आया और कितना बाक़ी है।")]] },
    { id: "homework", Icon: BookOpen, name: t("Homework", "गृहकार्य"), shot: "homework", hands: [
      ["teacher", teacher, t("Writes it once for the whole class.", "पूरी कक्षा के लिए एक बार लिखते हैं।")], ["student", student, t("Sees it on the phone and sends a photo of the notebook.", "फ़ोन पर देखता है और कॉपी की फ़ोटो भेजता है।")],
      ["teacher", teacher, t("Checks the photo and writes a line.", "फ़ोटो जाँचकर एक लाइन लिखते हैं।")], ["parent", parent, t("Sees what is done and what is left.", "देखते हैं क्या हो गया और क्या बाक़ी है।")]] },
    { id: "exam", Icon: ClipboardPen, name: t("Exam", "परीक्षा"), shot: "card", hands: [
      ["teacher", teacher, t("Fills the marks of the class.", "कक्षा के अंक भरते हैं।")], ["app", app, t("Totals, grades and ranks are worked out.", "जोड़, ग्रेड और स्थान निकल आते हैं।")],
      ["parent", parent, t("Opens the report card at home and prints it.", "घर बैठे रिपोर्ट कार्ड खोलते और छापते हैं।")], ["school", principal, t("Sees which class needs help in which subject.", "देखते हैं किस कक्षा को किस विषय में मदद चाहिए।")]] },
    { id: "admission", Icon: UserPlus, name: t("Admission", "प्रवेश"), shot: "admit", hands: [
      ["parent", parent, t("Fills the form at home and adds photos of the papers.", "घर से फ़ॉर्म भरकर काग़ज़ों की फ़ोटो लगाते हैं।")], ["school", office, t("Checks it and gives admission with one tap.", "जाँचकर एक टैप में प्रवेश देता है।")],
      ["app", app, t("Register number, roll number and login are ready.", "रजिस्टर नंबर, रोल नंबर और लॉगिन तैयार।")], ["school", office, t("Years later, gives the TC from the same record.", "सालों बाद उसी रिकॉर्ड से टीसी देता है।")]] },
    { id: "bus", Icon: Bus, name: t("Bus", "बस"), shot: "bus", hands: [
      ["driver", driver, t("Presses one button when the bus starts.", "बस चलते समय एक बटन दबाते हैं।")], ["parent", parent, t("Sees the bus on the map.", "नक़्शे पर बस देखते हैं।")], ["school", office, t("Sees every bus of the school.", "स्कूल की सब बसें देखता है।")]] },
  ];
  const [at, setAt] = useState(0);
  const job = jobs[at]!;
  return (
    <>
      <div role="group" aria-label={t("Choose a job", "काम चुनें")} className="mt-8 flex flex-wrap gap-2">
        {jobs.map(({ id, Icon, name }, index) => <button key={id} type="button" aria-pressed={at === index} onClick={() => setAt(index)} className={`inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full px-4 text-[1.05rem] font-semibold transition active:scale-[0.97] sm:min-h-13 sm:px-5 sm:text-lg ${at === index ? "bg-navy text-white" : "bg-surface text-ink hover:bg-white/70"}`}><Icon aria-hidden className="h-5 w-5" />{name}</button>)}
      </div>
      <div className="mt-9 grid items-center gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
        <ol aria-live="polite" className="grid">
          {job.hands.map(([who, name, does], index) => (
            <li key={`${job.id}${index}`} className="land-in relative flex gap-4 pb-7 last:pb-0 sm:gap-6 sm:pb-9">
              {index < job.hands.length - 1 ? <span aria-hidden className="absolute top-14 bottom-0 left-7 w-0.5 -translate-x-1/2 bg-green/40 sm:left-9" /> : null}
              <span className="relative shrink-0">{who === "app" ? <Mark className="h-14 w-14 rounded-2xl sm:h-18 sm:w-18" /> : <Face who={who} className="h-14 w-14 sm:h-18 sm:w-18" />}</span>
              <div className="pt-0.5 sm:pt-2"><p className="font-semibold text-green">{name}</p><p className="text-xl leading-snug font-medium sm:text-2xl">{does}</p></div>
            </li>
          ))}
        </ol>
        <PhoneShot shot={`${job.shot}-${lang}`} alt={t(`The app's own screen: ${job.name}`, `ऐप की असली स्क्रीन: ${job.name}`)} className="mx-auto w-[17rem] max-w-[78vw]" />
      </div>
    </>
  );
}

export function Everyone({ say }: { say: Speech }) {
  const { t } = say;
  const people: [Who, string, string[]][] = [
    ["school", t("Principal and office", "प्रधानाचार्य और दफ़्तर"), [t("Fees, receipts and dues", "फीस, रसीद और बाक़ी"), t("Admission to TC", "प्रवेश से टीसी तक"), t("Staff, leave and salary", "स्टाफ़, छुट्टी और वेतन"), t("Timetable in one tap", "एक टैप में समय-सारणी"), t("A report every evening", "हर शाम रिपोर्ट")]],
    ["teacher", t("Teacher", "शिक्षक"), [t("Attendance by phone", "फ़ोन से हाज़िरी"), t("Homework and marks", "गृहकार्य और अंक"), t("Live class with slides", "स्लाइड के साथ लाइव कक्षा"), t("Question papers with AI", "एआई से प्रश्न पत्र"), t("Own periods and leave", "अपनी घंटियाँ और छुट्टी")]],
    ["parent", t("Parent", "अभिभावक"), [t("All own children in one login", "एक लॉगिन में अपने सब बच्चे"), t("Fee, receipt and last date", "फीस, रसीद और आख़िरी तारीख़"), t("Report card at home", "घर पर रिपोर्ट कार्ड"), t("Message to the teacher", "शिक्षक को संदेश"), t("The bus on the map", "नक़्शे पर बस")]],
    ["student", t("Student", "विद्यार्थी"), [t("Books and lessons", "किताबें और पाठ"), t("Homework and live class", "गृहकार्य और लाइव कक्षा"), t("Questions to the teacher", "शिक्षक से सवाल"), t("AI teacher for doubts", "समझने के लिए एआई शिक्षक"), t("Talking games for LKG and UKG", "एलकेजी-यूकेजी के बोलने वाले खेल")]],
  ];
  return (
    <div className="mt-9 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {people.map(([who, name, list]) => (
        <article key={who} className="rise max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:gap-x-4">
          <Face who={who} className="h-20 w-20 rounded-3xl sm:h-24 sm:w-24" />
          <div><h3 className="text-2xl leading-tight font-semibold sm:mt-4">{name}</h3>
            <ul className="mt-3 grid gap-2.5 text-lg leading-snug">{list.map((line) => <li key={line} className="flex gap-2.5"><Check aria-hidden className="mt-1 h-5 w-5 shrink-0 text-green" />{line}</li>)}</ul></div>
        </article>
      ))}
    </div>
  );
}

export function Everything({ say }: { say: Speech }) {
  const { t } = say;
  const groups: [string, LucideIcon, string[]][] = [
    [t("Every day", "रोज़ के काम"), CalendarCheck, [t("Attendance", "हाज़िरी"), t("Homework", "गृहकार्य"), t("Timetable", "समय-सारणी"), t("Notices", "सूचनाएँ"), t("Messages with parents", "अभिभावकों से संदेश"), t("Leave notes", "छुट्टी के नोट")]],
    [t("Money", "पैसा"), IndianRupee, [t("Fees in parts", "किस्तों में फीस"), t("Receipts", "रसीदें"), t("Online payment by UPI", "UPI से ऑनलाइन फीस"), t("Salary slips", "वेतन पर्ची"), t("Spending", "ख़र्च"), t("Day and month totals", "दिन और महीने का जोड़")]],
    [t("Study", "पढ़ाई"), Presentation, [t("CBSE and RBSE books", "CBSE और RBSE किताबें"), t("Live classes", "लाइव कक्षाएँ"), t("Whiteboard and slides", "व्हाइटबोर्ड और स्लाइड"), t("Exams and report cards", "परीक्षा और रिपोर्ट कार्ड"), t("OMR sheets checked by phone", "फ़ोन से ओएमआर जाँच"), t("Coaching batches", "कोचिंग बैच")]],
    [t("Papers", "काग़ज़ात"), FileText, [t("Admission forms", "प्रवेश फ़ॉर्म"), t("TC, bonafide, character", "टीसी, बोनाफ़ाइड, चरित्र"), t("ID cards", "पहचान पत्र"), t("UDISE+ details", "यूडाइस+ की जानकारी"), t("Children's documents", "बच्चों के दस्तावेज़"), t("Old registers from a photo", "फ़ोटो से पुराने रजिस्टर")]],
    [t("Campus", "कैंपस"), Bus, [t("Bus", "बस"), t("Library", "पुस्तकालय"), t("Hostel", "छात्रावास"), t("Stock", "सामान"), t("Visitors", "आने वाले"), t("School's own web page", "स्कूल की अपनी वेबसाइट")]],
    [t("Reaching parents", "अभिभावकों तक"), MessageCircle, [t("WhatsApp for attendance and fees", "हाज़िरी और फीस के व्हाट्सऐप"), t("Notices in the app", "ऐप में सूचना"), t("Parents' meeting times", "अभिभावक बैठक का समय"), t("Facebook and Instagram posts", "Facebook और Instagram पोस्ट"), t("Posters", "पोस्टर"), t("Photo album", "तस्वीरों का एल्बम")]],
  ];
  return (
    <div className="mt-9 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map(([name, Icon, list]) => (
        <div key={name} className="rise border-t-2 border-navy pt-4">
          <h3 className="flex items-center gap-3 text-2xl font-semibold"><Icon aria-hidden className="h-6 w-6 text-green" strokeWidth={1.9} />{name}</h3>
          <ul className="mt-3 grid gap-x-4 gap-y-1.5 max-sm:grid-cols-2 text-lg leading-snug text-muted">{list.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}
