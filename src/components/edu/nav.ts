import {
  BookOpen, Bot, BriefcaseBusiness, Building2, Bus, CalendarCheck, ChartNoAxesColumn, ClipboardCheck, ClipboardPen,
  FileSpreadsheet, FolderOpen, GraduationCap, House, IndianRupee, KeyRound, Landmark, LifeBuoy, LibraryBig, MapPinned,
  Megaphone, MessagesSquare, NotebookPen, Printer, Shield, Trophy, UserPlus, UserRound, Users, Warehouse, type LucideIcon,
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
      ["papers", "Papers", "काग़ज़ात", FolderOpen],
      ["daily", "Practice and PTM", "अभ्यास और पीटीएम", CalendarCheck],
      ["more", "Report card and help", "रिपोर्ट कार्ड और मदद", ClipboardCheck],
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
      ["notices", "Notices", "सूचनाएँ", Megaphone],
      ["papers", "Papers", "काग़ज़ात", FolderOpen],
      ["daily", "Pickup and PTM", "पिकअप और पीटीएम", KeyRound],
      ["more", "Report card and help", "रिपोर्ट कार्ड और मदद", ClipboardCheck],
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
      ["content", "Books", "किताबें", LibraryBig],
      ["support", "Support", "सहायता", LifeBuoy],
    ]],
    ["Platform", "मंच", [
      ["plans", "Plans", "योजनाएँ", GraduationCap],
      ["district", "Districts", "ज़िले", MapPinned],
      ["ai", "AI setup", "एआई सेटअप", Bot],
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
    ["Students", "विद्यार्थी", [
      ["admit", "Admissions", "प्रवेश", UserPlus],
      ["papers", "Papers", "काग़ज़ात", FolderOpen],
      ["books", "Books", "किताबें", LibraryBig],
      ["results", "Results and duty", "परिणाम और ड्यूटी", Trophy],
      ["records", "Certificates and notices", "प्रमाणपत्र और सूचनाएँ", Megaphone],
    ]],
    ["Office", "दफ़्तर", [
      ["daily", "Day report and bill", "दिन की रिपोर्ट और बिल", ClipboardCheck],
      ["ops", "Operations", "संचालन", Warehouse],
      ["more", "Campus tools", "कैंपस के काम", BriefcaseBusiness],
      ["print", "Print", "प्रिंट", Printer],
      ["data", "Import and backup", "डेटा और बैकअप", FileSpreadsheet],
      ["gov", "UDISE", "यूडाइस", Landmark],
      ["ask", "Ask", "पूछें", Bot],
    ]],
  ],
};

export function groupsFor(role: Role, lang: "en" | "hi"): Group[] {
  return (desks[role] ?? desks.school).map(([en, hi, items]) => ({
    title: lang === "hi" ? hi : en,
    items: items.map(([id, itemEn, itemHi, icon]) => ({ id, label: lang === "hi" ? itemHi : itemEn, icon })),
  }));
}

const roleNames: Record<string, [string, string]> = {
  student: ["Student", "विद्यार्थी"],
  parent: ["Parent", "अभिभावक"],
  teacher: ["Teacher", "शिक्षक"],
  school: ["School office", "स्कूल दफ़्तर"],
  platform: ["Platform owner", "मंच स्वामी"],
  driver: ["Driver", "चालक"],
};

export function roleName(role: string, lang: "en" | "hi") {
  const pair = roleNames[role];
  return pair ? pair[lang === "hi" ? 1 : 0] : role;
}
