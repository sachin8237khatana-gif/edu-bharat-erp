/** Pure helpers for import, papers, alerts, and backups. Safe on the phone and the server. */

export const DOC_CATEGORIES = [
  "aadhaar",
  "birth_certificate",
  "tc",
  "marksheet",
  "caste_income",
  "bank_passbook",
  "photo",
  "medical",
  "admission_form",
  "other",
] as const;

export type DocCategory = (typeof DOC_CATEGORIES)[number];

export const STUDENT_FIELDS = [
  "name",
  "classLabel",
  "section",
  "rollNo",
  "fatherName",
  "motherName",
  "dob",
  "gender",
  "address",
  "phone",
  "previousSchool",
  "admissionNo",
] as const;

export type StudentField = (typeof STUDENT_FIELDS)[number];

export type StudentDraft = Record<StudentField, string>;

export const emptyDraft = (): StudentDraft => ({
  name: "",
  classLabel: "",
  section: "A",
  rollNo: "",
  fatherName: "",
  motherName: "",
  dob: "",
  gender: "",
  address: "",
  phone: "",
  previousSchool: "",
  admissionNo: "",
});

const HEADER_ALIASES: Record<string, StudentField> = {
  name: "name",
  student: "name",
  studentname: "name",
  fullname: "name",
  class: "classLabel",
  classlabel: "classLabel",
  section: "section",
  roll: "rollNo",
  rollno: "rollNo",
  father: "fatherName",
  fathername: "fatherName",
  guardian: "fatherName",
  guardianname: "fatherName",
  mother: "motherName",
  mothername: "motherName",
  dob: "dob",
  dateofbirth: "dob",
  gender: "gender",
  sex: "gender",
  address: "address",
  village: "address",
  phone: "phone",
  mobile: "phone",
  guardianphone: "phone",
  previousschool: "previousSchool",
  admissionno: "admissionNo",
  admno: "admissionNo",
  registerno: "admissionNo",
  registernumber: "admissionNo",
  srno: "admissionNo",
  scholarno: "admissionNo",
  lastschool: "previousSchool",
};

export function maskSensitive(value: string): string {
  return value.replace(/\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b/g, "XXXX-XXXX-$3");
}

export function isDocCategory(value: string): value is DocCategory {
  return (DOC_CATEGORIES as readonly string[]).includes(value);
}

export function allowedMime(mime: string): boolean {
  return mime === "image/jpeg" || mime === "image/png" || mime === "image/webp" || mime === "application/pdf";
}

export const MAX_DOC_BYTES = 1_200_000;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i += 1) {
    const char = src[i];
    if (quoted) {
      if (char === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n") {
      row.push(cell.trim());
      if (row.some((part) => part !== "")) rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  row.push(cell.trim());
  if (row.some((part) => part !== "")) rows.push(row);
  return rows;
}

export function guessStudentMap(headers: string[]): Record<number, StudentField | ""> {
  const used = new Set<StudentField>();
  const map: Record<number, StudentField | ""> = {};
  headers.forEach((header, index) => {
    const key = header.toLowerCase().replace(/[^a-z]/g, "");
    const field = HEADER_ALIASES[key];
    if (field && !used.has(field)) {
      map[index] = field;
      used.add(field);
    } else map[index] = "";
  });
  return map;
}

export type RowIssue = { row: number; message: string };

export function applyStudentMap(
  table: string[][],
  mapping: Record<number, StudentField | "">,
): { drafts: StudentDraft[]; issues: RowIssue[] } {
  const drafts: StudentDraft[] = [];
  const issues: RowIssue[] = [];
  const body = table.slice(1);
  body.forEach((cells, index) => {
    const draft = emptyDraft();
    for (const [col, field] of Object.entries(mapping)) {
      if (!field) continue;
      draft[field] = (cells[Number(col)] ?? "").trim().slice(0, 200);
    }
    const rowNo = index + 2;
    if (!draft.name) {
      issues.push({ row: rowNo, message: "Name is missing" });
      return;
    }
    if (!draft.classLabel) {
      issues.push({ row: rowNo, message: `${draft.name}: class is missing` });
      return;
    }
    if (!draft.fatherName) {
      issues.push({ row: rowNo, message: `${draft.name}: father or guardian name is missing` });
      return;
    }
    if (draft.phone && !/^[0-9+\-\s]{8,16}$/.test(draft.phone)) {
      issues.push({ row: rowNo, message: `${draft.name}: phone looks wrong` });
      return;
    }
    drafts.push(draft);
  });
  return { drafts, issues };
}

export type StaffField = "name" | "roleTitle" | "subjects";
export type FeeField = "student" | "title" | "rupees";
export type MarkField = "student" | "exam" | "subject" | "classLabel" | "marks" | "maxMarks";

export const STAFF_FIELDS: StaffField[] = ["name", "roleTitle", "subjects"];
export const FEE_FIELDS: FeeField[] = ["student", "title", "rupees"];
export const MARK_FIELDS: MarkField[] = ["student", "exam", "subject", "classLabel", "marks", "maxMarks"];

const STAFF_ALIASES: Record<string, StaffField> = {
  name: "name",
  teacher: "name",
  staff: "name",
  staffname: "name",
  role: "roleTitle",
  designation: "roleTitle",
  roletitle: "roleTitle",
  subject: "subjects",
  subjects: "subjects",
};

const FEE_ALIASES: Record<string, FeeField> = {
  student: "student",
  name: "student",
  roll: "student",
  rollno: "student",
  title: "title",
  fee: "title",
  head: "title",
  amount: "rupees",
  rupees: "rupees",
  feeamount: "rupees",
  amt: "rupees",
};

const MARK_ALIASES: Record<string, MarkField> = {
  student: "student",
  name: "student",
  roll: "student",
  rollno: "student",
  exam: "exam",
  test: "exam",
  assessment: "exam",
  subject: "subject",
  class: "classLabel",
  classlabel: "classLabel",
  marks: "marks",
  score: "marks",
  max: "maxMarks",
  maxmarks: "maxMarks",
  outof: "maxMarks",
};

export function guessFieldMap<F extends string>(headers: string[], aliases: Record<string, F>): Record<number, F | ""> {
  const used = new Set<F>();
  const map: Record<number, F | ""> = {};
  headers.forEach((header, index) => {
    const key = header.toLowerCase().replace(/[^a-z]/g, "");
    const field = aliases[key];
    if (field && !used.has(field)) {
      map[index] = field;
      used.add(field);
    } else map[index] = "";
  });
  return map;
}

function fillRow<F extends string>(cells: string[], mapping: Record<number, F | "">, blank: Record<F, string>): Record<F, string> {
  const row = { ...blank };
  for (const [col, field] of Object.entries(mapping)) {
    if (!field) continue;
    row[field] = (cells[Number(col)] ?? "").trim().slice(0, 200);
  }
  return row;
}

export function applyStaffMap(table: string[][], mapping: Record<number, StaffField | "">): { rows: Record<StaffField, string>[]; issues: RowIssue[] } {
  const rows: Record<StaffField, string>[] = [];
  const issues: RowIssue[] = [];
  table.slice(1).forEach((cells, index) => {
    const row = fillRow(cells, mapping, { name: "", roleTitle: "Teacher", subjects: "General" });
    if (!row.name) {
      issues.push({ row: index + 2, message: "Name is missing" });
      return;
    }
    rows.push(row);
  });
  return { rows, issues };
}

export function applyFeeMap(table: string[][], mapping: Record<number, FeeField | "">): { rows: Record<FeeField, string>[]; issues: RowIssue[] } {
  const rows: Record<FeeField, string>[] = [];
  const issues: RowIssue[] = [];
  table.slice(1).forEach((cells, index) => {
    const row = fillRow(cells, mapping, { student: "", title: "", rupees: "" });
    const rowNo = index + 2;
    const amount = Number(row.rupees);
    if (!row.student || !row.title || !Number.isFinite(amount) || amount <= 0) {
      issues.push({ row: rowNo, message: "Need a student, a fee title, and a rupee amount" });
      return;
    }
    rows.push(row);
  });
  return { rows, issues };
}

export function applyMarkMap(table: string[][], mapping: Record<number, MarkField | "">): { rows: Record<MarkField, string>[]; issues: RowIssue[] } {
  const rows: Record<MarkField, string>[] = [];
  const issues: RowIssue[] = [];
  table.slice(1).forEach((cells, index) => {
    const row = fillRow(cells, mapping, { student: "", exam: "", subject: "", classLabel: "", marks: "", maxMarks: "100" });
    const marks = Number(row.marks);
    const maxMarks = Number(row.maxMarks || "100");
    if (!row.student || !row.exam || !Number.isFinite(marks) || !Number.isFinite(maxMarks) || marks < 0 || marks > maxMarks) {
      issues.push({ row: index + 2, message: "Need a student, an exam, and marks that fit the maximum" });
      return;
    }
    rows.push(row);
  });
  return { rows, issues };
}

export const IMPORT_ALIASES = { staff: STAFF_ALIASES, fees: FEE_ALIASES, marks: MARK_ALIASES };

export function toCsv(headers: string[], rows: string[][]): string {
  const cell = (value: string) => {
    const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  return [headers.map(cell).join(","), ...rows.map((row) => row.map(cell).join(","))].join("\n");
}

export function whatsAppLink(phone: string, text: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const local = digits.length === 10 ? `91${digits}` : digits;
  if (local.length < 12 || local.length > 15) return null;
  return `https://wa.me/${local}?text=${encodeURIComponent(text)}`;
}

export function smsLink(phone: string, text: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const local = digits.length === 10 ? `+91${digits}` : digits.startsWith("91") ? `+${digits}` : null;
  if (!local) return null;
  return `sms:${local}?body=${encodeURIComponent(text)}`;
}

export function upiUri(vpa: string, name: string, rupees: number, note: string): string | null {
  const pa = vpa.trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,40}@[a-z]{2,30}$/.test(pa)) return null;
  const params = new URLSearchParams({
    pa,
    pn: name.slice(0, 40) || "School",
    am: rupees.toFixed(2),
    cu: "INR",
    tn: note.slice(0, 40),
  });
  return `upi://pay?${params.toString()}`;
}

export function shouldFallback(status: number): boolean {
  return status === 429 || status >= 500;
}

export type BackupFile = {
  version: 1;
  schoolName: string;
  learners: StudentDraft[];
  attendance: (Who & { day: string; status: string })[];
  invoices: (Who & { title: string; amountRupees: number; status: string })[];
};

/** Older backups name a child by roll number only. Newer ones add the class and section, because roll 1 exists in every class. */
type Who = { rollNo: string; classLabel?: string; section?: string; name?: string };
type Known = { id: string; name: string; classLabel: string; section: string; rollNo: string };

/** Finds a child of a backup in the register. A roll number that fits two children finds nobody, so nothing lands on the wrong child. */
export function learnerBook(rows: Known[]) {
  const low = (value: unknown) => String(value ?? "").trim().toLowerCase();
  const key = (row: Who) => [row.classLabel, row.section, row.rollNo].map(low).join("|");
  const full = new Map<string, Known[]>();
  const rolls = new Map<string, Set<string>>();
  const add = (row: Known) => {
    full.set(key(row), [...(full.get(key(row)) ?? []), row]);
    rolls.set(low(row.rollNo), (rolls.get(low(row.rollNo)) ?? new Set()).add(row.id));
  };
  rows.forEach(add);
  const named = (who: Who) => (full.get(key(who)) ?? []).filter((row) => !who.name || low(row.name) === low(who.name));
  return {
    add,
    has: (row: Who) => named(row).length > 0,
    find(who: Who): string | undefined {
      if (who.classLabel) { const found = named(who); return found.length === 1 ? found[0]!.id : undefined; }
      const ids = rolls.get(low(who.rollNo));
      return ids?.size === 1 ? [...ids][0] : undefined;
    },
  };
}

export function backupFromRows(file: BackupFile): string {
  return JSON.stringify(file);
}

export function readBackup(text: string): BackupFile {
  const parsed = JSON.parse(text) as BackupFile;
  if (parsed.version !== 1 || !Array.isArray(parsed.learners)) throw new Error("This is not an Edu Bharat backup");
  return {
    version: 1,
    schoolName: String(parsed.schoolName ?? ""),
    learners: parsed.learners,
    attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
    invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
  };
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of data) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A ZIP of stored files. Used so a school can download papers as one folder. */
export function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const encoder = new TextEncoder();
  for (const file of files) {
    const name = encoder.encode(file.name.replaceAll("\\", "/").slice(0, 120));
    const crc = crc32(file.data);
    const local = new Uint8Array(30 + name.length);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint32(14, crc, true);
    view.setUint32(18, file.data.length, true);
    view.setUint32(22, file.data.length, true);
    view.setUint16(26, name.length, true);
    local.set(name, 30);
    parts.push(local, file.data);
    const cent = new Uint8Array(46 + name.length);
    const cv = new DataView(cent.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, file.data.length, true);
    cv.setUint32(24, file.data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    cent.set(name, 46);
    central.push(cent);
    offset += local.length + file.data.length;
  }
  const centralStart = offset;
  let centralSize = 0;
  for (const part of central) centralSize += part.length;
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, centralStart, true);
  const blob = new Uint8Array(offset + centralSize + 22);
  let cursor = 0;
  for (const part of [...parts, ...central, end]) {
    blob.set(part, cursor);
    cursor += part.length;
  }
  return blob;
}

export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced?.[1] ?? text).trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("The scanner did not return a student list");
  return JSON.parse(raw.slice(start, end + 1));
}

export function draftsFromScan(payload: unknown): StudentDraft[] {
  const body = payload as { rows?: unknown };
  if (!body || !Array.isArray(body.rows)) return [];
  return body.rows.slice(0, 40).map((item) => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const draft = emptyDraft();
    const take = (key: StudentField, aliases: string[]) => {
      for (const alias of aliases) {
        const value = row[alias];
        if (typeof value === "string" && value.trim()) {
          draft[key] = value.trim().slice(0, 200);
          return;
        }
      }
    };
    take("name", ["name", "fullName", "student"]);
    take("fatherName", ["fatherName", "father", "guardian"]);
    take("motherName", ["motherName", "mother"]);
    take("dob", ["dob", "dateOfBirth"]);
    take("gender", ["gender"]);
    take("classLabel", ["classLabel", "class"]);
    take("address", ["address", "village"]);
    take("phone", ["phone", "mobile"]);
    take("previousSchool", ["previousSchool", "lastSchool"]);
    take("admissionNo", ["admissionNo", "registerNo", "srNo"]);
    take("rollNo", ["rollNo", "roll"]);
    take("section", ["section"]);
    return draft;
  }).filter((draft) => draft.name);
}
