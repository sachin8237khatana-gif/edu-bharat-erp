/** Pure helpers for the control room, the principal's desk and the class desk. Safe on the phone and the server. */

export const FEATURE_NAMES = {
  ai: ["AI teacher", "एआई शिक्षक"],
  calls: ["Parent calls", "अभिभावक कॉल"],
  sms: ["Parent SMS", "अभिभावक एसएमएस"],
  whatsapp: ["WhatsApp receipts", "व्हाट्सऐप रसीद"],
  live: ["Live classes", "लाइव कक्षा"],
  play: ["Little learners", "नन्हे बच्चे"],
  photos: ["School photos", "स्कूल की तस्वीरें"],
  papers: ["Question papers", "प्रश्न पत्र"],
  batches: ["Batches", "बैच"],
} as const;
export type Feature = keyof typeof FEATURE_NAMES;
export const FEATURES = Object.keys(FEATURE_NAMES) as Feature[];

export const CLASS_ORDER = ["Nursery", "LKG", "UKG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

/** The next class, or null for class 12 and for a label this list does not know. */
export function nextClass(label: string): string | null {
  const index = CLASS_ORDER.findIndex((item) => item.toLowerCase() === label.trim().toLowerCase());
  return index >= 0 && index + 1 < CLASS_ORDER.length ? CLASS_ORDER[index + 1]! : null;
}

export function classSort(a: string, b: string): number {
  const at = (label: string) => {
    const index = CLASS_ORDER.findIndex((item) => item.toLowerCase() === label.trim().toLowerCase());
    return index < 0 ? 99 : index;
  };
  return at(a) - at(b) || a.localeCompare(b, "en", { numeric: true });
}

/** "2026-27" becomes "2027-28". Anything else is left alone. */
export function nextYear(year: string): string {
  const match = year.match(/^(\d{4})-(\d{2})$/);
  if (!match) return year;
  const start = Number(match[1]) + 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function isSmall(label: string): boolean {
  return ["PLAY", "PLAYSCHOOL", "NURSERY", "LKG", "UKG", "1"].includes(label.trim().toUpperCase());
}

/** Marks to a grade on the nine-step scale CBSE prints. The school may write its own scheme over it. */
export function gradeOf(percent: number): string {
  const steps: [number, string][] = [[91, "A1"], [81, "A2"], [71, "B1"], [61, "B2"], [51, "C1"], [41, "C2"], [33, "D"], [21, "E1"]];
  return steps.find(([from]) => Math.round(percent) >= from)?.[1] ?? "E2";
}

export type AbsentRow = { id: string; name: string; classLabel: string; section: string; absent: number; late: number; marked: number; streak: number; lastDay: string };
export type AbsenceReport = {
  days: number;
  marked: number;
  absent: number;
  students: AbsentRow[];
  classes: { label: string; marked: number; absent: number }[];
  weekdays: { day: number; marked: number; absent: number }[];
};

export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const WEEK_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEK_HI = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
export const weekday = (day: number, hi: boolean) => (hi ? WEEK_HI : WEEK_EN)[day] ?? "";

/** What the register itself says, in plain words. This is shown even when no AI key is set. */
export function absenceText(report: AbsenceReport, hi: boolean): string {
  if (!report.marked) return hi ? `पिछले ${report.days} दिन में कोई हाज़िरी दर्ज नहीं है।` : `No attendance is saved for the last ${report.days} days.`;
  const top = report.students.filter((row) => row.absent > 0);
  if (!top.length) return hi ? `पिछले ${report.days} दिन में कोई अनुपस्थित नहीं रहा।` : `Nobody was absent in the last ${report.days} days.`;
  const lead = top[0]!;
  const worst = (list: { marked: number; absent: number }[]) => [...list].filter((row) => row.marked >= 5).sort((a, b) => b.absent / b.marked - a.absent / a.marked)[0];
  const klass = worst(report.classes) as AbsenceReport["classes"][number] | undefined;
  const week = worst(report.weekdays) as AbsenceReport["weekdays"][number] | undefined;
  const streaks = top.filter((row) => row.streak >= 3);
  const lines = hi
    ? [
        `सबसे ज़्यादा अनुपस्थित: ${lead.name}, कक्षा ${lead.classLabel}। ${lead.marked} में से ${lead.absent} दिन (${percent(lead.absent, lead.marked)}%)।`,
        top.length > 1 ? `इसके बाद: ${top.slice(1, 4).map((row) => `${row.name} (${row.absent})`).join(", ")}।` : "",
        streaks.length ? `लगातार 3 या ज़्यादा दिन से नहीं आए: ${streaks.slice(0, 5).map((row) => `${row.name} (${row.streak})`).join(", ")}। इनके घर बात करें।` : "",
        klass?.absent ? `कक्षा ${klass.label} में सबसे ज़्यादा अनुपस्थिति है, ${percent(klass.absent, klass.marked)}%।` : "",
        week?.absent && report.weekdays.length > 1 ? `${weekday(week.day, true)} को सबसे ज़्यादा बच्चे नहीं आते, ${percent(week.absent, week.marked)}%।` : "",
      ]
    : [
        `Most absent: ${lead.name}, class ${lead.classLabel}. ${lead.absent} of ${lead.marked} marked days (${percent(lead.absent, lead.marked)}%).`,
        top.length > 1 ? `Next: ${top.slice(1, 4).map((row) => `${row.name} (${row.absent})`).join(", ")}.` : "",
        streaks.length ? `Away for 3 or more marked days in a row: ${streaks.slice(0, 5).map((row) => `${row.name} (${row.streak})`).join(", ")}. Speak to these families first.` : "",
        klass?.absent ? `Class ${klass.label} has the highest absence, ${percent(klass.absent, klass.marked)}%.` : "",
        week?.absent && report.weekdays.length > 1 ? `Most children stay away on ${weekday(week.day, false)}, ${percent(week.absent, week.marked)}%.` : "",
      ];
  return lines.filter(Boolean).join("\n");
}

/** A question like "sabse zyada absent kaun hai" gets the ranking, not the day's count. */
export function asksWhoIsAbsent(question: string): boolean {
  const q = question.toLowerCase();
  const about = /absent|absen|anupasthit|gair ?hazir|gairhajir|अनुपस्थित|गैर ?हाज़िर|ग़ैरहाज़िर|नहीं आ|nahi aa/.test(q);
  const who = /most|sabse|zyada|jyada|jayda|who|kaun|kon\b|सबसे|कौन|ज़्यादा|ज्यादा/.test(q);
  return about && who;
}

export const SOCIAL = ["General", "SC", "ST", "OBC", "MBC", "EWS"];
export const MINORITY = ["None", "Muslim", "Christian", "Sikh", "Buddhist", "Parsi", "Jain"];

export type GovRow = {
  id: string; name: string; classLabel: string; section: string; rollNo: string; gender: string; dob: string; father: string; mother: string; phone: string; address: string;
  admissionNo: string; admissionDate: string; pen: string; apaar: string; category: string; minority: string; motherTongue: string; bpl: boolean; specialNeeds: boolean; rte: boolean;
};

/** What the UDISE+ student form will ask for and this child's record does not have yet. */
export function govMissing(row: GovRow): string[] {
  const list: [boolean, string][] = [
    [Boolean(row.name), "Name"], [Boolean(row.gender), "Gender"], [/^\d{4}-\d{2}-\d{2}$/.test(row.dob), "Date of birth"],
    [Boolean(row.father), "Father or guardian"], [Boolean(row.mother), "Mother's name"], [row.phone.replace(/\D/g, "").length >= 10, "Mobile"],
    [Boolean(row.address), "Address"], [Boolean(row.admissionNo), "Admission number"], [Boolean(row.admissionDate), "Admission date"],
    [Boolean(row.category), "Social category"], [Boolean(row.motherTongue), "Mother tongue"],
  ];
  return list.filter(([ok]) => !ok).map(([, label]) => label);
}

/** One CSV cell. A leading = + - @ is made plain text, so a name can never run as a formula in Excel. */
export function csvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function receiptText(row: { school: string; child: string; classLabel: string; title: string; amountPaise: number; receiptNo: string; paidOn: string; link: string }): string {
  return [
    `${row.school}: fee receipt`,
    `${row.child}, class ${row.classLabel}`,
    `${row.title}: Rs ${(row.amountPaise / 100).toLocaleString("en-IN")}`,
    `Receipt ${row.receiptNo}, ${row.paidOn}`,
    row.link,
  ].join("\n");
}
