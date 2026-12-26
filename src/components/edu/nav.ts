import {
  Baby, BookMarked, BookOpen, Bot, BriefcaseBusiness, Building2, Bus, CalendarCheck, CalendarX2, Camera, ChartNoAxesColumn, ClipboardCheck, ClipboardPen, Clock,
  FileSpreadsheet, FolderOpen, Globe, GraduationCap, House, IdCard, Images, IndianRupee, KeyRound, Landmark, LifeBuoy, LibraryBig, ListChecks, MapPinned,
  ChartPie, Megaphone, MessageCircle, MessageCircleQuestion, MessagesSquare, NotebookPen, NotebookText, Palette, PenLine, PhoneCall, Presentation, Printer, ScanLine, School, ScrollText, Share2, Shield, SlidersHorizontal, Trophy, UserPlus, UserRound, UserX, Users, Video, WalletCards, Warehouse, type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/edubharat/types";

export type Item = { id: string; label: string; icon: LucideIcon };
export type Group = { title: string; items: Item[] };

type Raw = [id: string, en: string, hi: string, icon: LucideIcon];
type RawGroup = [en: string, hi: string, items: Raw[]];

/** The first four of the first group sit in the phone's bottom bar. Every other section is one tap away under Menu. */
const desks: Record<Role | "school", RawGroup[]> = {
  student: [
    ["Every day", "रोज़", [
      ["home", "Home", "घर", House],
      ["learn", "Learn", "पढ़ाई", BookOpen],
      ["ai", "AI teacher", "एआई शिक्षक", Bot],
      ["progress", "Progress", "प्रगति", ChartNoAxesColumn],
    ]],
    ["Mine", "मेरा", [
      ["timetable", "Timetable", "समय-सारणी", Clock],
      ["lessons", "Boards and slides", "बोर्ड और स्लाइड", Presentation],
      ["doubts", "Ask your teacher", "शिक्षक से पूछें", MessageCircleQuestion],
      ["live", "Live classes", "लाइव कक्षा", Video],
      ["exams", "Exams and report card", "परीक्षा और रिपोर्ट कार्ड", ClipboardPen],
      ["photos", "School photos", "स्कूल की तस्वीरें", Images],
      ["papers", "Papers", "काग़ज़ात", FolderOpen],
      ["daily", "Practice and PTM", "अभ्यास और पीटीएम", CalendarCheck],
      ["more", "Library, bus and help", "पुस्तकालय, बस और मदद", ClipboardCheck],
      ["profile", "Profile", "प्रोफ़ाइल", UserRound],
    ]],
  ],
  parent: [
    ["Every day", "रोज़", [
      ["home", "Home", "घर", House],
      ["fees", "Fees", "फीस", IndianRupee],
      ["books", "Books", "किताबें", LibraryBig],
      ["messages", "Messages", "संदेश", MessagesSquare],
    ]],
    ["My child", "मेरा बच्चा", [
      ["timetable", "Timetable", "समय-सारणी", Clock],
      ["leave", "Leave", "छुट्टी", CalendarX2],
      ["lessons", "Boards and slides", "बोर्ड और स्लाइड", Presentation],
      ["doubts", "Ask your teacher", "शिक्षक से पूछें", MessageCircleQuestion],
      ["live", "Live classes", "लाइव कक्षा", Video],
      ["exams", "Exams and report card", "परीक्षा और रिपोर्ट कार्ड", ClipboardPen],
      ["photos", "School photos", "स्कूल की तस्वीरें", Images],
      ["notices", "Notices", "सूचनाएँ", Megaphone],
      ["papers", "Papers", "काग़ज़ात", FolderOpen],
      ["daily", "Pickup and PTM", "पिकअप और पीटीएम", KeyRound],
      ["more", "Library, bus and help", "पुस्तकालय, बस और मदद", ClipboardCheck],
      ["ask", "Ask", "पूछें", Bot],
      ["profile", "Profile", "प्रोफ़ाइल", UserRound],
    ]],
  ],
  teacher: [
    ["Every day", "रोज़", [
      ["today", "Home", "घर", House],
      ["class", "Attendance", "हाज़िरी", CalendarCheck],
      ["homework", "Homework", "गृहकार्य", NotebookPen],
      ["marks", "Marks", "अंक", ClipboardPen],
    ]],
    ["Class work", "कक्षा का काम", [
      ["messages", "Parents' messages", "अभिभावकों के संदेश", MessagesSquare],
      ["scan", "Scan a register", "रजिस्टर स्कैन करें", Camera],
      ["subjects", "Subjects", "विषय", BookMarked],
      ["syllabus", "Syllabus", "पाठ्यक्रम", ListChecks],
      ["doubts", "Students' questions", "विद्यार्थियों के सवाल", MessageCircleQuestion],
      ["mywork", "My periods and leave", "मेरी घंटियाँ और छुट्टी", Clock],
      ["reports", "Attendance register", "हाज़िरी रजिस्टर", FileSpreadsheet],
      ["live", "Live classes", "लाइव कक्षा", Video],
      ["board", "Whiteboard", "व्हाइटबोर्ड", PenLine],
      ["slides", "Slides", "स्लाइड", Presentation],
      ["omr", "OMR sheets", "ओएमआर शीट", ScanLine],
      ["qpaper", "Question paper", "प्रश्न पत्र", NotebookText],
      ["exams", "Exams and report card", "परीक्षा और रिपोर्ट कार्ड", Trophy],
      ["absence", "Who is absent", "कौन अनुपस्थित", UserX],
      ["leave", "Leave notes", "छुट्टी के नोट", CalendarX2],
      ["play", "Little learners", "नन्हे बच्चे", Baby],
      ["cards", "ID cards", "पहचान पत्र", IdCard],
      ["batches", "Batches", "बैच", Users],
      ["photos", "School photos", "स्कूल की तस्वीरें", Images],
      ["books", "Books", "किताबें", LibraryBig],
      ["daily", "Day report", "दिन की रिपोर्ट", ClipboardCheck],
      ["ask", "Ask", "पूछें", Bot],
    ]],
  ],
  driver: [["Bus", "बस", [["bus", "Bus", "बस", Bus]]]],
  platform: [
    ["Every day", "रोज़", [
      ["overview", "Overview", "झलक", ChartNoAxesColumn],
      ["schools", "Schools", "स्कूल", Building2],
      ["ai", "AI control", "एआई कंट्रोल", Bot],
      ["keys", "Calls", "कॉल", PhoneCall],
    ]],
    ["Platform", "पूरा मंच", [
      ["whatsapp", "WhatsApp setup", "व्हाट्सऐप सेटअप", MessageCircle],
      ["front", "First page and calls", "पहला पेज और अनुरोध", Globe],
      ["social", "Facebook and Instagram", "Facebook और Instagram", Share2],
      ["content", "Books", "किताबें", LibraryBig],
      ["support", "Support", "सहायता", LifeBuoy],
      ["prompts", "AI prompts and usage", "एआई प्रॉम्प्ट और उपयोग", SlidersHorizontal],
      ["plans", "Plans", "योजनाएँ", GraduationCap],
      ["district", "Districts", "ज़िले", MapPinned],
      ["safety", "Safety", "सुरक्षा", Shield],
    ]],
  ],
  school: [
    ["Every day", "रोज़", [
      ["overview", "Home", "घर", House],
      ["people", "People", "लोग", Users],
      ["academics", "Attendance", "हाज़िरी", CalendarCheck],
      ["fees", "Fees", "फीस", IndianRupee],
    ]],
    ["Principal", "प्रधानाचार्य", [
      ["insights", "School in numbers", "स्कूल का पूरा हाल", ChartPie],
      ["social", "Social media", "सोशल मीडिया", Share2],
      ["messages", "Parents' messages", "अभिभावकों के संदेश", MessagesSquare],
      ["whatsapp", "WhatsApp updates", "व्हाट्सऐप अपडेट", MessageCircle],
      ["staff", "Staff and salary", "स्टाफ़ और वेतन", BriefcaseBusiness],
      ["reports", "Reports", "रिपोर्ट", ChartNoAxesColumn],
      ["absence", "Who is absent most", "कौन सबसे अनुपस्थित", UserX],
      ["leave", "Leave notes", "छुट्टी के नोट", CalendarX2],
      ["exams", "Exams and report card", "परीक्षा और रिपोर्ट कार्ड", ClipboardPen],
      ["gov", "Government data", "सरकारी डेटा", Landmark],
      ["cards", "ID cards", "पहचान पत्र", IdCard],
      ["session", "New session", "नया सत्र", WalletCards],
    ]],
    ["Teaching", "पढ़ाई", [
      ["timetable", "Timetable", "समय-सारणी", Clock],
      ["marks", "Marks", "अंक", NotebookPen],
      ["scan", "Scan a register", "रजिस्टर स्कैन करें", Camera],
      ["subjects", "Subjects", "विषय", BookMarked],
      ["syllabus", "Syllabus", "पाठ्यक्रम", ListChecks],
      ["doubts", "Students' questions", "विद्यार्थियों के सवाल", MessageCircleQuestion],
      ["live", "Live classes", "लाइव कक्षा", Video],
      ["board", "Whiteboard", "व्हाइटबोर्ड", PenLine],
      ["slides", "Slides", "स्लाइड", Presentation],
      ["omr", "OMR sheets", "ओएमआर शीट", ScanLine],
      ["qpaper", "Question paper", "प्रश्न पत्र", NotebookText],
      ["books", "Books", "किताबें", LibraryBig],
      ["batches", "Batches", "बैच", School],
      ["play", "Little learners", "नन्हे बच्चे", Baby],
      ["photos", "School photos", "स्कूल की तस्वीरें", Images],
    ]],
    ["Students", "विद्यार्थी", [
      ["admit", "Admissions", "प्रवेश", UserPlus],
      ["papers", "Papers", "काग़ज़ात", FolderOpen],
      ["results", "Results and duty", "परिणाम और ड्यूटी", Trophy],
      ["certificates", "TC and certificates", "टीसी और प्रमाणपत्र", ScrollText],
      ["records", "Notices", "सूचनाएँ", Megaphone],
    ]],
    ["Office", "दफ़्तर", [
      ["website", "School website", "स्कूल की वेबसाइट", Globe],
      ["posters", "Posters", "पोस्टर", Palette],
      ["daily", "Day report and bill", "दिन की रिपोर्ट और बिल", ClipboardCheck],
      ["ops", "Library, spending, stock", "पुस्तकालय, ख़र्च, सामान", Warehouse],
      ["more", "Campus tools", "कैंपस के काम", ClipboardPen],
      ["print", "Print", "प्रिंट", Printer],
      ["data", "Import and backup", "डेटा और बैकअप", FileSpreadsheet],
      ["ask", "Ask", "पूछें", Bot],
    ]],
  ],
};

/** Every section keeps one colour in the menu, on the home screen and beside its own title, so it can be found without reading. */
const hues: [string, string][] = [
  ["#2f62e6", "home today overview people live support ai insights"], ["#14805a", "fees whatsapp class academics board leave plans records"], ["#7a45d4", "learn books omr papers exams prompts schools scan"],
  ["#d4570c", "homework batches slides daily district content data"], ["#c92f74", "messages photos posters notices admit doubts social"], ["#0a7f90", "timetable mywork gov website front lessons bus keys syllabus"],
  ["#a86a00", "marks progress results cards print play certificates"], ["#c93344", "absence qpaper staff safety"], ["#4a55c8", "reports subjects session ops ask profile more"],
];
export function hueOf(id: string) {
  return hues.find(([, ids]) => ids.split(" ").includes(id))?.[0] ?? "#2f62e6";
}

/** Which menu item needs which feature. A feature Edu Bharat switched off for a school leaves its menu. */
const needs: Record<string, string> = { live: "live", play: "play", photos: "photos", qpaper: "papers", batches: "batches", whatsapp: "whatsapp" };

export function groupsFor(role: Role, lang: "en" | "hi", options: { off?: string[]; small?: boolean } = {}): Group[] {
  const off = options.off ?? [];
  const groups = (desks[role] ?? desks.school).map(([en, hi, items]) => ({
    title: lang === "hi" ? hi : en,
    items: items.filter(([id]) => role === "platform" || !off.includes(needs[id] ?? "")).map(([id, itemEn, itemHi, icon]) => ({ id, label: lang === "hi" ? itemHi : itemEn, icon })),
  }));
  // A small child gets the listening games in the bottom bar, next to Home.
  if (options.small && !off.includes("play") && (role === "student" || role === "parent")) groups[0]!.items.splice(1, 0, { id: "play", label: lang === "hi" ? "सुनो-खेलो" : "Play", icon: Baby });
  return groups.filter((group) => group.items.length);
}

const roleNames: Record<string, [string, string]> = {
  student: ["Student", "विद्यार्थी"],
  parent: ["Parent", "अभिभावक"],
  teacher: ["Teacher", "शिक्षक"],
  school: ["School office", "स्कूल दफ़्तर"],
  platform: ["Platform owner", "Edu Bharat एडमिन"],
  driver: ["Driver", "चालक"],
};

export function roleName(role: string, lang: "en" | "hi") {
  const pair = roleNames[role];
  return pair ? pair[lang === "hi" ? 1 : 0] : role;
}
