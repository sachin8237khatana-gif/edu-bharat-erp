import { percent } from "./power.ts";

/** Rules and sentences for the school's numbers. Plain functions, so the page, the report and the tests agree. */

export type Span = "day" | "month" | "all";
export type TopChild = { id: string; name: string; classLabel: string; section: string; marked: number; absent: number; late: number; streak: number };
export type Why = { kind: "away" | "absent" | "marks" | "drop" | "fee"; n: number; of: number };
export type NeedsHelp = { id: string; name: string; classLabel: string; section: string; whys: Why[] };
export type Facts = {
  span: Span; from: string; to: string; classLabel: string; students: number; girls: number; boys: number;
  marked: number; here: number; late: number; absent: number; schoolDays: number;
  trend: { key: string; marked: number; here: number }[];
  classes: { label: string; students: number; marked: number; here: number; absent: number; due: number }[];
  top: TopChild[];
  fees: { got: number; count: number; due: number; lateFamilies: number; trend: { key: string; got: number }[] };
  subjects: { name: string; percent: number; n: number }[];
  joined: number; left: number; forms: number; homework: number; handed: number; leaves: number; incidents: number; spent: number; staffAway: number;
};

/** "2026-12" becomes the first and last day of the month. A day stands for itself. */
export function rangeOf(span: Span, at: string, today: string): { from: string; to: string } | null {
  if (span === "all") return { from: "2000-01-01", to: today };
  if (span === "day") return /^\d{4}-\d{2}-\d{2}$/.test(at) && !Number.isNaN(Date.parse(at)) && at <= today && at >= "2000-01-01" ? { from: at, to: at } : null;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(at) || at < "2000-01" || at > today.slice(0, 7)) return null;
  const end = new Date(Date.UTC(Number(at.slice(0, 4)), Number(at.slice(5)), 0)).toISOString().slice(0, 10);
  return { from: `${at}-01`, to: end > today ? today : end };
}

/** One day or month earlier or later. */
export function step(span: Span, at: string, by: number): string {
  if (span === "all") return at;
  if (span === "day") return new Date(Date.parse(`${at}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
  return new Date(Date.UTC(Number(at.slice(0, 4)), Number(at.slice(5, 7)) - 1 + by, 1)).toISOString().slice(0, 7);
}

/**
 * Fixed rules, not a guess about the future. A child is listed when one thing is serious or two things come together.
 * Marks are percentages of the child's last two exams, newest first.
 */
export function whysOf(child: { marked: number; absent: number; streak: number; exams: number[]; feeDaysLate: number }): Why[] {
  const whys: Why[] = [];
  let weight = 0;
  if (child.streak >= 3) { whys.push({ kind: "away", n: child.streak, of: 0 }); weight += 2; }
  if (child.marked >= 8 && percent(child.absent, child.marked) >= 25) { whys.push({ kind: "absent", n: child.absent, of: child.marked }); weight += 2; }
  const [last, before] = child.exams;
  if (last !== undefined && last < 33) { whys.push({ kind: "marks", n: last, of: 100 }); weight += 2; }
  if (last !== undefined && before !== undefined && before - last >= 15) { whys.push({ kind: "drop", n: last, of: before }); weight += last < 33 ? 1 : 2; }
  if (child.feeDaysLate >= 60) { whys.push({ kind: "fee", n: child.feeDaysLate, of: 0 }); weight += 1; }
  return weight >= 2 ? whys : [];
}

export function whyText(why: Why, hi: boolean): string {
  if (why.kind === "away") return hi ? `लगातार ${why.n} दिन से नहीं आए` : `Away ${why.n} days in a row`;
  if (why.kind === "absent") return hi ? `${why.of} में ${why.n} दिन अनुपस्थित` : `Absent ${why.n} of ${why.of} days`;
  if (why.kind === "marks") return hi ? `पिछली परीक्षा में ${why.n}%` : `${why.n}% in the last exam`;
  if (why.kind === "drop") return hi ? `अंक ${why.of}% से ${why.n}% हुए` : `Marks fell from ${why.of}% to ${why.n}%`;
  return hi ? `फीस ${why.n} दिन से बाक़ी` : `Fee ${why.n} days late`;
}

const money = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

/** The report in plain lines. Every number comes from the school's own records. */
export function factLines(facts: Facts, hi: boolean): string[] {
  const lines: string[] = [];
  const worst = [...facts.classes].filter((row) => row.marked >= 5 && row.absent).sort((a, b) => b.absent / b.marked - a.absent / a.marked)[0];
  const lead = facts.top[0];
  if (facts.marked) lines.push(hi ? `हाज़िरी ${percent(facts.here, facts.marked)}%, अनुपस्थिति ${facts.absent}, देर से ${facts.late}।` : `Attendance ${percent(facts.here, facts.marked)}%, absent ${facts.absent}, late ${facts.late}.`);
  else lines.push(hi ? "इस समय की कोई हाज़िरी दर्ज नहीं है।" : "No attendance is saved for this time.");
  if (worst) lines.push(hi ? `कक्षा ${worst.label} में सबसे ज़्यादा अनुपस्थिति, ${percent(worst.absent, worst.marked)}%।` : `Class ${worst.label} has the highest absence, ${percent(worst.absent, worst.marked)}%.`);
  if (lead && facts.span !== "day") lines.push(hi ? `सबसे ज़्यादा अनुपस्थित: ${lead.name}, कक्षा ${lead.classLabel}, ${lead.marked} में ${lead.absent} दिन।` : `Most absent: ${lead.name}, class ${lead.classLabel}, ${lead.absent} of ${lead.marked} days.`);
  lines.push(hi ? `फीस आई ${money(facts.fees.got)}, अभी बाक़ी ${money(facts.fees.due)}।` : `Fees received ${money(facts.fees.got)}, still due ${money(facts.fees.due)}.`);
  const low = facts.subjects.length > 1 ? [...facts.subjects].sort((a, b) => a.percent - b.percent)[0] : undefined;
  if (low) lines.push(hi ? `सबसे कम औसत ${low.name} में, ${low.percent}%।` : `The lowest average is in ${low.name}, ${low.percent}%.`);
  if (facts.joined || facts.left || facts.forms) lines.push(hi ? `नए प्रवेश ${facts.joined}, टीसी ${facts.left}, प्रवेश फ़ॉर्म ${facts.forms}।` : `New students ${facts.joined}, left with TC ${facts.left}, admission forms ${facts.forms}.`);
  if (facts.homework) lines.push(hi ? `गृहकार्य ${facts.homework} दिए, ${facts.handed} जमा हुए।` : `Homework given ${facts.homework}, handed in ${facts.handed}.`);
  return lines;
}

/** What the AI may read: numbers and codes. No child's name, phone or class roll goes out. */
export function codedFacts(facts: Facts): string {
  const money = (paise: number) => Math.round(paise / 100);
  return [
    `Period: ${facts.span === "day" ? facts.from : `${facts.from} to ${facts.to}`}. Students: ${facts.students}. School days marked: ${facts.schoolDays}.`,
    `Attendance marks: ${facts.marked}, present or late ${facts.here}, late ${facts.late}, absent ${facts.absent}.`,
    facts.classes.length ? `Classes (absent/marks, fee due in rupees): ${facts.classes.map((row) => `${row.label}: ${row.absent}/${row.marked}, ${money(row.due)}`).join("; ")}.` : "",
    facts.top.length ? `Most absent: ${facts.top.slice(0, 5).map((row, index) => `S${index + 1} class ${row.classLabel}, absent ${row.absent} of ${row.marked}, in a row ${row.streak}`).join("; ")}.` : "",
    `Fees in rupees: received ${money(facts.fees.got)}, due ${money(facts.fees.due)}, families past the last date ${facts.fees.lateFamilies}.`,
    facts.subjects.length ? `Average marks: ${facts.subjects.map((row) => `${row.name} ${row.percent}%`).join("; ")}.` : "",
    `Homework given ${facts.homework}, handed in ${facts.handed}. Leave notes ${facts.leaves}. Incidents ${facts.incidents}. New students ${facts.joined}. Left ${facts.left}. Admission forms ${facts.forms}.`,
  ].filter(Boolean).join("\n");
}
