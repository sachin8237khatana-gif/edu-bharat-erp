import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";
import { assignedClassList, CLASSES } from "./books";

type Row = Record<string, unknown>;
type QuestionInput = { prompt: string; options: string[]; answerIndex: number };

const classes = CLASSES;
const NO_CLASS = "The office has not assigned your class. You can add a book only for that class.";

function clean(value: string, max: number) {
  return value.trim().slice(0, max);
}

function classLabel(value: string) {
  const label = clean(value, 2);
  if (!classes.includes(label)) throw new Error("Choose a class from 1 to 12.");
  return label;
}

export async function isAdmin(userId: string) {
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
  return { id: String(learner.id), classLabel: String(learner.class_label), schoolId: String(profile?.active_school_id || "") };
}

export async function adminBooks(userId: string, label: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can edit books.");
  const sql = await getSql();
  const rows = await sql<Row>`
    select id, class_label, subject, title, language, code, parts, link, body, board_id, school_id
    from catalog_books where class_label = ${classLabel(label)} order by subject, title
  `;
  return rows.map((row) => ({ ...mapBook(row), board: String(row.board_id), shared: !row.school_id }));
}

export async function saveBook(userId: string, input: { classLabel: string; subject: string; title: string; language: string; code: string; parts: number; link: string; body: string; board?: string }) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can add a book.");
  const title = clean(input.title, 140);
  const subject = clean(input.subject, 60);
  if (title.length < 2 || subject.length < 2) throw new Error("Write the book title and subject.");
  const link = clean(input.link, 300);
  if (link && !/^https:\/\//.test(link)) throw new Error("The book link must start with https://");
  const parts = Math.max(1, Math.min(40, Math.round(input.parts) || 1));
  const board = ["cbse", "rbse", "both"].includes(String(input.board || "both")) ? String(input.board || "both") : "both";
  const sql = await getSql();
  const id = crypto.randomUUID();
  await sql`
    insert into catalog_books (id, class_label, subject, title, language, code, parts, link, body, board_id, created_by)
    values (
      ${id}, ${classLabel(input.classLabel)}, ${subject}, ${title},
      ${clean(input.language, 20) || "Hindi"}, ${clean(input.code, 20)}, ${parts}, ${link}, ${clean(input.body, 8000)},
      ${board}, ${userId}
    )
  `;
  return { id };
}

export async function removeBook(userId: string, bookId: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can remove a book.");
  const sql = await getSql();
  const { dropBookFiles } = await import("./books.server");
  await dropBookFiles(clean(bookId, 80));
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

function mapChapter(row: Row) {
  const pdf = Boolean(row.file_id);
  const from = Number(row.page_from ?? 0);
  const to = Number(row.page_to ?? 0);
  return { id: String(row.id), title: String(row.title), pdf, from, to, pages: pdf ? to - from + 1 : Number(row.pages ?? 0) };
}

export async function myBooks(userId: string) {
  const learner = await readerClass(userId);
  const sql = await getSql();
  const school = (await sql<Row>`select board_id from schools where id = ${learner.schoolId}`)[0];
  const board = String(school?.board_id ?? "").toLowerCase();
  const rows = await sql<Row>`
    select b.id, b.class_label, b.subject, b.title, b.language, b.code, b.parts, b.link, b.body, b.board_id,
      (select count(*)::int from catalog_chapters c where c.book_id = b.id) as chapters
    from catalog_books b
    where b.class_label = ${learner.classLabel}
      and (b.school_id is null or b.school_id = ${learner.schoolId})
      and (b.board_id = ${"both"} or lower(b.board_id) = ${board})
    order by (select count(*) from catalog_chapters c where c.book_id = b.id) = 0, b.subject, b.title
  `;
  return { classLabel: learner.classLabel, board, books: rows.map((row) => ({ ...mapBook(row), board: String(row.board_id), chapters: Number(row.chapters ?? 0) })) };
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

export async function shelfActor(userId: string) {
  const sql = await getSql();
  const profile = (await sql<Row>`select active_role, active_school_id from profiles where user_id = ${userId}`)[0];
  const schoolId = String(profile?.active_school_id || "");
  const role = String(profile?.active_role || "");
  const school = (await sql<Row>`select id, board_id, owner_user_id from schools where id = ${schoolId}`)[0];
  if (!school) throw new Error("Open a school first.");
  const board = String(school.board_id || "both").toLowerCase();
  // active_school_id is chosen by the client, so the role must be proved again for this school.
  const roles = (await sql<{ role: string }>`select role from memberships where user_id = ${userId} and school_id = ${schoolId}`).map((row) => row.role);
  const office = String(school.owner_user_id) === userId || roles.includes("school");
  if (role === "school" && office) return { schoolId, board, office: true, classes: classes.slice() };
  if (role !== "teacher" || !(office || roles.includes("teacher"))) throw new Error("Only the school office or a class teacher can add a book.");
  const staff = (await sql<Row>`select assigned_classes from staff where user_id = ${userId} and school_id = ${schoolId}`)[0];
  return { schoolId, board, office: false, classes: assignedClassList(String(staff?.assigned_classes ?? "")) };
}

/** A shared book belongs to the platform owner. A school book belongs to that school, and to the teacher who added it. */
export async function canTouch(userId: string, bookId: string) {
  const sql = await getSql();
  const book = (await sql<Row>`select id, school_id, class_label, created_by from catalog_books where id = ${clean(bookId, 80)}`)[0];
  if (book && !book.school_id) {
    if (!(await isAdmin(userId))) throw new Error("Only the platform owner can change a shared book.");
    return { bookId: String(book.id), schoolId: null as string | null };
  }
  const actor = await shelfActor(userId);
  if (!actor.classes.length) throw new Error(NO_CLASS);
  if (!book || String(book.school_id) !== actor.schoolId) throw new Error("This book belongs to another shelf.");
  if (!actor.classes.includes(String(book.class_label))) throw new Error("This class is not yours.");
  if (!actor.office && String(book.created_by) !== userId) throw new Error("You can change only a book you added.");
  return { bookId: String(book.id), schoolId: actor.schoolId as string | null };
}

export async function schoolShelf(userId: string) {
  const actor = await shelfActor(userId);
  const sql = await getSql();
  const rows = await sql.query<Row>(
    `select b.id, b.class_label, b.subject, b.title, b.language, b.code, b.board_id, b.school_id, b.created_by,
      (select count(*)::int from catalog_chapters c where c.book_id = b.id) as chapters
     from catalog_books b
     where b.class_label = any($2::text[])
       and (b.school_id = $1 or (b.school_id is null and (b.board_id = 'both' or lower(b.board_id) = $3)))
     order by b.class_label, b.school_id nulls last, b.title`,
    [actor.schoolId, actor.classes, actor.board],
  );
  return {
    board: actor.board,
    office: actor.office,
    classes: actor.classes,
    blocked: actor.classes.length ? "" : NO_CLASS,
    books: rows.map((row) => ({
      id: String(row.id),
      classLabel: String(row.class_label),
      subject: String(row.subject),
      title: String(row.title),
      language: String(row.language),
      code: String(row.code),
      board: String(row.board_id),
      chapters: Number(row.chapters ?? 0),
      shared: !row.school_id,
      mine: Boolean(row.school_id) && (actor.office || String(row.created_by) === userId),
    })),
  };
}

export async function saveShelfBook(userId: string, input: { classLabel: string; subject: string; title: string; language: string; code: string; link?: string }) {
  const actor = await shelfActor(userId);
  if (!actor.classes.length) throw new Error(NO_CLASS);
  const label = classLabel(input.classLabel);
  if (!actor.classes.includes(label)) throw new Error("You can add a book only for your class.");
  const title = clean(input.title, 140);
  const subject = clean(input.subject, 60);
  const link = clean(input.link ?? "", 300);
  if (title.length < 2 || subject.length < 2) throw new Error("Write the book title and subject.");
  if (link && !/^https:\/\//.test(link)) throw new Error("The PDF link must start with https://");
  const sql = await getSql();
  const id = crypto.randomUUID();
  await sql`
    insert into catalog_books (id, class_label, subject, title, language, code, parts, link, board_id, school_id, created_by)
    values (${id}, ${label}, ${subject}, ${title}, ${clean(input.language, 20) || "Hindi"}, ${clean(input.code, 20)}, ${1}, ${link}, ${actor.board}, ${actor.schoolId}, ${userId})
  `;
  return { id };
}

export async function addChapter(userId: string, bookId: string, title: string, startPage = 1) {
  const touch = await canTouch(userId, bookId);
  const name = clean(title, 80);
  if (name.length < 2) throw new Error("Name the chapter.");
  const page = Math.max(1, Math.min(2000, Math.round(startPage) || 1));
  const sql = await getSql();
  const count = await sql<{ n: number }>`select coalesce(max(sort_order), 0)::int as n from catalog_chapters where book_id = ${touch.bookId}`;
  await sql`
    insert into catalog_chapters (id, book_id, title, sort_order, start_page)
    values (${crypto.randomUUID()}, ${touch.bookId}, ${name}, ${Number(count[0]?.n ?? 0) + 1}, ${page})
  `;
  await sql`update catalog_books set parts = (select count(*)::int from catalog_chapters where book_id = ${touch.bookId}) where id = ${touch.bookId}`;
  return { ok: true as const };
}

export async function addPage(userId: string, chapterId: string, image: string) {
  if (!image.startsWith("data:image/") || image.length > 380000) throw new Error("Use one page photo. It must be a small JPEG.");
  const sql = await getSql();
  const chapter = (await sql<Row>`select id, book_id, file_id from catalog_chapters where id = ${clean(chapterId, 80)}`)[0];
  if (!chapter) throw new Error("Chapter not found.");
  await canTouch(userId, String(chapter.book_id));
  if (chapter.file_id) throw new Error("This chapter opens from its PDF. Page photos are for a chapter without one.");
  const count = await sql<{ n: number }>`select count(*)::int as n from catalog_pages where chapter_id = ${String(chapter.id)}`;
  if (Number(count[0]?.n ?? 0) >= 40) throw new Error("This chapter already has 40 pages.");
  await sql`
    insert into catalog_pages (id, chapter_id, page_no, image_data)
    values (${crypto.randomUUID()}, ${String(chapter.id)}, ${Number(count[0]?.n ?? 0) + 1}, ${image})
  `;
  return { ok: true as const };
}

export async function removeShelfBook(userId: string, bookId: string) {
  const touch = await canTouch(userId, bookId);
  const sql = await getSql();
  const { dropBookFiles } = await import("./books.server");
  await dropBookFiles(touch.bookId);
  await sql`delete from catalog_books where id = ${touch.bookId}`;
  return { ok: true as const };
}

export async function visibleBook(userId: string, bookId: string) {
  const profile = (await (await getSql())<Row>`select active_role from profiles where user_id = ${userId}`)[0];
  const role = String(profile?.active_role || "");
  if (role !== "student" && role !== "parent") return staffBook(userId, bookId, role);
  const learner = await readerClass(userId);
  const sql = await getSql();
  const school = (await sql<Row>`select board_id from schools where id = ${learner.schoolId}`)[0];
  const board = String(school?.board_id ?? "").toLowerCase();
  const book = (await sql<Row>`
    select id, title, class_label from catalog_books
    where id = ${clean(bookId, 80)} and class_label = ${learner.classLabel}
      and (school_id is null or school_id = ${learner.schoolId})
      and (board_id = ${"both"} or lower(board_id) = ${board})
  `)[0];
  if (!book) throw new Error("That book is not on this class shelf.");
  return { bookId: String(book.id), title: String(book.title) };
}

/** The platform owner opens a shared book. Staff open their own school's books and the shared books of its board. */
async function staffBook(userId: string, bookId: string, role: string) {
  const sql = await getSql();
  const book = (await sql<Row>`select id, title, class_label, school_id, board_id from catalog_books where id = ${clean(bookId, 80)}`)[0];
  if (role === "platform" && book && !book.school_id && (await isAdmin(userId))) return { bookId: String(book.id), title: String(book.title) };
  const actor = await shelfActor(userId);
  const board = String(book?.board_id ?? "").toLowerCase();
  const onShelf = book && (book.school_id ? String(book.school_id) === actor.schoolId : board === "both" || board === actor.board);
  if (!book || !onShelf || !actor.classes.includes(String(book.class_label))) throw new Error("That book is not on this shelf.");
  return { bookId: String(book.id), title: String(book.title) };
}

export async function bookChapters(userId: string, bookId: string) {
  const book = await visibleBook(userId, bookId);
  const sql = await getSql();
  const [rows, [info]] = await Promise.all([
    sql<Row>`
      select c.id, c.title, c.file_id, c.page_from, c.page_to,
        (select count(*)::int from catalog_pages p where p.chapter_id = c.id) as pages
      from catalog_chapters c where c.book_id = ${book.bookId}
      order by c.sort_order
    `,
    sql<Row>`select subject, class_label, code, language from catalog_books where id = ${book.bookId}`,
  ]);
  return { title: book.title, subject: String(info?.subject ?? ""), classLabel: String(info?.class_label ?? ""), code: String(info?.code ?? ""), language: String(info?.language ?? ""), chapters: rows.map(mapChapter) };
}

export async function chapterPages(userId: string, chapterId: string) {
  const sql = await getSql();
  const chapter = (await sql<Row>`select id, book_id, title from catalog_chapters where id = ${clean(chapterId, 80)}`)[0];
  if (!chapter) throw new Error("Chapter not found.");
  await visibleBook(userId, String(chapter.book_id));
  const rows = await sql<Row>`select page_no, image_data from catalog_pages where chapter_id = ${String(chapter.id)} order by page_no`;
  return { title: String(chapter.title), pages: rows.map((row) => ({ page: Number(row.page_no), image: String(row.image_data) })) };
}

export async function shelfChapters(userId: string, bookId: string) {
  await canTouch(userId, bookId);
  const sql = await getSql();
  const rows = await sql<Row>`
    select c.id, c.title, c.file_id, c.page_from, c.page_to,
      (select count(*)::int from catalog_pages p where p.chapter_id = c.id) as pages
    from catalog_chapters c where c.book_id = ${clean(bookId, 80)}
    order by c.sort_order
  `;
  return rows.map(mapChapter);
}
