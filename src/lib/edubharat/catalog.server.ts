import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";

type Row = Record<string, unknown>;
type QuestionInput = { prompt: string; options: string[]; answerIndex: number };

const classes = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

function clean(value: string, max: number) {
  return value.trim().slice(0, max);
}

function classLabel(value: string) {
  const label = clean(value, 2);
  if (!classes.includes(label)) throw new Error("Choose a class from 1 to 12.");
  return label;
}

async function isAdmin(userId: string) {
  const sql = await getSql();
  const rows = await sql<{ is_platform_admin: boolean }>`select is_platform_admin from profiles where user_id = ${userId}`;
  return rows[0]?.is_platform_admin === true;
}

async function readerClass(userId: string) {
  const sql = await getSql();
  const profile = (await sql<Row>`select active_role, active_learner_id, active_school_id from profiles where user_id = ${userId}`)[0];
  const role = String(profile?.active_role || "");
  if (role !== "student" && role !== "parent") throw new Error("Open the student desk.");
  const column = role === "parent" ? "guardian_user_id" : "linked_user_id";
  const learner = (await sql.query<Row>(
    `select id, class_label from learners where id = $1 and school_id = $2 and ${column} = $3`,
    [String(profile?.active_learner_id || ""), String(profile?.active_school_id || ""), userId],
  ))[0];
  if (!learner) throw new Error("No linked child.");
  return { id: String(learner.id), classLabel: String(learner.class_label) };
}

export async function adminBooks(userId: string, label: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can edit books.");
  const sql = await getSql();
  const rows = await sql<Row>`
    select id, class_label, subject, title, language, code, parts, link, body
    from catalog_books where class_label = ${classLabel(label)} order by subject, title
  `;
  return rows.map(mapBook);
}

export async function saveBook(userId: string, input: { classLabel: string; subject: string; title: string; language: string; code: string; parts: number; link: string; body: string }) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can add a book.");
  const title = clean(input.title, 140);
  const subject = clean(input.subject, 60);
  if (title.length < 2 || subject.length < 2) throw new Error("Write the book title and subject.");
  const link = clean(input.link, 300);
  if (link && !/^https:\/\//.test(link)) throw new Error("The book link must start with https://");
  const parts = Math.max(1, Math.min(40, Math.round(input.parts) || 1));
  const sql = await getSql();
  await sql`
    insert into catalog_books (id, class_label, subject, title, language, code, parts, link, body)
    values (
      ${crypto.randomUUID()}, ${classLabel(input.classLabel)}, ${subject}, ${title},
      ${clean(input.language, 20) || "Hindi"}, ${clean(input.code, 20)}, ${parts}, ${link}, ${clean(input.body, 8000)}
    )
  `;
  return { ok: true as const };
}

export async function removeBook(userId: string, bookId: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can remove a book.");
  const sql = await getSql();
  await sql`delete from catalog_books where id = ${clean(bookId, 80)}`;
  return { ok: true as const };
}

export async function adminTests(userId: string, label: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can edit tests.");
  const sql = await getSql();
  const rows = await sql<Row>`
    select t.id, t.title, t.subject, count(q.id)::int as questions
    from catalog_tests t
    left join catalog_questions q on q.test_id = t.id
    where t.class_label = ${classLabel(label)}
    group by t.id, t.title, t.subject
    order by t.subject, t.title
  `;
  return rows.map((row) => ({ id: String(row.id), title: String(row.title), subject: String(row.subject), questions: Number(row.questions ?? 0) }));
}

export async function saveTest(userId: string, input: { classLabel: string; subject: string; title: string; questions: QuestionInput[] }) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can add a test.");
  const title = clean(input.title, 140);
  const subject = clean(input.subject, 60);
  const questions = input.questions.slice(0, 20).map((question) => ({
    prompt: clean(question.prompt, 300),
    options: question.options.slice(0, 4).map((option) => clean(option, 80)),
    answerIndex: question.answerIndex,
  })).filter((question) => question.prompt && question.options.filter(Boolean).length === 4 && question.answerIndex >= 0 && question.answerIndex <= 3);
  if (title.length < 2 || !questions.length) throw new Error("Add a title and at least one question with four options.");
  const sql = await getSql();
  const id = crypto.randomUUID();
  await sql`
    insert into catalog_tests (id, class_label, subject, title)
    values (${id}, ${classLabel(input.classLabel)}, ${subject || "General"}, ${title})
  `;
  for (const [index, question] of questions.entries()) {
    await sql`
      insert into catalog_questions (id, test_id, prompt, options_json, answer_index, sort_order)
      values (${crypto.randomUUID()}, ${id}, ${question.prompt}, ${JSON.stringify(question.options)}, ${question.answerIndex}, ${index})
    `;
  }
  return { ok: true as const };
}

export async function removeTest(userId: string, testId: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can remove a test.");
  const sql = await getSql();
  await sql`delete from catalog_tests where id = ${clean(testId, 80)}`;
  return { ok: true as const };
}

function mapBook(row: Row) {
  return {
    id: String(row.id),
    classLabel: String(row.class_label),
    subject: String(row.subject),
    title: String(row.title),
    language: String(row.language),
    code: String(row.code),
    parts: Number(row.parts ?? 1),
    link: String(row.link ?? ""),
    body: String(row.body ?? ""),
  };
}

export async function myBooks(userId: string) {
  const learner = await readerClass(userId);
  const sql = await getSql();
  const rows = await sql<Row>`
    select id, class_label, subject, title, language, code, parts, link, body
    from catalog_books where class_label = ${learner.classLabel} order by subject, title
  `;
  return { classLabel: learner.classLabel, books: rows.map(mapBook) };
}

export async function myTests(userId: string) {
  const learner = await readerClass(userId);
  const sql = await getSql();
  const rows = await sql<Row>`
    select t.id, t.title, t.subject, count(q.id)::int as questions,
      (select score from catalog_attempts a where a.test_id = t.id and a.learner_id = ${learner.id} order by score desc, created_at desc limit 1) as best
    from catalog_tests t
    left join catalog_questions q on q.test_id = t.id
    where t.class_label = ${learner.classLabel}
    group by t.id, t.title, t.subject
    order by t.subject, t.title
  `;
  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    subject: String(row.subject),
    questions: Number(row.questions ?? 0),
    best: row.best == null ? null : Number(row.best),
  }));
}

export async function testPaper(userId: string, testId: string) {
  const learner = await readerClass(userId);
  const sql = await getSql();
  const test = (await sql<Row>`select id, title, class_label from catalog_tests where id = ${clean(testId, 80)}`)[0];
  if (!test || String(test.class_label) !== learner.classLabel) throw new Error("That test is not for this class.");
  const rows = await sql<Row>`select id, prompt, options_json from catalog_questions where test_id = ${String(test.id)} order by sort_order`;
  return {
    id: String(test.id),
    title: String(test.title),
    questions: rows.map((row) => ({
      id: String(row.id),
      prompt: String(row.prompt),
      options: (() => { try { return JSON.parse(String(row.options_json)) as string[]; } catch { return []; } })(),
    })),
  };
}

export async function submitTest(userId: string, testId: string, answers: { questionId: string; choice: number }[]) {
  const learner = await readerClass(userId);
  const sql = await getSql();
  const test = (await sql<Row>`select id, class_label from catalog_tests where id = ${clean(testId, 80)}`)[0];
  if (!test || String(test.class_label) !== learner.classLabel) throw new Error("That test is not for this class.");
  const rows = await sql<Row>`select id, answer_index from catalog_questions where test_id = ${String(test.id)}`;
  const picked = new Map(answers.map((answer) => [answer.questionId, answer.choice]));
  let score = 0;
  for (const row of rows) {
    if (picked.get(String(row.id)) === Number(row.answer_index)) score += 1;
  }
  await sql`
    insert into catalog_attempts (id, user_id, learner_id, test_id, score, total)
    values (${crypto.randomUUID()}, ${userId}, ${learner.id}, ${String(test.id)}, ${score}, ${rows.length})
  `;
  return { score, total: rows.length };
}
