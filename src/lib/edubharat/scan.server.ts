import "@tanstack/react-start/server-only";
import type { Sql } from "@/lib/db";
import { count, day, log, officeOf, staffOf, text, type Row } from "./access.server";
import { completeChat } from "./gateway";
import { addChild } from "./numbers.server";
import { extractJson } from "./office";
import { alike, childrenFrom, marksFrom, PROMPTS, sheetFrom, whoIs, type Mark, type ScanChild, type ScanKind } from "./scan";

const indiaToday = async (sql: Sql) => (await sql<{ d: string }>`select (now() at time zone 'Asia/Kolkata')::date::text as d`)[0]!.d;

/** Reads one photo. One page at a time, so a slow page never loses the pages before it. The photo is not kept. */
export async function readPage(userId: string, input: { schoolId: string; kind: ScanKind; classLabel: string; section: string; month: string; image: string }) {
  const { sql, sees, office } = await staffOf(userId, input.schoolId, { write: true });
  if (!sees(input.classLabel)) throw new Error("This class is not one of yours.");
  if (input.kind === "students" && !office) throw new Error("Only the school office can add students.");
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(input.image) || input.image.length > 2_600_000) throw new Error("Use a JPG or PNG photo.");
  const result = await completeChat(sql, {
    userId, schoolId: input.schoolId, alias: "vision_scan", purpose: `scan-${input.kind}`, maxTokens: 8000, timeoutMs: 55_000, system: PROMPTS[input.kind],
    messages: [{ role: "user", content: [{ type: "text", text: input.kind === "attendance" ? `Class ${input.classLabel}. If the page does not say the month, use ${input.month}.` : `Class ${input.classLabel}.` }, { type: "image_url", image_url: { url: input.image } }] }],
  });
  if (!result.ok) throw new Error(result.error);
  let body: unknown;
  try { body = extractJson(result.text); } catch { throw new Error("The photo was read, but no list was found on it. Take it closer, straight and in good light."); }
  const kids = (await sql<Row>`select id, name, roll_no, guardian_name from learners where school_id = ${input.schoolId} and class_label = ${input.classLabel} and (${input.section} = '' or section = ${input.section}) order by nullif(regexp_replace(roll_no, '\\D', '', 'g'), '')::numeric nulls last, name`)
    .map((row) => ({ id: String(row.id), name: String(row.name), rollNo: String(row.roll_no ?? ""), father: String(row.guardian_name ?? "") }));
  if (input.kind === "students") {
    const numbers = new Set((await sql<{ n: string }>`select replace(upper(admission_no), ' ', '') as n from learner_gov where school_id = ${input.schoolId} and admission_no <> ''`).map((row) => row.n));
    const rows = childrenFrom(body).map((row) => ({
      ...row,
      // Told before saving, so an old page scanned twice does not make every child twice.
      here: numbers.has(row.admissionNo.toUpperCase().replace(/\s/g, "")) && row.admissionNo ? "number" as const : kids.some((kid) => alike(kid.name, row.name) >= 0.8 && (!row.father || alike(kid.father, row.father) >= 0.5)) ? "name" as const : "" as const,
    }));
    if (!rows.length) throw new Error("No student name was read. Take the photo closer, straight and in good light.");
    return { kind: "students" as const, rows };
  }
  const taken = new Set<string>();
  const find = (row: { roll: string; name: string }) => { const hit = whoIs(row, kids, taken); if (hit) taken.add(hit.id); return { learnerId: hit?.id ?? "", sure: hit?.sure ?? false }; };
  if (input.kind === "attendance") {
    const sheet = sheetFrom(body, input.month);
    if (!sheet.days.length || !sheet.rows.length) throw new Error("No attendance was read. Take the photo closer, with the dates on top in view.");
    return { kind: "attendance" as const, month: sheet.month, days: sheet.days, rows: sheet.rows.map((row) => ({ ...row, ...find(row) })) };
  }
  const sheet = marksFrom(body);
  if (!sheet.subjects.length || !sheet.rows.length) throw new Error("No marks were read. Take the photo closer, with the subject names in view.");
  return { kind: "marks" as const, subjects: sheet.subjects, rows: sheet.rows.map((row) => ({ ...row, ...find(row) })) };
}

/** Puts checked rows in one class. A row that cannot go in is named with its reason; the rest are saved. */
export async function saveChildren(userId: string, input: { schoolId: string; classLabel: string; section: string; consent: boolean; rows: ScanChild[] }) {
  if (!input.consent) throw new Error("Confirm that the paper register has a guardian signature or the office has consent.");
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  let saved = 0;
  const skipped: string[] = [];
  for (const row of input.rows.slice(0, 80)) {
    if (row.name.trim().length < 2) continue;
    try { await addChild(sql, school, { ...row, classLabel: input.classLabel, section: input.section }); saved += 1; } catch (error) { skipped.push(`${row.name}: ${error instanceof Error ? error.message : ""}`); }
  }
  await log(sql, userId, input.schoolId, "scan.students", `${input.classLabel}: ${saved} saved, ${skipped.length} not`);
  return { saved, skipped };
}

/** Saves a page of the paper register. A day already marked in the app is kept unless the teacher asks to change it. */
export async function saveSheet(userId: string, input: { schoolId: string; classLabel: string; month: string; days: number[]; replace: boolean; rows: { learnerId: string; marks: Mark[] }[] }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId, { write: true });
  if (!sees(input.classLabel)) throw new Error("This class is not one of yours.");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month)) throw new Error("Choose the month.");
  const today = await indiaToday(sql);
  const last = new Date(Date.UTC(Number(input.month.slice(0, 4)), Number(input.month.slice(5)), 0)).getUTCDate();
  const cells = input.rows.flatMap((row) => row.marks.flatMap((status, at) => {
    const n = input.days[at];
    const on = `${input.month}-${String(n ?? 0).padStart(2, "0")}`;
    return row.learnerId && n && n <= last && on <= today && ["present", "absent", "late"].includes(status) ? [{ learner: row.learnerId, day: on, status }] : [];
  }));
  if (!cells.length) throw new Error("There is nothing to save yet.");
  const saved = await sql.query<{ learner_id: string; day: string; status: string }>(
    `insert into attendance_marks (id, school_id, owner_user_id, learner_id, day, status)
     select distinct on (x.learner, x.day) gen_random_uuid()::text, $1, $2, l.id, x.day::date, x.status from jsonb_to_recordset($3::jsonb) as x(learner text, day text, status text)
     join learners l on l.id = x.learner and l.school_id = $1 and l.class_label = $4
     on conflict (learner_id, day) ${input.replace ? "do update set status = excluded.status where attendance_marks.status <> excluded.status" : "do nothing"} returning learner_id, day::text as day, status`,
    [input.schoolId, String(school.owner_user_id), JSON.stringify(cells), input.classLabel],
  );
  await log(sql, userId, input.schoolId, "scan.attendance", `${input.classLabel} ${input.month}: ${saved.length}`);
  // Only today's marks can tell a parent anything. Old pages stay silent.
  const { waAttendance } = await import("./whatsapp.server");
  for (const status of ["absent", "present"]) {
    const ids = saved.filter((row) => day(row.day) === today && (row.status === "absent") === (status === "absent")).map((row) => row.learner_id);
    if (ids.length) await waAttendance(input.schoolId, ids, today, status);
  }
  return { saved: saved.length, kept: cells.length - saved.length };
}

/** Marks of many subjects from one result sheet. A subject that has no test with this name gets one. */
export async function saveMarkSheet(userId: string, input: { schoolId: string; classLabel: string; title: string; kind: string; subjects: { name: string; max: number }[]; rows: { learnerId: string; marks: (number | null)[] }[] }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId, { write: true });
  if (!sees(input.classLabel)) throw new Error("This class is not one of yours.");
  const { examFor, writeCells } = await import("./classwork.server");
  const title = text(input.title, 80);
  if (title.length < 2) throw new Error("Write the name of the exam.");
  const cells: { examId: string; learnerId: string; marks: number | null }[] = [];
  for (const [at, subject] of input.subjects.slice(0, 14).entries()) {
    const examId = await examFor(sql, school, { classLabel: input.classLabel, title, subject: subject.name, max: subject.max, kind: input.kind });
    for (const row of input.rows) if (row.learnerId && row.marks[at] != null) cells.push({ examId, learnerId: row.learnerId, marks: row.marks[at]! });
  }
  if (!cells.length) throw new Error("There is nothing to save yet.");
  const saved = await writeCells(sql, school, sees, cells);
  await log(sql, userId, input.schoolId, "scan.marks", `${input.classLabel} ${title}: ${count(saved)}`);
  return { saved };
}
