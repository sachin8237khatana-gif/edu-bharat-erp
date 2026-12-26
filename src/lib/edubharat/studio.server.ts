import "@tanstack/react-start/server-only";
import { getSql, type Sql } from "@/lib/db";
import { childOf, count, log, officeOf, staffOf, tellFamilies, text, type Row } from "./access.server";
import { completeChat } from "./gateway";
import { MAX_QUESTIONS, MAX_SHEETS, scoreOf } from "./omr";
import { formatOrgCode, parseOrgCode } from "./org-code";
import { readBoard, readSite, readSlides, THEMES, type Theme } from "./studio";

const uid = () => crypto.randomUUID();

/** A family login sees what was shown to its child's class. Staff see the classes the office gave them. */
async function reader(userId: string, schoolId: string) {
  const sql = await getSql();
  const role = (await sql<{ active_role: string }>`select active_role from profiles where user_id = ${userId}`)[0]?.active_role;
  if (role === "parent" || role === "student") {
    const child = await childOf(userId);
    if (child.schoolId !== schoolId) throw new Error("This is not your school.");
    return { sql, family: true, sees: (label: string) => label === child.classLabel };
  }
  const staff = await staffOf(userId, schoolId);
  return { sql, family: false, sees: staff.sees };
}

/* ---------- Whiteboard and slides ---------- */

const kindOf = { board: { table: "class_boards", max: 1_500_000 }, deck: { table: "class_decks", max: 3_200_000 } } as const;
type Kind = keyof typeof kindOf;

export async function lessonShelf(userId: string, schoolId: string) {
  const who = await reader(userId, schoolId);
  const only = who.family ? "and shared = true" : "";
  const [boards, decks] = await Promise.all([
    who.sql.query<Row>(`select id, class_label, title, shared, live and updated_at > now() - interval '10 minutes' as live, updated_at::text as at from class_boards where school_id = $1 ${only} order by updated_at desc limit 300`, [schoolId]),
    who.sql.query<Row>(`select id, class_label, subject, title, theme, slides, shared, updated_at::text as at from class_decks where school_id = $1 ${only} order by updated_at desc limit 300`, [schoolId]),
  ]);
  const mine = (rows: Row[]) => rows.filter((row) => who.sees(String(row.class_label))).slice(0, 60);
  return {
    boards: mine(boards).map((row) => ({ id: String(row.id), classLabel: String(row.class_label), title: String(row.title), shared: row.shared === true, live: row.live === true && row.shared === true, at: String(row.at).slice(0, 16) })),
    decks: mine(decks).map((row) => ({ id: String(row.id), classLabel: String(row.class_label), subject: String(row.subject), title: String(row.title), theme: String(row.theme), slides: count(row.slides), shared: row.shared === true, at: String(row.at).slice(0, 16) })),
  };
}

export async function openLesson(userId: string, input: { schoolId: string; kind: Kind; id: string; since: string }) {
  const who = await reader(userId, input.schoolId);
  const { table } = kindOf[input.kind];
  const row = (await who.sql.query<Row>(
    `select id, title, class_label, shared, updated_at::text as stamp, case when updated_at::text = $3 then '' else body end as body, ${table === "class_boards" ? "live and updated_at > now() - interval '10 minutes' as on_air" : "subject, theme"}
     from ${table} where id = $1 and school_id = $2 ${who.family ? "and shared = true" : ""}`, [input.id, input.schoolId, input.since],
  ))[0];
  if (!row || !who.sees(String(row.class_label))) throw new Error("This was removed, or it is not for your class.");
  return {
    id: String(row.id), title: String(row.title), classLabel: String(row.class_label), subject: String(row.subject ?? ""), theme: String(row.theme ?? ""), shared: row.shared === true, live: row.on_air === true,
    stamp: String(row.stamp), body: String(row.body),
  };
}

export async function saveLesson(userId: string, input: { schoolId: string; kind: Kind; id: string; classLabel: string; subject: string; title: string; theme: string; shared: boolean; live: boolean; body: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const label = text(input.classLabel, 20);
  if (!label || !sees(label)) throw new Error("This class is not one of yours.");
  const { table, max } = kindOf[input.kind];
  if (input.body.length > max) throw new Error(input.kind === "board" ? "This board is full. Start a new one." : "These slides are too big. Remove a photo or two.");
  const pages = input.kind === "board" ? readBoard(input.body) : readSlides(input.body);
  if (!pages.length) throw new Error("There is nothing to save yet.");
  const body = JSON.stringify(pages);
  const title = text(input.title, 100) || (input.kind === "board" ? "Whiteboard" : "Slides");
  const old = input.id ? (await sql.query<Row>(`select class_label, shared from ${table} where id = $1 and school_id = $2`, [input.id, input.schoolId]))[0] : undefined;
  if (input.id && !old) throw new Error("This was removed on another phone. Save it as a new one.");
  if (old && !sees(String(old.class_label))) throw new Error("This class is not one of yours.");
  const id = input.id || uid();
  if (input.kind === "board") {
    await sql`
      insert into class_boards (id, school_id, class_label, title, body, shared, live, created_by) values (${id}, ${input.schoolId}, ${label}, ${title}, ${body}, ${input.shared}, ${input.shared && input.live}, ${userId})
      on conflict (id) do update set class_label = excluded.class_label, title = excluded.title, body = excluded.body, shared = excluded.shared, live = excluded.live, updated_at = now() where class_boards.school_id = ${input.schoolId}
    `;
  } else {
    const theme: Theme = input.theme in THEMES ? (input.theme as Theme) : "green";
    await sql`
      insert into class_decks (id, school_id, class_label, subject, title, theme, body, slides, shared, created_by) values (${id}, ${input.schoolId}, ${label}, ${text(input.subject, 60)}, ${title}, ${theme}, ${body}, ${pages.length}, ${input.shared}, ${userId})
      on conflict (id) do update set class_label = excluded.class_label, subject = excluded.subject, title = excluded.title, theme = excluded.theme, body = excluded.body, slides = excluded.slides, shared = excluded.shared, updated_at = now() where class_decks.school_id = ${input.schoolId}
    `;
  }
  if (input.shared && old?.shared !== true) await tellFamilies(sql, input.schoolId, { classLabel: label }, input.kind === "board" ? "Class board" : "Class slides", input.live ? `${title}: the teacher is writing now.` : `${title} is ready to open.`);
  return { id };
}

export async function removeLesson(userId: string, input: { schoolId: string; kind: Kind; id: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const { table } = kindOf[input.kind];
  const row = (await sql.query<Row>(`select class_label, title from ${table} where id = $1 and school_id = $2`, [input.id, input.schoolId]))[0];
  if (!row || !sees(String(row.class_label))) throw new Error("This is not one of yours.");
  await sql.query(`delete from ${table} where id = $1 and school_id = $2`, [input.id, input.schoolId]);
  await log(sql, userId, input.schoolId, `${input.kind}.remove`, String(row.title));
  return { ok: true as const };
}

export async function draftSlides(userId: string, input: { schoolId: string; classLabel: string; subject: string; topic: string; lang: "en" | "hi"; slides: number }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId, { write: true });
  if (!sees(input.classLabel)) throw new Error("This class is not one of yours.");
  if (text(input.topic, 300).length < 3) throw new Error("Write the topic.");
  const size = Math.max(4, Math.min(16, Math.round(input.slides) || 8));
  const result = await completeChat(sql, {
    userId, schoolId: input.schoolId, alias: "smart_teacher", purpose: "slides", maxTokens: 2500, timeoutMs: 50000,
    system: `You prepare classroom slides for Indian schools. Board: ${String(school.board_id ?? "").toUpperCase()}. Write in ${input.lang === "hi" ? "Hindi (Devanagari)" : "simple English"}. Plain text in this exact form and nothing else: a line "# heading" starts a slide, then 3 to 5 short lines starting with "- ". The first slide is the topic with one line on what the class will learn. End with 2 question slides, each only a line "Q: question" and a line "A: answer". Each point is under 14 words. No tables, no LaTeX, no links. Use facts from the school syllabus and leave out anything you are not sure of.`,
    messages: [{ role: "user", content: `Class ${text(input.classLabel, 20)}. Subject ${text(input.subject, 60) || "general"}. Topic: ${text(input.topic, 300)}. Make ${size} slides.` }],
  });
  if (!result.ok) throw new Error(result.error);
  return { text: result.text };
}

/* ---------- OMR answer sheets ---------- */

const cleanKey = (key: string, questions: number) => key.slice(0, questions).toUpperCase().replaceAll("X", "x").replace(/[^ABCDx]/g, "?").padEnd(questions, "?");
const MINUS = [0, 0.25, 0.33, 0.5, 1];

type Test = Row & { id: string };
async function omrTest(sql: Sql, schoolId: string, testId: string, sees: (label: string) => boolean): Promise<Test> {
  const test = (await sql<Test>`
    select t.*, a.title, a.subject, a.max_marks from omr_tests t join assessments a on a.id = t.assessment_id where t.id = ${testId} and t.school_id = ${schoolId}
  `)[0];
  if (!test || !sees(String(test.class_label))) throw new Error("This test is not in your classes.");
  return test;
}
const brief = (row: Row) => ({
  id: String(row.id), title: String(row.title), subject: String(row.subject), classLabel: String(row.class_label), tag: count(row.tag), questions: count(row.questions),
  right: count(row.right_marks), minus: Number(row.minus_part), key: String(row.answer_key), max: count(row.max_marks), assessmentId: String(row.assessment_id),
});

export async function omrList(userId: string, schoolId: string) {
  const { sql, sees } = await staffOf(userId, schoolId);
  const rows = await sql<Row>`
    select t.*, a.title, a.subject, a.max_marks, t.created_at::text as at, (select count(*)::int from omr_sheets s where s.test_id = t.id and s.answers is not null) as scanned
    from omr_tests t join assessments a on a.id = t.assessment_id where t.school_id = ${schoolId} order by t.created_at desc limit 200
  `;
  return rows.filter((row) => sees(String(row.class_label))).slice(0, 60).map((row) => ({ ...brief(row), scanned: count(row.scanned), at: String(row.at).slice(0, 10) }));
}

export async function saveOmrTest(userId: string, input: { schoolId: string; id: string; title: string; subject: string; classLabel: string; questions: number; right: number; minus: number; key: string }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId, { write: true });
  if (input.id) {
    // The printed sheet cannot change, so only the key and the names can.
    const test = await omrTest(sql, input.schoolId, input.id, sees);
    await sql`update omr_tests set answer_key = ${cleanKey(input.key, count(test.questions))} where id = ${input.id} and school_id = ${input.schoolId}`;
    await rescore(sql, input.id);
    return { id: input.id };
  }
  const label = text(input.classLabel, 20);
  if (!label || !sees(label)) throw new Error("This class is not one of yours.");
  if (text(input.title, 100).length < 2 || text(input.subject, 60).length < 2) throw new Error("Write the test name and the subject.");
  if (!Number.isInteger(input.questions) || input.questions < 5 || input.questions > MAX_QUESTIONS) throw new Error(`A sheet holds 5 to ${MAX_QUESTIONS} questions.`);
  if (!Number.isInteger(input.right) || input.right < 1 || input.right > 10) throw new Error("Marks for a right answer must be 1 to 10.");
  const minus = MINUS.includes(input.minus) ? input.minus : 0;
  const id = uid();
  const examId = uid();
  const tag = (count((await sql<{ n: number }>`select count(*)::int as n from omr_tests where school_id = ${input.schoolId}`)[0]?.n) * 11 + 5) % 32;
  await sql`
    with exam as (
      insert into assessments (id, school_id, owner_user_id, title, subject, class_label, kind, max_marks)
      values (${examId}, ${input.schoolId}, ${String(school.owner_user_id)}, ${text(input.title, 100)}, ${text(input.subject, 60)}, ${label}, ${"unit"}, ${input.questions * input.right}) returning id
    ) insert into omr_tests (id, school_id, assessment_id, class_label, tag, questions, right_marks, minus_part, answer_key, created_by)
      select ${id}, ${input.schoolId}, id, ${label}, ${tag}, ${input.questions}, ${input.right}, ${minus}, ${cleanKey(input.key, input.questions)}, ${userId} from exam
  `;
  await log(sql, userId, input.schoolId, "omr.add", `${text(input.title, 100)}, ${label}`);
  return { id };
}

/** The test with a sheet number for every child of the class. A child who joined later gets the next number. */
export async function openOmr(userId: string, input: { schoolId: string; id: string }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId);
  const test = await omrTest(sql, input.schoolId, input.id, sees);
  await sql.query(
    `insert into omr_sheets (test_id, school_id, learner_id, sheet_no)
     select $1, $2, x.id, x.n + coalesce((select max(sheet_no) + 1 from omr_sheets where test_id = $1), 0) from (
       select l.id, (row_number() over (order by l.section, nullif(regexp_replace(l.roll_no, '\\D', '', 'g'), '')::numeric nulls last, l.name))::int as n from learners l
       where l.school_id = $2 and l.class_label = $3 and not exists (select 1 from omr_sheets s where s.test_id = $1 and s.learner_id = l.id)
     ) x where x.n + coalesce((select max(sheet_no) + 1 from omr_sheets where test_id = $1), 0) < ${MAX_SHEETS} on conflict do nothing`,
    [input.id, input.schoolId, String(test.class_label)],
  );
  const rows = await sql<Row>`
    select s.sheet_no, s.answers, s.score, s.checked, l.id, l.name, l.section, l.roll_no from omr_sheets s join learners l on l.id = s.learner_id where s.test_id = ${input.id} order by s.sheet_no
  `;
  return {
    test: brief(test), school: String(school.app_display_name || school.name),
    sheets: rows.map((row) => ({ learnerId: String(row.id), name: String(row.name), section: String(row.section ?? ""), rollNo: String(row.roll_no ?? ""), no: count(row.sheet_no), answers: row.answers == null ? "" : String(row.answers), score: row.score == null ? null : Number(row.score), checked: row.checked === true })),
  };
}

async function rescore(sql: Sql, testId: string) {
  const test = (await sql<Row>`select answer_key, right_marks, minus_part from omr_tests where id = ${testId}`)[0]!;
  const rows = await sql<Row>`select learner_id, answers from omr_sheets where test_id = ${testId} and answers is not null`;
  if (!rows.length) return;
  const scored = rows.map((row) => ({ learner: String(row.learner_id), score: scoreOf(String(row.answers), String(test.answer_key), count(test.right_marks), Number(test.minus_part)).score }));
  await sql.query("update omr_sheets s set score = x.score from jsonb_to_recordset($2::jsonb) as x(learner text, score numeric) where s.test_id = $1 and s.learner_id = x.learner", [testId, JSON.stringify(scored)]);
}

export async function saveOmrAnswers(userId: string, input: { schoolId: string; id: string; rows: { no: number; answers: string; checked: boolean }[] }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const test = await omrTest(sql, input.schoolId, input.id, sees);
  const questions = count(test.questions);
  const rows = input.rows.map((row) => {
    if (row.answers.length !== questions || /[^ABCD*-]/.test(row.answers)) throw new Error("This sheet was not read fully. Scan it again.");
    const { score } = scoreOf(row.answers, String(test.answer_key), count(test.right_marks), Number(test.minus_part));
    return { no: row.no, answers: row.answers, checked: row.checked || !/[*]/.test(row.answers), score };
  });
  const saved = await sql.query(
    `update omr_sheets s set answers = x.answers, score = x.score, checked = x.checked, scanned_at = now() from jsonb_to_recordset($3::jsonb) as x(no int, answers text, checked boolean, score numeric)
     where s.test_id = $1 and s.school_id = $2 and s.sheet_no = x.no returning s.sheet_no`, [input.id, input.schoolId, JSON.stringify(rows)]);
  if (saved.length !== rows.length) throw new Error("This sheet number is not on this test's list.");
  return { saved: saved.length };
}

/** Puts the scores into the marks register. A register mark is a whole number and never below zero. */
export async function omrToMarks(userId: string, input: { schoolId: string; id: string; tell: boolean }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId, { write: true });
  const test = await omrTest(sql, input.schoolId, input.id, sees);
  if (String(test.answer_key).includes("?")) throw new Error("Fill the answer key for every question first.");
  await rescore(sql, input.id);
  const saved = await sql.query(
    `insert into assessment_scores (id, assessment_id, learner_id, school_id, owner_user_id, marks)
     select gen_random_uuid()::text, $1, s.learner_id, $2, $3, greatest(0, round(s.score))::int from omr_sheets s where s.test_id = $4 and s.score is not null
     on conflict (assessment_id, learner_id) do update set marks = excluded.marks returning id`,
    [String(test.assessment_id), input.schoolId, String(school.owner_user_id), input.id],
  );
  if (!saved.length) throw new Error("No sheet is scanned yet.");
  await log(sql, userId, input.schoolId, "omr.marks", `${test.title}: ${saved.length}`);
  if (input.tell) await tellFamilies(sql, input.schoolId, { classLabel: String(test.class_label) }, "Marks", `${test.subject}, ${test.title}: marks are ready.`);
  if (input.tell) await (await import("./whatsapp.server")).waMarks(input.schoolId, String(test.assessment_id));
  return { saved: saved.length };
}

export async function removeOmr(userId: string, input: { schoolId: string; id: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const test = await omrTest(sql, input.schoolId, input.id, sees);
  const kept = await sql`select 1 as ok from assessment_scores where assessment_id = ${String(test.assessment_id)} limit 1`;
  await sql`delete from omr_tests where id = ${input.id} and school_id = ${input.schoolId}`;
  // Marks already in the register stay there. A test with no marks goes away with its sheets.
  if (!kept[0]) await sql`delete from assessments where id = ${String(test.assessment_id)} and school_id = ${input.schoolId}`;
  await log(sql, userId, input.schoolId, "omr.remove", String(test.title));
  return { ok: true as const };
}

/* ---------- The school's own web page ---------- */

export async function siteDesk(userId: string, schoolId: string) {
  const { sql, school } = await officeOf(userId, schoolId);
  const row = (await sql<Row>`select published, body from school_sites where school_id = ${schoolId}`)[0];
  const photos = await sql<Row>`select id, title, thumb from school_photos where school_id = ${schoolId} and kind = ${"gallery"} order by created_at desc limit 60`;
  return {
    site: readSite(String(row?.body ?? "")), published: row?.published === true, live: school.is_live === true && Boolean(school.org_code), org: formatOrgCode(String(school.org_code ?? "")), phone: String(school.phone ?? ""),
    photos: photos.map((photo) => ({ id: String(photo.id), title: String(photo.title), thumb: String(photo.thumb) })),
  };
}

export async function saveSite(userId: string, input: { schoolId: string; published: boolean; consent: boolean; body: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const site = readSite(input.body.slice(0, 20_000));
  if (input.published) {
    if (school.is_live !== true || !school.org_code) throw new Error("The page opens after Edu Bharat approves this school.");
    if (site.about.length < 20) throw new Error("Write a few lines about the school first.");
    if (site.photos.length && !input.consent) throw new Error("Confirm that every family in these photos has said yes.");
  }
  const own = new Set((await sql<{ id: string }>`select id from school_photos where school_id = ${input.schoolId} and kind = ${"gallery"}`).map((row) => row.id));
  site.photos = site.photos.filter((id) => own.has(id));
  await sql`
    insert into school_sites (school_id, published, body) values (${input.schoolId}, ${input.published}, ${JSON.stringify(site)})
    on conflict (school_id) do update set published = excluded.published, body = excluded.body, updated_at = now()
  `;
  await log(sql, userId, input.schoolId, input.published ? "site.publish" : "site.save", "");
  return { ok: true as const };
}

async function publicSite(org: string) {
  const sql = await getSql();
  const digits = parseOrgCode(org);
  if (!/^\d{6}$/.test(digits)) return null;
  const row = (await sql<Row>`
    select s.id, s.name, s.app_display_name, s.org_code, s.city, s.district, s.state_name, s.board_id, s.medium, s.primary_color, s.logo_url, w.body
    from schools s join school_sites w on w.school_id = s.id where s.org_code = ${digits} and s.is_live = true and s.status <> ${"suspended"} and w.published = true
  `)[0];
  return row ? { sql, row, site: readSite(String(row.body)) } : null;
}

/** What anyone on the internet may read. Only fields the office wrote for this page, and notices meant for everyone. */
export async function openSite(org: string) {
  const found = await publicSite(org);
  if (!found) return null;
  const { sql, row, site } = found;
  const id = String(row.id);
  const notices = site.notices ? await sql<Row>`select title, body, created_at::date::text as d from notices where school_id = ${id} and audience = ${"all"} order by created_at desc limit 5` : [];
  const photos = site.photos.length ? await sql.query<Row>("select id, title, thumb from school_photos where school_id = $1 and kind = 'gallery' and id in (select jsonb_array_elements_text($2::jsonb))", [id, JSON.stringify(site.photos)]) : [];
  const logo = String(row.logo_url ?? "");
  const color = String(row.primary_color ?? "");
  return {
    name: String(row.app_display_name || row.name), org: formatOrgCode(String(row.org_code)), city: String(row.city || row.district || ""), state: String(row.state_name ?? ""), board: String(row.board_id ?? "").toUpperCase(), medium: String(row.medium ?? ""),
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#145a41", logo: logo.startsWith("https://") || logo.startsWith("data:image/") ? logo : "",
    site: { ...site, photos: [] as string[] },
    photos: site.photos.flatMap((photoId) => photos.filter((photo) => photo.id === photoId).map((photo) => ({ id: photoId, title: String(photo.title), thumb: String(photo.thumb) }))),
    notices: notices.map((notice) => ({ title: String(notice.title), body: String(notice.body), on: String(notice.d) })),
  };
}

export async function sitePhoto(input: { org: string; id: string }) {
  const found = await publicSite(input.org);
  if (!found || !found.site.photos.includes(input.id)) throw new Error("That photo is not on this page.");
  const row = (await found.sql<{ image: string }>`select image from school_photos where id = ${input.id} and school_id = ${String(found.row.id)} and kind = ${"gallery"}`)[0];
  if (!row) throw new Error("That photo was removed.");
  return { image: row.image };
}
