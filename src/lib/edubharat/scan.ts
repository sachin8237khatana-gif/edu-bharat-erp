/** Turns what the AI read from a photo into rows the office can check. Nothing here is saved, and nothing is guessed: an unreadable box stays "?". */
import { birthDay } from "./entry.ts";

export type ScanKind = "students" | "attendance" | "marks";
export type ScanChild = { admissionNo: string; rollNo: string; name: string; father: string; mother: string; dob: string; gender: string; phone: string; address: string; admittedOn: string };
export type Mark = "present" | "absent" | "late" | "";
export type ScanDay = { roll: string; name: string; marks: Mark[] };
export type ScanSheet = { month: string; days: number[]; rows: ScanDay[] };
export type ScanMarks = { subjects: { name: string; max: number }[]; rows: { roll: string; name: string; marks: (number | null)[] }[] };

const line = (value: unknown, max = 120) => (typeof value === "string" || typeof value === "number" ? String(value).replace(/\s+/g, " ").trim().slice(0, max) : "");
const digits = (value: unknown) => line(value).replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966));
const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object") : []);
const field = (body: unknown, key: string) => (body && typeof body === "object" ? (body as Record<string, unknown>)[key] : undefined);

export function childrenFrom(body: unknown): ScanChild[] {
  return list(field(body, "rows")).slice(0, 80).map((row) => {
    const phone = digits(row.phone).replace(/\D/g, "").slice(-10);
    const sex = line(row.gender).toLowerCase();
    return {
      admissionNo: digits(row.admissionNo).slice(0, 30), rollNo: digits(row.rollNo).replace(/[^\dA-Za-z/-]/g, "").slice(0, 10), name: line(row.name, 80), father: line(row.fatherName, 80), mother: line(row.motherName, 80), dob: birthDay(digits(row.dob)),
      gender: /^(f|g|girl|female|लड़की|छात्रा|महिला)/.test(sex) ? "Girl" : /^(m|b|boy|male|लड़का|छात्र|पुरुष)/.test(sex) ? "Boy" : "", phone: /^[6-9]\d{9}$/.test(phone) ? phone : "", address: line(row.address, 200), admittedOn: birthDay(digits(row.admittedOn)),
    };
  }).filter((row) => row.name.length > 1);
}

/** P, a tick or a present word is present; A or a cross is absent. Anything else is left empty for a person to fill. */
export function markOf(value: string): Mark {
  const letter = value.trim().toUpperCase();
  if (["P", "✓", "✔", "/", "उ", "1", "PRESENT"].includes(letter)) return "present";
  if (["A", "✗", "✘", "X", "×", "अ", "0", "AB", "ABSENT"].includes(letter)) return "absent";
  if (["L", "LATE", "वि"].includes(letter)) return "late";
  return "";
}

export function sheetFrom(body: unknown, fallbackMonth: string): ScanSheet {
  const month = line(field(body, "month"));
  const raw = field(body, "days");
  const days = (Array.isArray(raw) ? raw : []).map((day) => Number(digits(day))).filter((day) => Number.isInteger(day) && day >= 1 && day <= 31).slice(0, 31);
  const rows = list(field(body, "rows")).slice(0, 80).map((row) => {
    const marks = Array.isArray(row.marks) ? row.marks.map((item) => line(item)) : line(row.marks, 80).replace(/\s/g, "").split("");
    return { roll: digits(row.roll).slice(0, 10), name: line(row.name, 80), marks: days.map((_, at) => markOf(marks[at] ?? "")) };
  }).filter((row) => row.roll || row.name);
  return { month: /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : fallbackMonth, days, rows };
}

export function marksFrom(body: unknown): ScanMarks {
  const subjects = list(field(body, "subjects")).slice(0, 14).map((row) => ({ name: line(row.name, 60), max: Math.round(Number(digits(row.max))) || 100 })).filter((row) => row.name);
  const rows = list(field(body, "rows")).slice(0, 80).map((row) => {
    const marks = Array.isArray(row.marks) ? row.marks : [];
    return { roll: digits(row.roll).slice(0, 10), name: line(row.name, 80), marks: subjects.map((subject, at) => { const value = digits(marks[at]); return /^\d+(\.\d+)?$/.test(value) && Number(value) <= subject.max ? Math.round(Number(value)) : null; }) };
  }).filter((row) => row.roll || row.name);
  return { subjects, rows };
}

/** Spelling in a register is never exact: "Sh. Ramesh Kr." and "RAMESH KUMAR". Vowels, dots and titles are dropped before two names are compared. */
const bones = (name: string) => name.toLowerCase().replace(/\b(sh|shri|smt|km|kumari|mr|mrs|ms|master|miss|श्री|श्रीमती|कुमारी)\b\.?/g, " ").replace(/[^\p{L}\s]/gu, "").replace(/[aeiou]/g, "").replace(/(.)\1+/g, "$1").trim().split(/\s+/).filter(Boolean);
export function alike(a: string, b: string): number {
  const [x, y] = [bones(a), bones(b)];
  if (!x.length || !y.length) return 0;
  const near = (one: string, two: string) => one === two || (Math.min(one.length, two.length) >= 2 && (one.startsWith(two) || two.startsWith(one)));
  const hits = x.filter((word) => y.some((other) => near(word, other))).length;
  return hits / Math.max(x.length, y.length);
}

export type Known = { id: string; name: string; rollNo: string };
/** Finds the child of the class behind a row on the photo. sure is false when only one of the roll number and the name agrees. */
export function whoIs(row: { roll: string; name: string }, class_: Known[], taken: Set<string>): { id: string; sure: boolean } | null {
  const free = class_.filter((kid) => !taken.has(kid.id));
  const roll = row.roll.replace(/^0+/, "");
  const byRoll = roll ? free.filter((kid) => kid.rollNo.trim().replace(/^0+/, "") === roll) : [];
  const best = row.name ? free.map((kid) => ({ kid, score: alike(row.name, kid.name) })).sort((a, b) => b.score - a.score) : [];
  if (byRoll.length === 1 && (!row.name || alike(row.name, byRoll[0]!.name) >= 0.5)) return { id: byRoll[0]!.id, sure: Boolean(row.name) };
  if (best[0] && best[0].score >= 0.66 && (best[1]?.score ?? 0) < best[0].score) return { id: best[0].kid.id, sure: !byRoll.length || byRoll.some((kid) => kid.id === best[0]!.kid.id) };
  // The roll number and the name point to different children. A person decides.
  return byRoll.length === 1 ? { id: byRoll[0]!.id, sure: false } : null;
}

const base = "You read one photo of a page from an Indian school. It may be in Hindi or English, printed or handwritten. Copy only what you can see. Never invent or complete anything. Use an empty string for what you cannot read. Keep names in the script they are written in. Answer with one JSON object and nothing else, no markdown.";
export const PROMPTS: Record<ScanKind, string> = {
  students: `${base} The page is an admission register or a class list. Form: {"rows":[{"admissionNo":"","rollNo":"","name":"","fatherName":"","motherName":"","dob":"DD/MM/YYYY","gender":"","phone":"","address":"","admittedOn":"DD/MM/YYYY"}]}. One object for each student row, in the order on the page.`,
  attendance: `${base} The page is a class attendance register. Form: {"month":"YYYY-MM","days":[1,2,3],"rows":[{"roll":"","name":"","marks":"PPA?L"}]}. "days" lists only the date columns that have marks in them. "marks" has exactly one letter for each of those days, in the same order: P present, A absent, L late, H holiday, ? not clear or empty. One object for each student row.`,
  marks: `${base} The page is a result or marks sheet. Form: {"subjects":[{"name":"","max":100}],"rows":[{"roll":"","name":"","marks":["45",""]}]}. "subjects" lists the subject columns from left to right and the full marks written for each. Leave out total, percentage, grade and rank columns. "marks" has one value for each subject, in the same order.`,
};
