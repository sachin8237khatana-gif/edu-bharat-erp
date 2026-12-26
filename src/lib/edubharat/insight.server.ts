import "@tanstack/react-start/server-only";
import { timingSafeEqual, createHash } from "node:crypto";
import { getSql, type Sql } from "@/lib/db";
import { count, day, log, officeOf, staffOf, type Row } from "./access.server";
import { completeChat } from "./gateway";
import { codedFacts, factLines, rangeOf, step, whysOf, type Facts, type NeedsHelp, type Span } from "./insight";
import { classSort, percent } from "./power";

const uid = () => crypto.randomUUID();
/** Attendance uses the database's own date, the same as the register. */
const todayOf = async (sql: Sql) => (await sql<{ d: string }>`select current_date::text as d`)[0]!.d;

/* ---------- One set of numbers for a day, a month or everything ---------- */

async function gather(sql: Sql, schoolId: string, span: Span, at: string, classLabel: string): Promise<Facts> {
  const range = rangeOf(span, at, await todayOf(sql));
  if (!range) throw new Error("Choose a date that has already come.");
  const args = [schoolId, range.from, range.to, classLabel];
  const bucket = span === "all" ? "YYYY-MM" : "YYYY-MM-DD";
  const q = (query: string) => sql.query<Row>(query, args);
  // A child who left still counts in the days the child was here. Lists of names use only the children who are here now.
  const [people, sums, trend, kids, fees, feeTrend, dues, subjects, other] = await Promise.all([
    q(`select class_label as label, count(*)::int as n, count(*) filter (where lower(gender) in ('girl','female','f'))::int as girls, count(*) filter (where lower(gender) in ('boy','male','m'))::int as boys
       from learners where school_id = $1 and ($4 = '' or class_label = $4) and $2::text is not null and $3::text is not null group by class_label`),
    q(`select l.class_label as label, count(*)::int as marked, count(*) filter (where m.status = 'absent')::int as absent, count(*) filter (where m.status = 'late')::int as late
       from attendance_marks m join learners_all l on l.id = m.learner_id where m.school_id = $1 and m.day between $2::date and $3::date and ($4 = '' or l.class_label = $4) group by l.class_label`),
    q(`select to_char(m.day, '${bucket}') as key, count(*)::int as marked, count(*) filter (where m.status <> 'absent')::int as here, count(distinct m.day)::int as days
       from attendance_marks m join learners_all l on l.id = m.learner_id where m.school_id = $1 and m.day between $2::date and $3::date and ($4 = '' or l.class_label = $4) group by 1 order by 1`),
    q(`select l.id, l.name, l.class_label, l.section, count(*)::int as marked, count(*) filter (where m.status = 'absent')::int as absent, count(*) filter (where m.status = 'late')::int as late,
         count(*) filter (where m.status = 'absent' and m.day > coalesce(m.came, '2000-01-01'))::int as streak
       from (select learner_id, day, status, max(day) filter (where status <> 'absent') over (partition by learner_id) as came from attendance_marks where school_id = $1 and day between $2::date and $3::date) m
       join learners l on l.id = m.learner_id where l.school_id = $1 and ($4 = '' or l.class_label = $4)
       group by l.id, l.name, l.class_label, l.section having count(*) filter (where m.status = 'absent') > 0
       order by count(*) filter (where m.status = 'absent') desc, count(*) asc, l.name limit 40`),
    q(`select coalesce(sum(f.amount_paise), 0)::bigint as got, count(*)::int as n from fee_invoices f join learners_all l on l.id = f.learner_id
       where f.school_id = $1 and f.status = 'paid' and f.paid_on between $2::date and $3::date and ($4 = '' or l.class_label = $4)`),
    q(`select to_char(f.paid_on, '${bucket}') as key, sum(f.amount_paise)::bigint as got from fee_invoices f join learners_all l on l.id = f.learner_id
       where f.school_id = $1 and f.status = 'paid' and f.paid_on between $2::date and $3::date and ($4 = '' or l.class_label = $4) group by 1 order by 1`),
    q(`select l.class_label as label, sum(f.amount_paise)::bigint as due, count(distinct f.learner_id) filter (where f.due_on < current_date)::int as late from fee_invoices f join learners l on l.id = f.learner_id
       where f.school_id = $1 and f.status <> 'paid' and ($4 = '' or l.class_label = $4) and $2::text is not null and $3::text is not null group by l.class_label`),
    q(`select a.subject as name, round(avg(s.marks * 100.0 / greatest(a.max_marks, 1)))::int as percent, count(*)::int as n from assessment_scores s join assessments a on a.id = s.assessment_id
       where s.school_id = $1 and ($4 = '' or a.class_label = $4) and ($2::date = '2000-01-01' or s.created_at::date between $2::date and $3::date) group by a.subject order by count(*) desc limit 10`),
    q(`select
       (select count(*)::int from learner_gov g join learners_all l on l.id = g.learner_id where g.school_id = $1 and g.admission_date between $2::date and $3::date and ($4 = '' or l.class_label = $4)) as joined,
       (select count(*)::int from learners_all where school_id = $1 and left_on between $2::date and $3::date and ($4 = '' or class_label = $4)) as gone,
       (select count(*)::int from admission_applications where school_id = $1 and created_at::date between $2::date and $3::date and ($4 = '' or applying_class = $4)) as forms,
       (select count(*)::int from homework where school_id = $1 and created_at::date between $2::date and $3::date and ($4 = '' or class_label = $4)) as homework,
       (select count(*)::int from homework_submissions s join homework h on h.id = s.homework_id where s.school_id = $1 and s.submitted_at::date between $2::date and $3::date and ($4 = '' or h.class_label = $4)) as handed,
       (select count(*)::int from leave_notes n join learners l on l.id = n.learner_id where n.school_id = $1 and n.from_day <= $3::date and n.to_day >= $2::date and n.status <> 'rejected' and ($4 = '' or l.class_label = $4)) as leaves,
       (select count(*)::int from incidents where school_id = $1 and created_at::date between $2::date and $3::date and $4 = '') as incidents,
       (select coalesce(sum(amount_paise), 0)::bigint from expenses where school_id = $1 and spent_on between $2::date and $3::date and $4 = '') as spent,
       (select count(*)::int from staff_attendance where school_id = $1 and day between $2::date and $3::date and status = 'absent' and $4 = '') as staff_away`),
  ]);
  const labels = [...new Set([...people, ...sums, ...dues].map((row) => String(row.label)))].sort(classSort);
  const at0 = (rows: Row[], label: string) => rows.find((row) => row.label === label) ?? {};
  const total = (rows: Row[], key: string) => rows.reduce((sum, row) => sum + count(row[key]), 0);
  const marked = total(sums, "marked");
  const absent = total(sums, "absent");
  const more = other[0] ?? {};
  return {
    span, from: range.from, to: range.to, classLabel, students: total(people, "n"), girls: total(people, "girls"), boys: total(people, "boys"),
    marked, here: marked - absent, late: total(sums, "late"), absent, schoolDays: total(trend, "days"),
    trend: trend.map((row) => ({ key: String(row.key), marked: count(row.marked), here: count(row.here) })),
    classes: labels.map((label) => { const sum = at0(sums, label); return { label, students: count(at0(people, label).n), marked: count(sum.marked), here: count(sum.marked) - count(sum.absent), absent: count(sum.absent), due: count(at0(dues, label).due) }; }),
    top: kids.map((row) => ({ id: String(row.id), name: String(row.name), classLabel: String(row.class_label), section: String(row.section ?? ""), marked: count(row.marked), absent: count(row.absent), late: count(row.late), streak: count(row.streak) })),
    fees: { got: count(fees[0]?.got), count: count(fees[0]?.n), due: total(dues, "due"), lateFamilies: total(dues, "late"), trend: feeTrend.map((row) => ({ key: String(row.key), got: count(row.got) })) },
    subjects: subjects.map((row) => ({ name: String(row.name), percent: count(row.percent), n: count(row.n) })),
    joined: count(more.joined), left: count(more.gone), forms: count(more.forms), homework: count(more.homework), handed: count(more.handed), leaves: count(more.leaves), incidents: count(more.incidents), spent: count(more.spent), staffAway: count(more.staff_away),
  };
}

/** Each child's last two exams in percent, newest first. */
async function examsOf(sql: Sql, schoolId: string, learnerId = "") {
  const rows = await sql.query<Row>(
    `select s.learner_id, a.title, sum(s.marks)::int as marks, sum(a.max_marks)::int as max, max(s.created_at)::text as at from assessment_scores s join assessments a on a.id = s.assessment_id
     where s.school_id = $1 and ($2 = '' or s.learner_id = $2) group by s.learner_id, a.title order by max(s.created_at) desc nulls last, a.title`, [schoolId, learnerId]);
  const map = new Map<string, number[]>();
  for (const row of rows) { const id = String(row.learner_id); const list = map.get(id) ?? []; if (list.length < 2) list.push(percent(count(row.marks), count(row.max))); map.set(id, list); }
  return map;
}

/** Children who need a word this week, from the last 60 days. Fixed rules in insight.ts, no AI. */
async function needsHelp(sql: Sql, schoolId: string, classLabel: string): Promise<NeedsHelp[]> {
  const [rows, exams] = await Promise.all([
    // Each sum is worked out once and kept, so the time does not depend on how the database chooses to join them.
    sql.query<Row>(`
      with m as materialized (
        select learner_id, count(*) as marked, count(*) filter (where status = 'absent') as absent, count(*) filter (where status = 'absent' and day > coalesce(came, '2000-01-01')) as streak
        from (select learner_id, day, status, max(day) filter (where status <> 'absent') over (partition by learner_id) as came from attendance_marks where school_id = $1 and day > current_date - 60 and day <= current_date) a group by learner_id
      ), f as materialized (select learner_id, max(current_date - due_on) as days from fee_invoices where school_id = $1 and status <> 'paid' and due_on < current_date group by learner_id)
      select l.id, l.name, l.class_label, l.section, coalesce(m.marked, 0)::int as marked, coalesce(m.absent, 0)::int as absent, coalesce(m.streak, 0)::int as streak, coalesce(f.days, 0)::int as fee_days
      from learners l
      left join m on m.learner_id = l.id left join f on f.learner_id = l.id
      where l.school_id = $1 and ($2 = '' or l.class_label = $2)`, [schoolId, classLabel]),
    examsOf(sql, schoolId),
  ]);
  return rows.map((row) => ({
    id: String(row.id), name: String(row.name), classLabel: String(row.class_label), section: String(row.section ?? ""),
    whys: whysOf({ marked: count(row.marked), absent: count(row.absent), streak: count(row.streak), exams: exams.get(String(row.id)) ?? [], feeDaysLate: count(row.fee_days) }),
  })).filter((row) => row.whys.length).sort((a, b) => b.whys.length - a.whys.length || (b.whys[0]?.n ?? 0) - (a.whys[0]?.n ?? 0)).slice(0, 30);
}

export async function insight(userId: string, input: { schoolId: string; span: Span; at: string; classLabel: string }) {
  const { sql } = await officeOf(userId, input.schoolId);
  const today = await todayOf(sql);
  const at = input.at || (input.span === "month" ? today.slice(0, 7) : today);
  const [facts, help] = await Promise.all([gather(sql, input.schoolId, input.span, at, input.classLabel), needsHelp(sql, input.schoolId, input.classLabel)]);
  return { today, at, facts, help };
}

async function advise(sql: Sql, userId: string, schoolId: string, facts: Facts, lang: "en" | "hi") {
  if (!facts.marked && !facts.fees.got && !facts.subjects.length) return { advice: "", why: "There is nothing to read yet." };
  const result = await completeChat(sql, {
    userId, schoolId, alias: "smart_teacher", purpose: "school_report", maxTokens: 700, timeoutMs: 25000,
    system: `You read the numbers of a school in India for its principal. Write in ${lang === "hi" ? "simple Hindi" : "simple English"}. Use only the numbers given and never add a number of your own. Do not guess reasons and do not suggest punishment. First one sentence on how the ${facts.span === "day" ? "day" : "time"} went. Then at most 4 short numbered steps to take next, naming students by their code such as S1. No headings, no markdown.`,
    messages: [{ role: "user", content: codedFacts(facts) }],
  });
  if (!result.ok) return { advice: "", why: result.error };
  return { advice: result.text.replace(/\bS(\d)\b/g, (code, digit: string) => facts.top[Number(digit) - 1]?.name ?? code).slice(0, 3000), why: "" };
}

export async function insightAdvice(userId: string, input: { schoolId: string; span: Span; at: string; classLabel: string; lang: "en" | "hi" }) {
  const { sql } = await officeOf(userId, input.schoolId);
  return advise(sql, userId, input.schoolId, await gather(sql, input.schoolId, input.span, input.at, input.classLabel), input.lang);
}

/* ---------- One child, everything on one page ---------- */

export async function childFile(userId: string, input: { schoolId: string; learnerId: string }) {
  const { sql, sees, office } = await staffOf(userId, input.schoolId);
  const q = (query: string) => sql.query<Row>(query, [input.schoolId, input.learnerId]);
  const row = (await q(`select l.id, l.name, l.class_label, l.section, l.roll_no, l.dob, l.gender, l.address, l.guardian_name, l.mother_name, l.guardian_phone, l.left_on::text as left_on, l.guardian_user_id, l.linked_user_id,
      g.admission_no, g.admission_date::text as admission_date, g.blood_group, g.health_note, p.image
    from learners_all l left join learner_gov g on g.learner_id = l.id left join learner_photos p on p.learner_id = l.id where l.school_id = $1 and l.id = $2`))[0];
  if (!row || !sees(String(row.class_label)) || (row.left_on && !office)) throw new Error("This student is not in your classes.");
  const none = Promise.resolve([] as Row[]);
  const [marks, scores, fees, leaves, work, incidents, papers, certificates, exams, today] = await Promise.all([
    q(`select day::text as day, status from attendance_marks where school_id = $1 and learner_id = $2 order by day desc limit 400`),
    q(`select a.title, a.subject, a.max_marks, s.marks from assessment_scores s join assessments a on a.id = s.assessment_id where s.school_id = $1 and s.learner_id = $2 order by s.created_at desc nulls last, a.title, a.subject limit 120`),
    office ? q(`select title, amount_paise, status, due_on::text as due_on, paid_on::text as paid_on from fee_invoices where school_id = $1 and learner_id = $2 order by (status = 'paid'), coalesce(paid_on, due_on) desc nulls last limit 40`) : none,
    q(`select from_day::text as a, to_day::text as b, reason, status from leave_notes where school_id = $1 and learner_id = $2 order by from_day desc limit 12`),
    q(`select (select count(*)::int from homework h join learners_all l on l.class_label = h.class_label and l.school_id = h.school_id where h.school_id = $1 and l.id = $2 and h.due_on > current_date - 60) as given,
        (select count(*)::int from homework_submissions s join homework h on h.id = s.homework_id where s.school_id = $1 and s.learner_id = $2 and h.due_on > current_date - 60) as handed`),
    office ? q(`select kind, body, created_at::date::text as day from incidents where school_id = $1 and learner_id = $2 order by created_at desc limit 10`) : none,
    office ? q(`select category, status from student_documents where school_id = $1 and learner_id = $2 order by created_at desc limit 20`) : none,
    office ? q(`select kind, number from certificates where school_id = $1 and learner_id = $2 order by id limit 20`) : none,
    examsOf(sql, input.schoolId, input.learnerId), todayOf(sql),
  ]);
  if (office) await log(sql, userId, input.schoolId, "student.file", input.learnerId);
  const cameLast = marks.find((mark) => mark.status !== "absent")?.day;
  const recent = marks.filter((mark) => day(mark.day) > step("day", today, -60));
  const late = Math.max(0, ...fees.filter((fee) => fee.status !== "paid" && fee.due_on).map((fee) => Math.floor((Date.parse(today) - Date.parse(day(fee.due_on))) / 86_400_000)));
  return {
    office, today, id: String(row.id), name: String(row.name), classLabel: String(row.class_label), section: String(row.section ?? ""), rollNo: String(row.roll_no ?? ""), dob: String(row.dob ?? ""), gender: String(row.gender ?? ""),
    father: String(row.guardian_name ?? ""), mother: String(row.mother_name ?? ""), phone: String(row.guardian_phone ?? ""), address: office ? String(row.address ?? "") : "", image: String(row.image ?? ""),
    admissionNo: String(row.admission_no ?? ""), admittedOn: day(row.admission_date), blood: office ? String(row.blood_group ?? "") : "", health: office ? String(row.health_note ?? "") : "", leftOn: day(row.left_on),
    studentLogin: Boolean(row.linked_user_id), parentLogin: Boolean(row.guardian_user_id),
    marks: marks.map((mark) => ({ day: day(mark.day), status: String(mark.status) })),
    scores: scores.map((score) => ({ title: String(score.title), subject: String(score.subject), max: count(score.max_marks), marks: count(score.marks) })),
    fees: fees.map((fee) => ({ title: String(fee.title), paise: count(fee.amount_paise), paid: fee.status === "paid", dueOn: day(fee.due_on), paidOn: day(fee.paid_on) })),
    leaves: leaves.map((note) => ({ from: day(note.a), to: day(note.b), reason: String(note.reason), status: String(note.status) })),
    homework: { given: count(work[0]?.given), handed: count(work[0]?.handed) },
    incidents: incidents.map((item) => ({ kind: String(item.kind), body: String(item.body), day: day(item.day) })),
    papers: papers.map((paper) => ({ category: String(paper.category), status: String(paper.status) })),
    certificates: certificates.map((paper) => ({ kind: String(paper.kind), number: String(paper.number) })),
    whys: whysOf({ marked: recent.length, absent: recent.filter((mark) => mark.status === "absent").length, streak: recent.filter((mark) => mark.status === "absent" && (!cameLast || day(mark.day) > day(cameLast))).length, exams: exams.get(input.learnerId) ?? [], feeDaysLate: late }),
  };
}

/* ---------- A parent's children, side by side ---------- */

export async function family(userId: string, schoolId: string) {
  const sql = await getSql();
  // Only the children linked to this very login in this school. Nothing from the browser decides whose child it is.
  const rows = await sql<Row>`
    select l.id, l.name, l.class_label, l.section, p.image,
      (select status from attendance_marks m where m.learner_id = l.id and m.day = current_date) as today,
      (select count(*)::int from attendance_marks m where m.learner_id = l.id and m.day >= date_trunc('month', current_date)) as marked,
      (select count(*)::int from attendance_marks m where m.learner_id = l.id and m.status = 'absent' and m.day >= date_trunc('month', current_date)) as absent,
      (select coalesce(sum(amount_paise), 0)::bigint from fee_invoices f where f.learner_id = l.id and f.status <> 'paid') as due,
      (select count(*)::int from homework h where h.school_id = l.school_id and h.class_label = l.class_label and h.due_on >= current_date and not exists (select 1 from homework_submissions s where s.homework_id = h.id and s.learner_id = l.id)) as homework,
      (select count(*)::int from live_classes v where v.school_id = l.school_id and v.class_label = l.class_label and v.status = 'live') as live
    from learners l left join learner_photos p on p.learner_id = l.id where l.school_id = ${schoolId} and l.guardian_user_id = ${userId} order by l.name limit 12`;
  const exams = rows.length ? await sql.query<Row>(`select distinct on (learner_id) learner_id, title, marks, max from (
      select s.learner_id, a.title, sum(s.marks)::int as marks, sum(a.max_marks)::int as max, max(s.created_at) as at from assessment_scores s join assessments a on a.id = s.assessment_id where s.learner_id = any($1::text[]) group by s.learner_id, a.title) x
      order by learner_id, at desc nulls last, title`, [rows.map((row) => String(row.id))]) : [];
  return rows.map((row) => {
    const exam = exams.find((item) => item.learner_id === row.id);
    return {
      id: String(row.id), name: String(row.name), classLabel: String(row.class_label), section: String(row.section ?? ""), image: String(row.image ?? ""), today: String(row.today ?? ""),
      marked: count(row.marked), absent: count(row.absent), due: count(row.due), homework: count(row.homework), live: count(row.live) > 0,
      exam: exam ? { title: String(exam.title), percent: percent(count(exam.marks), count(exam.max)) } : null,
    };
  });
}

/* ---------- The daily and monthly report ---------- */

type Kept = { facts: Facts; help: NeedsHelp[] };
const readKept = (value: unknown): Kept | null => { try { return JSON.parse(String(value)) as Kept; } catch { return null; } };
const readAdvice = (value: unknown): Record<string, string> => { try { const data = JSON.parse(String(value) || "{}") as unknown; return data && typeof data === "object" ? data as Record<string, string> : {}; } catch { return {}; } };

/** Writes a report once. The office gets one notice in the app and on the phone. With again, the numbers are counted afresh and no second notice goes. */
async function writeReport(sql: Sql, schoolId: string, kind: "day" | "month", period: string, again: boolean) {
  const facts = await gather(sql, schoolId, kind, period, "");
  if (!facts.marked && !facts.fees.got) return false;
  const kept = JSON.stringify({ facts: { ...facts, top: facts.top.slice(0, 15) }, help: kind === "month" ? (await needsHelp(sql, schoolId, "")).slice(0, 15) : [] } satisfies Kept);
  const made = await sql<{ id: string }>`insert into school_reports (id, school_id, kind, period, facts) values (${uid()}, ${schoolId}, ${kind}, ${period}, ${kept}) on conflict (school_id, kind, period) do nothing returning id`;
  if (!made[0]) {
    if (again) await sql`update school_reports set facts = ${kept}, advice = '' where school_id = ${schoolId} and kind = ${kind} and period = ${period} and facts <> ${kept}`;
    return false;
  }
  const title = kind === "day" ? "Today's school report" : "The month's school report";
  const people = await sql<{ user_id: string }>`
    insert into notifications (id, user_id, school_id, title, body)
    select gen_random_uuid()::text, u.user_id, ${schoolId}, ${title}, ${`${period}: ${factLines(facts, false).slice(0, 1).join(" ")}`.slice(0, 180)}
    from (select owner_user_id as user_id from schools where id = ${schoolId} union select user_id from memberships where school_id = ${schoolId} and role = 'school') u where u.user_id is not null returning user_id`;
  const { sendPush } = await import("./push.server");
  await sendPush(people.map((row) => row.user_id), title, `${period}: ${factLines(facts, false)[0] ?? ""}`.slice(0, 160)).catch(() => undefined);
  return true;
}

/** What should exist by now: the day's report after 5 pm in India (or yesterday's before that), and last month's. */
async function writeDue(sql: Sql, schoolId: string, again: boolean) {
  const now = (await sql<{ d: string; h: number }>`select (now() at time zone 'Asia/Kolkata')::date::text as d, extract(hour from now() at time zone 'Asia/Kolkata')::int as h`)[0]!;
  const dayDue = Number(now.h) >= 17 ? now.d : step("day", now.d, -1);
  const monthDue = step("month", now.d.slice(0, 7), -1);
  const have = await sql<Row>`select kind, period from school_reports where school_id = ${schoolId} and ((kind = 'day' and period = ${dayDue}) or (kind = 'month' and period = ${monthDue}))`;
  let made = 0;
  if ((again || !have.some((row) => row.kind === "day")) && dayDue <= await todayOf(sql) && await writeReport(sql, schoolId, "day", dayDue, again)) made += 1;
  if (!have.some((row) => row.kind === "month") && await writeReport(sql, schoolId, "month", monthDue, false)) made += 1;
  return made;
}

/** The reports of the last ten days and three months, for the demo school that was only just made. */
export async function fillReports(sql: Sql, schoolId: string, today: string) {
  for (let back = 10; back >= 1; back -= 1) await writeReport(sql, schoolId, "day", step("day", today, -back), false);
  for (let back = 3; back >= 1; back -= 1) await writeReport(sql, schoolId, "month", step("month", today.slice(0, 7), -back), false);
}

/** Any open staff screen of the school can bring the report. The numbers stay with the office. */
export async function reportTick(userId: string, schoolId: string) {
  const { sql, school } = await staffOf(userId, schoolId);
  if (school.is_demo === true) await (await import("./demo.server")).keepFresh(sql, schoolId);
  await writeDue(sql, schoolId, false);
  return { ok: true as const };
}

const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/** Every evening for every open school. One school's trouble does not stop the next one. */
export async function reportCron(authorization: string) {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (!secret) return { status: 503, error: "CRON_SECRET is not set." };
  if (!same(authorization, `Bearer ${secret}`)) return { status: 401, error: "Unauthorized" };
  const sql = await getSql();
  const started = Date.now();
  const schools = await sql<{ id: string }>`
    select s.id from schools s where s.status <> 'suspended'
    order by (select max(r.created_at) from school_reports r where r.school_id = s.id) asc nulls first`;
  let made = 0;
  let failed = 0;
  for (const school of schools) {
    if (Date.now() - started > 45_000) break;
    try { made += await writeDue(sql, school.id, true); } catch { failed += 1; }
  }
  return { status: 200, made, failed };
}

export async function reportList(userId: string, schoolId: string) {
  const { sql } = await officeOf(userId, schoolId);
  await writeDue(sql, schoolId, false);
  const rows = await sql<Row>`select id, kind, period, facts, advice from school_reports where school_id = ${schoolId} order by kind desc, period desc limit 80`;
  return {
    cron: Boolean(process.env.CRON_SECRET?.trim()),
    rows: rows.flatMap((row) => { const kept = readKept(row.facts); return kept ? [{ id: String(row.id), kind: row.kind === "month" ? "month" as const : "day" as const, period: String(row.period), ...kept, advice: readAdvice(row.advice) }] : []; }),
  };
}

/** The AI's reading of a saved report. It is asked for once in each language and then kept. */
export async function reportAdvice(userId: string, input: { schoolId: string; id: string; lang: "en" | "hi" }) {
  const { sql } = await officeOf(userId, input.schoolId);
  const row = (await sql<Row>`select facts, advice from school_reports where id = ${input.id} and school_id = ${input.schoolId}`)[0];
  const kept = readKept(row?.facts);
  if (!row || !kept) throw new Error("This report is not here any more.");
  const old = readAdvice(row.advice);
  if (old[input.lang]) return { advice: old[input.lang]!, why: "" };
  const result = await advise(sql, userId, input.schoolId, kept.facts, input.lang);
  if (result.advice) await sql`update school_reports set advice = ${JSON.stringify({ ...old, [input.lang]: result.advice })} where id = ${input.id}`;
  return result;
}

export async function makeReport(userId: string, input: { schoolId: string; kind: "day" | "month"; period: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  if (!rangeOf(input.kind, input.period, await todayOf(sql))) throw new Error("Choose a date that has already come.");
  await writeReport(sql, input.schoolId, input.kind, input.period, true);
  const row = (await sql`select 1 as ok from school_reports where school_id = ${input.schoolId} and kind = ${input.kind} and period = ${input.period}`)[0];
  if (!row) throw new Error("There is no attendance or fee for this time, so there is nothing to report.");
  return { ok: true as const };
}
