import "@tanstack/react-start/server-only";
import type { Sql } from "@/lib/db";
import { childOf, count, day, log, staffOf, tellFamilies, text, type Row } from "./access.server";
import { completeChat } from "./gateway";
import { smallImage } from "./principal.server";
import { usualSubjects } from "./subjects";

const uid = () => crypto.randomUUID();
type Sees = (label: string) => boolean;

/* ---------- Subjects of a class ---------- */

export async function subjectList(userId: string, schoolId: string) {
  const { sql, sees } = await staffOf(userId, schoolId);
  const [rows, classesFound] = await Promise.all([
    sql<Row>`select class_label, name from class_subjects where school_id = ${schoolId} order by class_label, sort_order, created_at`,
    sql<{ c: string }>`select distinct class_label as c from learners where school_id = ${schoolId}`,
  ]);
  const classes = classesFound.map((row) => row.c).filter(sees);
  // Two staff logins may teach the same class, so one list belongs to the class and not to a person.
  return Object.fromEntries(classes.map((label) => { const own = rows.filter((row) => row.class_label === label).map((row) => String(row.name)); return [label, own.length ? own : usualSubjects(label)]; }));
}

/** The first change writes the usual list down, so taking one subject away does not take them all. */
async function keepList(sql: Sql, schoolId: string, label: string, userId: string) {
  const has = await sql`select 1 as ok from class_subjects where school_id = ${schoolId} and class_label = ${label} limit 1`;
  if (has[0]) return;
  for (const [at, name] of usualSubjects(label).entries()) await sql`insert into class_subjects (id, school_id, class_label, name, sort_order, created_by) values (${uid()}, ${schoolId}, ${label}, ${name}, ${at}, ${userId}) on conflict do nothing`;
}

export async function changeSubject(userId: string, input: { schoolId: string; classLabel: string; name: string; on: boolean }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  if (!input.classLabel || !sees(input.classLabel)) throw new Error("This class is not one of yours.");
  const name = text(input.name, 40).replace(/\s+/g, " ");
  if (name.length < 2) throw new Error("Write the subject.");
  await keepList(sql, input.schoolId, input.classLabel, userId);
  if (input.on) {
    const n = count((await sql<{ n: number }>`select count(*)::int as n from class_subjects where school_id = ${input.schoolId} and class_label = ${input.classLabel}`)[0]?.n);
    if (n >= 20) throw new Error("A class can have 20 subjects at most.");
    await sql`insert into class_subjects (id, school_id, class_label, name, sort_order, created_by) values (${uid()}, ${input.schoolId}, ${input.classLabel}, ${name}, ${n + 20}, ${userId}) on conflict do nothing`;
  } else {
    // Old marks, homework and timetable of the subject are not touched.
    const left = await sql<{ n: number }>`select count(*)::int as n from class_subjects where school_id = ${input.schoolId} and class_label = ${input.classLabel}`;
    if (count(left[0]?.n) <= 1) throw new Error("A class needs at least one subject.");
    await sql`delete from class_subjects where school_id = ${input.schoolId} and class_label = ${input.classLabel} and lower(name) = lower(${name})`;
  }
  await log(sql, userId, input.schoolId, input.on ? "subject.add" : "subject.remove", `${input.classLabel}: ${name}`);
  return { ok: true as const };
}

/* ---------- Results, subject by subject ---------- */

export async function examFor(sql: Sql, school: Row, input: { classLabel: string; title: string; subject: string; max: number; kind: string }) {
  const schoolId = String(school.id);
  const subject = text(input.subject, 60) || "General";
  const old = (await sql<{ id: string }>`select id from assessments where school_id = ${schoolId} and class_label = ${input.classLabel} and lower(title) = lower(${input.title}) and lower(subject) = lower(${subject}) limit 1`)[0];
  if (old) return old.id;
  const max = Math.round(input.max);
  if (!(max >= 1 && max <= 1000)) throw new Error("Full marks must be from 1 to 1000.");
  const id = uid();
  await sql`insert into assessments (id, school_id, owner_user_id, title, subject, class_label, kind, max_marks) values (${id}, ${schoolId}, ${String(school.owner_user_id)}, ${input.title}, ${subject}, ${input.classLabel}, ${text(input.kind, 20) || "unit"}, ${max})`;
  return id;
}

/** One exam for many subjects in one tap. A subject that is there already is left as it is. */
export async function makeExam(userId: string, input: { schoolId: string; classLabel: string; title: string; kind: string; max: number; subjects: string[] }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId, { write: true });
  if (!input.classLabel || !sees(input.classLabel)) throw new Error("This class is not one of yours.");
  const title = text(input.title, 80);
  if (title.length < 2) throw new Error("Write the name of the exam.");
  const subjects = [...new Set(input.subjects.map((name) => text(name, 60)).filter(Boolean))].slice(0, 20);
  if (!subjects.length) throw new Error("Choose at least one subject.");
  for (const subject of subjects) await examFor(sql, school, { classLabel: input.classLabel, title, subject, max: input.max, kind: input.kind });
  await log(sql, userId, input.schoolId, "exam.make", `${input.classLabel} ${title}: ${subjects.length}`);
  return { title };
}

export async function writeCells(sql: Sql, school: Row, sees: Sees, cells: { examId: string; learnerId: string; marks: number | null }[]) {
  const schoolId = String(school.id);
  const exams = new Map((await sql.query<Row>("select id, class_label, max_marks from assessments where school_id = $1 and id in (select jsonb_array_elements_text($2::jsonb))", [schoolId, JSON.stringify([...new Set(cells.map((cell) => cell.examId))])])).map((row) => [String(row.id), row]));
  for (const cell of cells) {
    const exam = exams.get(cell.examId);
    if (!exam || !sees(String(exam.class_label))) throw new Error("This test is not in your classes.");
    if (cell.marks != null && (!Number.isInteger(cell.marks) || cell.marks < 0 || cell.marks > count(exam.max_marks))) throw new Error("Marks cannot exceed the maximum");
  }
  const gone = cells.filter((cell) => cell.marks == null);
  if (gone.length) await sql.query("delete from assessment_scores s using jsonb_to_recordset($2::jsonb) as x(\"examId\" text, \"learnerId\" text) where s.school_id = $1 and s.assessment_id = x.\"examId\" and s.learner_id = x.\"learnerId\"", [schoolId, JSON.stringify(gone)]);
  const saved = await sql.query(
    `insert into assessment_scores (id, assessment_id, learner_id, school_id, owner_user_id, marks)
     select distinct on (a.id, l.id) gen_random_uuid()::text, a.id, l.id, $1, $2, x.marks from jsonb_to_recordset($3::jsonb) as x("examId" text, "learnerId" text, marks int)
     join assessments a on a.id = x."examId" and a.school_id = $1 join learners l on l.id = x."learnerId" and l.school_id = $1 and l.class_label = a.class_label where x.marks is not null
     on conflict (assessment_id, learner_id) do update set marks = excluded.marks returning id`,
    [schoolId, String(school.owner_user_id), JSON.stringify(cells)],
  );
  return saved.length + gone.length;
}

export async function saveResults(userId: string, input: { schoolId: string; tell: boolean; cells: { examId: string; learnerId: string; marks: number | null }[] }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId, { write: true });
  if (!input.cells.length) throw new Error("There is nothing to save yet.");
  const saved = await writeCells(sql, school, sees, input.cells);
  await log(sql, userId, input.schoolId, "marks.save", `${saved} marks`);
  if (input.tell) {
    const exam = (await sql<Row>`select title, class_label from assessments where id = ${input.cells[0]!.examId}`)[0];
    if (exam) await tellFamilies(sql, input.schoolId, { classLabel: String(exam.class_label) }, "Marks", `${exam.title}: marks are ready.`);
  }
  return { saved };
}

/* ---------- Slides inside a live class ---------- */

async function liveOf(sql: Sql, schoolId: string, id: string, sees: Sees) {
  const row = (await sql<Row>`select id, class_label, status, deck_id, slide_no, slides_on from live_classes where id = ${id} and school_id = ${schoolId}`)[0];
  if (!row || !sees(String(row.class_label))) throw new Error("That class was not found on your desk.");
  return row;
}

/** The teacher picks slides for a class, shows them, and turns the page for everybody. */
export async function liveSlides(userId: string, input: { schoolId: string; id: string; deckId: string; on: boolean; no: number }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true, feature: "live" });
  const live = await liveOf(sql, input.schoolId, input.id, sees);
  if (input.deckId) {
    const deck = (await sql<{ class_label: string }>`select class_label from class_decks where id = ${input.deckId} and school_id = ${input.schoolId}`)[0];
    if (!deck || deck.class_label !== live.class_label) throw new Error("These slides are for another class.");
  }
  await sql`update live_classes set deck_id = ${input.deckId || null}, slides_on = ${Boolean(input.deckId) && input.on}, slide_no = ${Math.max(0, Math.min(99, Math.round(input.no)))} where id = ${input.id} and school_id = ${input.schoolId}`;
  return { ok: true as const };
}

/** What the class sees now. The slides come once; after that only the page number travels, so a slow phone keeps up. */
export async function followSlides(userId: string, input: { id: string; have: string }) {
  const child = await childOf(userId, { feature: "live" });
  const row = (await child.sql<Row>`
    select c.slide_no, c.slides_on, d.id as deck, d.theme, d.updated_at::text as stamp, case when d.id || d.updated_at::text = ${input.have} then '' else d.body end as body
    from live_classes c left join class_decks d on d.id = c.deck_id and d.school_id = c.school_id where c.id = ${input.id} and c.school_id = ${child.schoolId} and c.class_label = ${child.classLabel} and c.status = ${"live"}
  `)[0];
  if (!row || row.slides_on !== true || !row.deck) return { on: false as const };
  return { on: true as const, no: count(row.slide_no), theme: String(row.theme), key: `${row.deck}${row.stamp}`, body: String(row.body) };
}

/* ---------- How much of the book is done ---------- */

export async function syllabus(userId: string, schoolId: string) {
  const { sql, sees } = await staffOf(userId, schoolId);
  const rows = await sql<Row>`select id, class_label, subject, title, done_on::text as done_on, done_by from syllabus_items where school_id = ${schoolId} order by class_label, subject, sort_order, created_at limit 6000`;
  return rows.filter((row) => sees(String(row.class_label))).map((row) => ({ id: String(row.id), classLabel: String(row.class_label), subject: String(row.subject), title: String(row.title), doneOn: row.done_on ? day(row.done_on) : "", by: String(row.done_by ?? "") }));
}

export async function addSyllabus(userId: string, input: { schoolId: string; classLabel: string; subject: string; lines: string[] }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  if (!input.classLabel || !sees(input.classLabel)) throw new Error("This class is not one of yours.");
  const subject = text(input.subject, 60);
  const lines = input.lines.map((item) => text(item.replace(/^\s*(\d+[.)]|[-•])\s*/, ""), 140)).filter(Boolean).slice(0, 80);
  if (!subject || !lines.length) throw new Error("Write one chapter on each line.");
  const from = count((await sql<{ n: number }>`select coalesce(max(sort_order), 0)::int as n from syllabus_items where school_id = ${input.schoolId} and class_label = ${input.classLabel} and subject = ${subject}`)[0]?.n);
  if (from + lines.length > 200) throw new Error("One subject can have 200 chapters at most.");
  for (const [at, title] of lines.entries()) await sql`insert into syllabus_items (id, school_id, class_label, subject, title, sort_order) values (${uid()}, ${input.schoolId}, ${input.classLabel}, ${subject}, ${title}, ${from + at + 1})`;
  return { added: lines.length };
}

export async function markSyllabus(userId: string, input: { schoolId: string; id: string; done: boolean; remove: boolean }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const row = (await sql<{ class_label: string }>`select class_label from syllabus_items where id = ${input.id} and school_id = ${input.schoolId}`)[0];
  if (!row || !sees(row.class_label)) throw new Error("This class is not one of yours.");
  if (input.remove) await sql`delete from syllabus_items where id = ${input.id} and school_id = ${input.schoolId}`;
  else {
    const name = (await sql<{ display_name: string }>`select display_name from profiles where user_id = ${userId}`)[0]?.display_name ?? "";
    await sql`update syllabus_items set done_on = ${input.done ? new Date(Date.now() + 19_800_000).toISOString().slice(0, 10) : null}, done_by = ${input.done ? text(name, 60) : ""} where id = ${input.id} and school_id = ${input.schoolId}`;
  }
  return { ok: true as const };
}

/* ---------- Doubts ---------- */

const doubtRow = (row: Row) => ({
  id: String(row.id), subject: String(row.subject), body: String(row.body), image: String(row.image ?? ""), answer: String(row.answer ?? ""), by: String(row.answered_by ?? ""), at: day(row.at), name: String(row.name ?? ""), classLabel: String(row.class_label ?? ""),
});

export async function askDoubt(userId: string, input: { subject: string; body: string; image: string }) {
  const child = await childOf(userId, { write: true });
  const body = text(input.body, 1000);
  if (body.length < 5) throw new Error("Write your question.");
  const today = count((await child.sql<{ n: number }>`select count(*)::int as n from doubts where learner_id = ${child.learnerId} and created_at > now() - interval '1 day'`)[0]?.n);
  if (today >= 10) throw new Error("10 questions a day is the limit. Ask the rest tomorrow.");
  await child.sql`insert into doubts (id, school_id, learner_id, class_label, subject, body, image) values (${uid()}, ${child.schoolId}, ${child.learnerId}, ${child.classLabel}, ${text(input.subject, 60) || "General"}, ${body}, ${input.image ? smallImage(input.image, 400_000) : ""})`;
  return { ok: true as const };
}
export async function myDoubts(userId: string) {
  const child = await childOf(userId);
  return (await child.sql<Row>`select *, created_at::date::text as at from doubts where learner_id = ${child.learnerId} and school_id = ${child.schoolId} order by created_at desc limit 50`).map(doubtRow);
}
export async function doubtDesk(userId: string, schoolId: string) {
  const { sql, sees } = await staffOf(userId, schoolId);
  const rows = await sql<Row>`select d.*, d.created_at::date::text as at, l.name from doubts d join learners l on l.id = d.learner_id where d.school_id = ${schoolId} order by (d.answer <> ''), d.created_at desc limit 200`;
  return rows.filter((row) => sees(String(row.class_label))).slice(0, 80).map(doubtRow);
}
async function doubtOf(userId: string, schoolId: string, id: string) {
  const staff = await staffOf(userId, schoolId, { write: true });
  const row = (await staff.sql<Row>`select * from doubts where id = ${id} and school_id = ${schoolId}`)[0];
  if (!row || !staff.sees(String(row.class_label))) throw new Error("This question is not from your classes.");
  return { ...staff, row };
}
export async function answerDoubt(userId: string, input: { schoolId: string; id: string; answer: string }) {
  const { sql, row } = await doubtOf(userId, input.schoolId, input.id);
  const answer = text(input.answer, 3000);
  if (answer.length < 2) throw new Error("Write the answer.");
  const name = (await sql<{ display_name: string }>`select display_name from profiles where user_id = ${userId}`)[0]?.display_name ?? "";
  await sql`update doubts set answer = ${answer}, answered_by = ${text(name, 60)}, answered_at = now() where id = ${input.id}`;
  await tellFamilies(sql, input.schoolId, { learnerId: String(row.learner_id) }, "Answer to your question", `${row.subject}: ${String(row.body).slice(0, 80)}`);
  return { ok: true as const };
}
/** A draft for the teacher to correct. It goes to the child only after the teacher sends it. */
export async function draftAnswer(userId: string, input: { schoolId: string; id: string; lang: "en" | "hi" }) {
  const { sql, row, school } = await doubtOf(userId, input.schoolId, input.id);
  const content = [{ type: "text" as const, text: `Class ${row.class_label}, ${row.subject}. Question: ${row.body}` }, ...(row.image ? [{ type: "image_url" as const, image_url: { url: String(row.image) } }] : [])];
  const result = await completeChat(sql, {
    userId, schoolId: input.schoolId, alias: row.image ? "vision_scan" : "smart_teacher", purpose: "doubt", maxTokens: 900, timeoutMs: 40_000,
    system: `You help a teacher in an Indian school (${String(school.board_id ?? "").toUpperCase()}) answer a student's question. Write in ${input.lang === "hi" ? "simple Hindi" : "simple English"}, for that class level. Show the steps, then the answer. Under 180 words. Plain text, no markdown. If the question is unclear, say what to ask the student.`,
    messages: [{ role: "user", content }],
  });
  if (!result.ok) throw new Error(result.error);
  return { text: result.text };
}

/* ---------- Rows a desk asks for itself ---------- */

export async function classScores(userId: string, input: { schoolId: string; classLabel: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId);
  if (!sees(input.classLabel)) return [];
  const rows = await sql<Row>`select s.assessment_id, s.learner_id, s.marks from assessment_scores s join assessments a on a.id = s.assessment_id where a.school_id = ${input.schoolId} and a.class_label = ${input.classLabel}`;
  return rows.map((row) => ({ assessmentId: String(row.assessment_id), learnerId: String(row.learner_id), marks: count(row.marks) }));
}

/** The office's Excel files: a month of attendance, or every mark. */
export async function exportRows(userId: string, input: { schoolId: string; kind: "attendance" | "marks" }) {
  const { sql, office } = await staffOf(userId, input.schoolId);
  if (!office) throw new Error("Only this school's office can open this.");
  const rows = input.kind === "attendance"
    ? await sql<Row>`select l.name, l.class_label, l.section, m.day::text as a, m.status as b, '' as c, '' as d from attendance_marks m join learners l on l.id = m.learner_id where m.school_id = ${input.schoolId} and m.day > current_date - 31 order by m.day, l.class_label, l.section, l.name limit 60000`
    : await sql<Row>`select l.name, l.class_label, l.section, a.title as a, a.subject as b, s.marks::text as c, a.max_marks::text as d from assessment_scores s join assessments a on a.id = s.assessment_id join learners l on l.id = s.learner_id where s.school_id = ${input.schoolId} order by a.title, l.class_label, l.section, l.name, a.subject limit 60000`;
  return rows.map((row) => [row.name, `${row.class_label} ${row.section ?? ""}`.trim(), row.a, row.b, row.c, row.d].map(String).slice(0, input.kind === "attendance" ? 4 : 6));
}
