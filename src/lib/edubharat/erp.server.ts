import "@tanstack/react-start/server-only";
import type { Sql } from "@/lib/db";
import { childOf, count, day, log, officeOf, staffOf, tellFamilies, text, type Row } from "./access.server";
import { teacherSeesClass } from "./domain";

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const isMonth = (value: string) => /^20\d{2}-(0[1-9]|1[0-2])$/.test(value);
const paiseOf = (rupees: number, max = 50_000_000) => {
  const paise = Math.round(rupees * 100);
  if (!Number.isFinite(paise) || paise < 100 || paise > max) throw new Error("Write the amount in rupees.");
  return paise;
};
const uid = () => crypto.randomUUID();

/** In-app note to the office, and to the teachers of one class. */
async function tellStaff(sql: Sql, schoolId: string, classLabel: string | null, title: string, body: string) {
  const people = new Set((await sql<{ user_id: string }>`
    select owner_user_id as user_id from schools where id = ${schoolId}
    union select user_id from memberships where school_id = ${schoolId} and role = ${"school"}
  `).map((row) => row.user_id));
  if (classLabel) {
    for (const row of await sql<{ user_id: string; assigned_classes: string }>`select user_id, assigned_classes from staff where school_id = ${schoolId} and user_id is not null and left_on is null and role_title <> ${"Driver"}`) {
      if (teacherSeesClass(row.assigned_classes, classLabel)) people.add(row.user_id);
    }
  }
  const ids = [...people].filter(Boolean);
  if (!ids.length) return;
  await sql.query(
    "insert into notifications (id, user_id, school_id, title, body) select gen_random_uuid()::text, x, $1, $2, $3 from jsonb_array_elements_text($4::jsonb) x",
    [schoolId, title.slice(0, 80), body.slice(0, 180), JSON.stringify(ids)],
  );
  const { sendPush } = await import("./push.server");
  await sendPush(ids, title, body.slice(0, 160));
}

/* ---------- Messages ---------- */

export async function inbox(userId: string, schoolId: string) {
  const { sql, sees } = await staffOf(userId, schoolId);
  const rows = await sql<Row>`
    select l.id, l.name, l.class_label, l.section, m.body, m.from_role, m.created_at::text as at,
      (select count(*)::int from messages u where u.school_id = l.school_id and u.learner_id = l.id and u.read_at is null and u.from_role in (${"parent"}, ${"student"})) as fresh
    from learners l join lateral (
      select body, from_role, created_at from messages where school_id = l.school_id and learner_id = l.id order by created_at desc limit 1
    ) m on true
    where l.school_id = ${schoolId} order by m.created_at desc limit 200
  `;
  return rows.filter((row) => sees(String(row.class_label))).map((row) => ({
    learnerId: String(row.id), name: String(row.name), classLabel: `${row.class_label}-${row.section ?? ""}`, last: String(row.body).slice(0, 90),
    waiting: row.from_role === "parent" || row.from_role === "student", fresh: count(row.fresh), at: String(row.at).slice(0, 16),
  }));
}

const lines = (rows: Row[]) => rows.reverse().map((row) => ({ id: String(row.id), from: String(row.from_role), body: String(row.body), at: String(row.at).slice(0, 16) }));

export async function thread(userId: string, input: { schoolId: string; learnerId: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId);
  const child = (await sql<Row>`select name, class_label, section, guardian_name, guardian_phone, guardian_user_id from learners where id = ${input.learnerId} and school_id = ${input.schoolId}`)[0];
  if (!child || !sees(String(child.class_label))) throw new Error("This student is not in your classes.");
  await sql`update messages set read_at = now() where school_id = ${input.schoolId} and learner_id = ${input.learnerId} and read_at is null and from_role in (${"parent"}, ${"student"})`;
  const rows = await sql<Row>`select id, from_role, body, created_at::text as at from messages where school_id = ${input.schoolId} and learner_id = ${input.learnerId} order by created_at desc limit 80`;
  return { name: String(child.name), classLabel: `${child.class_label}-${child.section ?? ""}`, guardian: String(child.guardian_name ?? ""), phone: String(child.guardian_phone ?? ""), linked: Boolean(child.guardian_user_id), lines: lines(rows) };
}

export async function reply(userId: string, input: { schoolId: string; learnerId: string; body: string }) {
  const { sql, sees, office, school } = await staffOf(userId, input.schoolId, { write: true });
  const body = text(input.body, 2000);
  if (!body) throw new Error("Write a message.");
  const child = (await sql<Row>`select class_label from learners where id = ${input.learnerId} and school_id = ${input.schoolId}`)[0];
  if (!child || !sees(String(child.class_label))) throw new Error("This student is not in your classes.");
  await sql`insert into messages (id, school_id, owner_user_id, from_role, learner_id, body) values (${uid()}, ${input.schoolId}, ${String(school.owner_user_id)}, ${office ? "school" : "teacher"}, ${input.learnerId}, ${body})`;
  await tellFamilies(sql, input.schoolId, { learnerId: input.learnerId }, office ? "Message from the school" : "Message from the teacher", body);
  return { ok: true as const };
}

export async function familyThread(userId: string) {
  const child = await childOf(userId);
  const rows = await child.sql<Row>`select id, from_role, body, created_at::text as at from messages where school_id = ${child.schoolId} and learner_id = ${child.learnerId} order by created_at desc limit 80`;
  return lines(rows);
}

export async function familyWrite(userId: string, value: string) {
  const child = await childOf(userId, { write: true });
  const body = text(value, 2000);
  if (!body) throw new Error("Write a message.");
  const recent = (await child.sql<{ n: number }>`select count(*)::int as n from messages where learner_id = ${child.learnerId} and from_role = ${child.role} and created_at > now() - interval '1 hour'`)[0]!.n;
  if (Number(recent) >= 20) throw new Error("That is a lot of messages. Wait an hour, or call the school.");
  await child.sql`insert into messages (id, school_id, owner_user_id, from_role, learner_id, body) values (${uid()}, ${child.schoolId}, ${String(child.school.owner_user_id)}, ${child.role}, ${child.learnerId}, ${body})`;
  await tellStaff(child.sql, child.schoolId, child.classLabel, `Message about ${child.learner.name}, class ${child.classLabel}`, body);
  return { ok: true as const };
}

/* ---------- Timetable ---------- */

export async function timetable(userId: string, schoolId: string) {
  const { sql } = await officeOf(userId, schoolId);
  const [slots, staff] = await Promise.all([
    sql<Row>`select id, class_label, weekday, period_no, subject, teacher_name, staff_id, starts_at, ends_at from timetable_slots where school_id = ${schoolId} order by period_no`,
    sql<Row>`select id, name, subjects from staff where school_id = ${schoolId} and left_on is null and role_title <> ${"Driver"} order by name`,
  ]);
  return {
    slots: slots.map((row) => ({ classLabel: String(row.class_label), weekday: row.weekday == null ? 0 : count(row.weekday), period: count(row.period_no), subject: String(row.subject), teacher: String(row.teacher_name), staffId: String(row.staff_id ?? ""), from: String(row.starts_at), to: String(row.ends_at) })),
    staff: staff.map((row) => ({ id: String(row.id), name: String(row.name), subjects: String(row.subjects) })),
  };
}

type Period = { period: number; subject: string; staffId: string; from: string; to: string };

/** Replaces one class's day, or its whole week. A teacher who is already in another class that period is named and nothing is saved. */
export async function saveTimetable(userId: string, input: { schoolId: string; classLabel: string; weekday: number; wholeWeek: boolean; rows: Period[] }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const label = text(input.classLabel, 20);
  if (!label) throw new Error("Choose a class.");
  const days = input.wholeWeek ? [1, 2, 3, 4, 5, 6] : [input.weekday];
  if (days.some((value) => !Number.isInteger(value) || value < 1 || value > 6)) throw new Error("Choose a day from Monday to Saturday.");
  const names = new Map((await sql<Row>`select id, name from staff where school_id = ${input.schoolId} and left_on is null`).map((row) => [String(row.id), String(row.name)]));
  const seen = new Set<number>();
  const rows = input.rows.filter((row) => row.subject.trim()).map((row) => {
    if (!Number.isInteger(row.period) || row.period < 1 || row.period > 12 || seen.has(row.period)) throw new Error("Each period can be written once.");
    seen.add(row.period);
    if (row.staffId && !names.has(row.staffId)) throw new Error("That teacher is not on this school's staff list.");
    const time = (value: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : "");
    return { period: row.period, subject: text(row.subject, 60), staff: row.staffId, teacher: names.get(row.staffId) ?? "", from: time(row.from), to: time(row.to) };
  });
  const busy = (await sql.query<Row>(
    `select t.class_label, t.period_no, t.teacher_name, t.weekday from timetable_slots t
     join jsonb_to_recordset($3::jsonb) as x(period int, staff text) on x.period = t.period_no and x.staff = t.staff_id and x.staff <> ''
     where t.school_id = $1 and t.class_label <> $2 and (t.weekday is null or t.weekday in (select value::int from jsonb_array_elements_text($4::jsonb))) limit 1`,
    [input.schoolId, label, JSON.stringify(rows), JSON.stringify(days)],
  ))[0];
  if (busy) throw new Error(`${busy.teacher_name} is already in class ${busy.class_label} in period ${busy.period_no}. Pick another teacher.`);
  // Older rows had no day and meant every day. Give them their six days before one day is changed.
  await sql.query(
    `insert into timetable_slots (id, school_id, owner_user_id, class_label, period_no, subject, teacher_name, weekday, starts_at, ends_at, staff_id)
     select gen_random_uuid()::text, school_id, owner_user_id, class_label, period_no, subject, teacher_name, d, starts_at, ends_at, staff_id from timetable_slots, generate_series(1, 6) d
     where school_id = $1 and class_label = $2 and weekday is null`, [input.schoolId, label]);
  await sql`delete from timetable_slots where school_id = ${input.schoolId} and class_label = ${label} and weekday is null`;
  await sql.query("delete from timetable_slots where school_id = $1 and class_label = $2 and weekday in (select value::int from jsonb_array_elements_text($3::jsonb))", [input.schoolId, label, JSON.stringify(days)]);
  if (rows.length) await sql.query(
    `insert into timetable_slots (id, school_id, owner_user_id, class_label, period_no, subject, teacher_name, weekday, starts_at, ends_at, staff_id)
     select gen_random_uuid()::text, $1, $2, $3, x.period, x.subject, x.teacher, d.value::int, x."from", x."to", nullif(x.staff, '')
     from jsonb_to_recordset($4::jsonb) as x(period int, subject text, teacher text, staff text, "from" text, "to" text), jsonb_array_elements_text($5::jsonb) d`,
    [input.schoolId, String(school.owner_user_id), label, JSON.stringify(rows), JSON.stringify(days)],
  );
  await log(sql, userId, input.schoolId, "timetable.save", `${label}: ${days.join(",")}`);
  return { ok: true as const, periods: rows.length };
}

type AutoPlan = { schoolId: string; periods: number; start: string; minutes: number; breakAfter: number; breakMinutes: number; seed: number; save: boolean };

/** A week for every class at once. The draft shows first; saving makes the very same week again from its seed. */
export async function autoTimetable(userId: string, input: AutoPlan) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const { makeWeek, periodTimes } = await import("./autotable");
  const { classSort } = await import("./power");
  const { subjectList } = await import("./classwork.server");
  if (!(Number.isInteger(input.periods) && input.periods >= 2 && input.periods <= 10)) throw new Error("A day can have 2 to 10 periods.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.start) || !(input.minutes >= 15 && input.minutes <= 90) || !(input.breakMinutes >= 0 && input.breakMinutes <= 90)) throw new Error("Check the times of the periods.");
  const lists = await subjectList(userId, input.schoolId);
  const classes = Object.keys(lists).sort(classSort).map((label) => ({ label, subjects: lists[label]! }));
  if (!classes.length) throw new Error("Add students first. Their classes show here.");
  const staff = await sql<Row>`select id, name, subjects, assigned_classes from staff where school_id = ${input.schoolId} and left_on is null and role_title <> ${"Driver"}`;
  if (!staff.length) throw new Error("Add the teachers and their subjects under Staff first.");
  const names = new Map(staff.map((row) => [String(row.id), String(row.name)]));
  const made = makeWeek(classes, staff.map((row) => ({ id: String(row.id), subjects: String(row.subjects ?? ""), classes: String(row.assigned_classes ?? "*") })), input.periods, input.seed);
  const times = periodTimes(input.start, Math.round(input.minutes), Math.round(input.breakAfter), Math.round(input.breakMinutes), input.periods);
  if (input.save) {
    const rows = made.lessons.map((row) => ({ c: row.classLabel, d: row.weekday, p: row.period, s: row.subject, f: row.staffId, t: names.get(row.staffId) ?? "", a: times[row.period - 1]!.from, b: times[row.period - 1]!.to }));
    // One statement, so a school is never left with half a timetable.
    await sql.query(
      `with gone as (delete from timetable_slots where school_id = $1 and class_label in (select jsonb_array_elements_text($4::jsonb)))
       insert into timetable_slots (id, school_id, owner_user_id, class_label, period_no, subject, teacher_name, weekday, starts_at, ends_at, staff_id)
       select gen_random_uuid()::text, $1, $2, x.c, x.p, x.s, x.t, x.d, x.a, x.b, nullif(x.f, '') from jsonb_to_recordset($3::jsonb) as x(c text, d int, p int, s text, f text, t text, a text, b text)`,
      [input.schoolId, String(school.owner_user_id), JSON.stringify(rows), JSON.stringify(classes.map((row) => row.label))]);
    await log(sql, userId, input.schoolId, "timetable.auto", `${classes.length} classes, ${rows.length} periods`);
  }
  return { times, all: made.lessons.length, noTeacher: made.noTeacher, missing: made.missing, lessons: made.lessons.map((row) => ({ ...row, teacher: names.get(row.staffId) ?? "" })) };
}

/* ---------- Marks ---------- */

export async function saveMarks(userId: string, input: { schoolId: string; examId: string; tell: boolean; rows: { learnerId: string; marks: number }[] }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId, { write: true });
  const exam = (await sql<Row>`select title, subject, class_label, max_marks from assessments where id = ${input.examId} and school_id = ${input.schoolId}`)[0];
  if (!exam || !sees(String(exam.class_label))) throw new Error("This test is not in your classes.");
  const most = count(exam.max_marks);
  if (input.rows.some((row) => !Number.isInteger(row.marks) || row.marks < 0 || row.marks > most)) throw new Error(`Marks must be a whole number from 0 to ${most}.`);
  const saved = await sql.query(
    `insert into assessment_scores (id, assessment_id, learner_id, school_id, owner_user_id, marks)
     select gen_random_uuid()::text, $1, l.id, $2, $3, x.marks from jsonb_to_recordset($4::jsonb) as x("learnerId" text, marks int)
     join learners l on l.id = x."learnerId" and l.school_id = $2 and l.class_label = $5
     on conflict (assessment_id, learner_id) do update set marks = excluded.marks returning id`,
    [input.examId, input.schoolId, String(school.owner_user_id), JSON.stringify(input.rows), String(exam.class_label)],
  );
  await log(sql, userId, input.schoolId, "marks.save", `${exam.title}: ${saved.length}`);
  if (input.tell && saved.length) await tellFamilies(sql, input.schoolId, { classLabel: String(exam.class_label) }, "Marks", `${exam.subject}, ${exam.title}: marks are ready.`);
  return { saved: saved.length };
}

export async function removeTest(userId: string, input: { schoolId: string; examId: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const exam = (await sql<Row>`select title, class_label from assessments where id = ${input.examId} and school_id = ${input.schoolId}`)[0];
  if (!exam || !sees(String(exam.class_label))) throw new Error("This test is not in your classes.");
  await sql`delete from assessment_scores where assessment_id = ${input.examId} and school_id = ${input.schoolId}`;
  await sql`delete from assessments where id = ${input.examId} and school_id = ${input.schoolId}`;
  await log(sql, userId, input.schoolId, "marks.remove", String(exam.title));
  return { ok: true as const };
}

/* ---------- Staff, leave and pay ---------- */

export async function staffDesk(userId: string, input: { schoolId: string; month: string }) {
  const { sql } = await officeOf(userId, input.schoolId);
  if (!isMonth(input.month)) throw new Error("Choose a month.");
  const first = `${input.month}-01`;
  const [rows, leaves] = await Promise.all([
    sql.query<Row>(
      `select s.id, s.name, s.role_title, s.subjects, s.assigned_classes, s.login_id, s.phone, s.joined_on::text as joined, s.left_on::text as gone, s.monthly_paise,
         (select status from staff_attendance a where a.staff_id = s.id and a.school_id = s.school_id and a.day = current_date limit 1) as today,
         (select count(*)::int from staff_attendance a where a.staff_id = s.id and a.school_id = s.school_id and a.status = 'present' and a.day >= $2::date and a.day < $2::date + interval '1 month') as came,
         (select count(*)::int from staff_attendance a where a.staff_id = s.id and a.school_id = s.school_id and a.status = 'absent' and a.day >= $2::date and a.day < $2::date + interval '1 month') as away,
         (select count(*)::int from staff_attendance a where a.staff_id = s.id and a.school_id = s.school_id and a.status = 'absent' and a.day >= $2::date and a.day < $2::date + interval '1 month'
            and not exists (select 1 from leave_requests r where r.staff_id = s.id and r.school_id = s.school_id and r.status = 'approved' and a.day between r.from_day and r.to_day)) as unpaid,
         p.id as slip_id, p.gross_paise, p.amount_paise, p.status as slip_status, p.cut_note, p.paid_on::text as paid_on, p.method
       from staff s left join salary_slips p on p.staff_id = s.id and p.school_id = s.school_id and p.month = $3
       where s.school_id = $1 and (s.left_on is null or s.left_on >= $2::date) order by s.name`,
      [input.schoolId, first, input.month],
    ),
    sql<Row>`
      select r.id, r.from_day::text as a, r.to_day::text as b, r.reason, r.status, s.name from leave_requests r join staff s on s.id = r.staff_id
      where r.school_id = ${input.schoolId} order by (r.status = ${"pending"}) desc, r.from_day desc limit 60
    `,
  ]);
  return {
    staff: rows.map((row) => ({
      id: String(row.id), name: String(row.name), role: String(row.role_title), subjects: row.role_title === "Driver" ? "" : String(row.subjects), classes: String(row.assigned_classes), loginId: String(row.login_id ?? ""), phone: String(row.phone ?? ""),
      joined: day(row.joined ?? ""), left: day(row.gone ?? ""), monthlyPaise: count(row.monthly_paise), today: String(row.today ?? ""), came: count(row.came), away: count(row.away), unpaid: count(row.unpaid),
      slip: row.slip_id ? { id: String(row.slip_id), grossPaise: count(row.gross_paise), netPaise: count(row.amount_paise), status: String(row.slip_status), note: String(row.cut_note ?? ""), paidOn: day(row.paid_on ?? ""), method: String(row.method ?? "") } : null,
    })),
    leaves: leaves.map((row) => ({ id: String(row.id), name: String(row.name), from: day(row.a), to: day(row.b), reason: String(row.reason), status: String(row.status) })),
  };
}

export async function saveStaff(userId: string, input: { schoolId: string; staffId: string; name: string; role: string; subjects: string; classes: string[]; phone: string; joined: string; monthly: number }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const name = text(input.name, 80);
  if (name.length < 2) throw new Error("Write the name.");
  const phone = input.phone.replace(/\D/g, "").slice(-10);
  if (input.phone.trim() && phone.length !== 10) throw new Error("Write a 10-digit mobile, or leave it empty.");
  if (input.joined && !isDay(input.joined)) throw new Error("Pick the joining date.");
  const pay = Math.round(input.monthly * 100);
  if (!Number.isFinite(pay) || pay < 0 || pay > 100_000_000) throw new Error("Write the monthly pay in rupees.");
  const classes = input.classes.map((item) => text(item, 20).replaceAll(",", "")).filter(Boolean).join(",") || "*";
  const joined = input.joined || null;
  if (input.staffId) {
    // A driver's subjects column holds the bus route, so it is left alone.
    const done = await sql`
      update staff set name = ${name}, role_title = case when role_title = ${"Driver"} then role_title else ${text(input.role, 60) || "Teacher"} end,
        subjects = case when role_title = ${"Driver"} then subjects else ${text(input.subjects, 120)} end,
        assigned_classes = case when role_title = ${"Driver"} then assigned_classes else ${classes} end, phone = ${phone}, joined_on = ${joined}, monthly_paise = ${pay}
      where id = ${input.staffId} and school_id = ${input.schoolId} returning id
    `;
    if (!done[0]) throw new Error("This person is not on the staff list.");
  } else {
    await sql`
      insert into staff (id, school_id, owner_user_id, name, role_title, subjects, assigned_classes, phone, joined_on, monthly_paise)
      values (${uid()}, ${input.schoolId}, ${String(school.owner_user_id)}, ${name}, ${text(input.role, 60) || "Staff"}, ${text(input.subjects, 120)}, ${"none"}, ${phone}, ${joined}, ${pay})
    `;
  }
  await log(sql, userId, input.schoolId, "staff.save", name);
  return { ok: true as const };
}

export async function makeSlips(userId: string, input: { schoolId: string; month: string; rows: { staffId: string; cut: number; note: string }[] }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  if (!isMonth(input.month)) throw new Error("Choose a month.");
  const rows = input.rows.map((row) => ({ staff: row.staffId, cut: Math.round(row.cut * 100), note: text(row.note, 160) }));
  if (rows.some((row) => !Number.isFinite(row.cut) || row.cut < 0)) throw new Error("A cut must be 0 or more rupees.");
  const label = new Date(`${input.month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  const made = await sql.query(
    `insert into salary_slips (id, school_id, owner_user_id, staff_id, month_label, month, gross_paise, amount_paise, cut_note, status)
     select gen_random_uuid()::text, $1, $2, s.id, $3, $4, s.monthly_paise, greatest(0, s.monthly_paise - x.cut), x.note, 'draft'
     from jsonb_to_recordset($5::jsonb) as x(staff text, cut int, note text) join staff s on s.id = x.staff and s.school_id = $1 and s.monthly_paise > 0
     on conflict (school_id, staff_id, month) where month is not null do update set gross_paise = excluded.gross_paise, amount_paise = excluded.amount_paise, cut_note = excluded.cut_note
       where salary_slips.status <> 'paid' returning id`,
    [input.schoolId, String(school.owner_user_id), label, input.month, JSON.stringify(rows)],
  );
  await log(sql, userId, input.schoolId, "salary.make", `${label}: ${made.length}`);
  return { made: made.length };
}

/** Records pay the school gave by itself, and puts it in the cash book once. The app does not move money. */
export async function paySlip(userId: string, input: { schoolId: string; slipId: string; method: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const done = (await sql<Row>`
    with paid as (
      update salary_slips set status = ${"paid"}, paid_on = current_date, method = ${text(input.method, 20)} where id = ${input.slipId} and school_id = ${input.schoolId} and status <> ${"paid"} returning staff_id, amount_paise, month_label
    ), booked as (
      insert into expenses (id, school_id, owner_user_id, category, amount_paise, note, spent_on)
      select ${uid()}, ${input.schoolId}, ${String(school.owner_user_id)}, ${"Salary"}, p.amount_paise, s.name || ', ' || p.month_label, current_date from paid p join staff s on s.id = p.staff_id where p.amount_paise > 0
    ) select staff_id, month_label from paid
  `)[0];
  if (!done) throw new Error("This slip is already paid.");
  await log(sql, userId, input.schoolId, "salary.pay", `${done.month_label} ${done.staff_id}`);
  return { ok: true as const };
}

async function askLeave(sql: Sql, school: Row, staffId: string, from: string, to: string, reason: string, status: string) {
  if (!isDay(from) || !isDay(to) || to < from) throw new Error("Pick the first and the last day.");
  if ((Date.parse(to) - Date.parse(from)) / 864e5 > 180) throw new Error("One leave can be up to 180 days.");
  if (text(reason, 300).length < 3) throw new Error("Write the reason.");
  await sql`insert into leave_requests (id, school_id, owner_user_id, staff_id, from_day, to_day, reason, status) values (${uid()}, ${String(school.id)}, ${String(school.owner_user_id)}, ${staffId}, ${from}, ${to}, ${text(reason, 300)}, ${status})`;
}

/** The office writes a leave for someone, already approved. */
export async function giveLeave(userId: string, input: { schoolId: string; staffId: string; from: string; to: string; reason: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const row = (await sql`select id from staff where id = ${input.staffId} and school_id = ${input.schoolId} and left_on is null`)[0];
  if (!row) throw new Error("Choose a staff member.");
  await askLeave(sql, school, input.staffId, input.from, input.to, input.reason, "approved");
  return { ok: true as const };
}

export async function decideStaffLeave(userId: string, input: { schoolId: string; leaveId: string; yes: boolean }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const row = (await sql<Row>`
    update leave_requests set status = ${input.yes ? "approved" : "rejected"} where id = ${input.leaveId} and school_id = ${input.schoolId} and status = ${"pending"} returning staff_id, from_day::text as a, to_day::text as b
  `)[0];
  if (!row) throw new Error("This leave was already decided.");
  const person = (await sql<{ user_id: string | null }>`select user_id from staff where id = ${String(row.staff_id)}`)[0]?.user_id;
  if (person) await sql`insert into notifications (id, user_id, school_id, title, body) values (${uid()}, ${person}, ${input.schoolId}, ${"Your leave"}, ${`${day(row.a)} to ${day(row.b)}: ${input.yes ? "approved" : "not approved"}`})`;
  return { ok: true as const };
}

/** A teacher's own week, leave and paid slips. Nobody else's pay is ever read here. */
export async function myWork(userId: string, schoolId: string) {
  const { sql } = await staffOf(userId, schoolId);
  const me = (await sql<Row>`select id, name from staff where school_id = ${schoolId} and user_id = ${userId} and left_on is null`)[0];
  if (!me) return { name: "", slots: [], cover: [], leaves: [], slips: [] };
  const [slots, cover, leaves, slips] = await Promise.all([
    sql<Row>`
      select class_label, weekday, period_no, subject, starts_at, ends_at from timetable_slots
      where school_id = ${schoolId} and (staff_id = ${String(me.id)} or (staff_id is null and teacher_name = ${String(me.name)})) order by period_no
    `,
    sql<Row>`select class_label, period_no, subject from substitutions where school_id = ${schoolId} and day = current_date and lower(substitute_name) = lower(${String(me.name)}) order by period_no`,
    sql<Row>`select id, from_day::text as a, to_day::text as b, reason, status from leave_requests where school_id = ${schoolId} and staff_id = ${String(me.id)} order by from_day desc limit 20`,
    sql<Row>`select id, month_label, gross_paise, amount_paise, cut_note, paid_on::text as paid_on, method from salary_slips where school_id = ${schoolId} and staff_id = ${String(me.id)} and status = ${"paid"} order by paid_on desc nulls last limit 12`,
  ]);
  return {
    name: String(me.name),
    slots: slots.map((row) => ({ classLabel: String(row.class_label), weekday: row.weekday == null ? 0 : count(row.weekday), period: count(row.period_no), subject: String(row.subject), from: String(row.starts_at), to: String(row.ends_at) })),
    cover: cover.map((row) => ({ classLabel: String(row.class_label), period: count(row.period_no), subject: String(row.subject ?? "") })),
    leaves: leaves.map((row) => ({ id: String(row.id), from: day(row.a), to: day(row.b), reason: String(row.reason), status: String(row.status) })),
    slips: slips.map((row) => ({ id: String(row.id), month: String(row.month_label), grossPaise: count(row.gross_paise ?? row.amount_paise), netPaise: count(row.amount_paise), note: String(row.cut_note ?? ""), paidOn: day(row.paid_on ?? ""), method: String(row.method ?? "") })),
  };
}

export async function askMyLeave(userId: string, input: { schoolId: string; from: string; to: string; reason: string }) {
  const { sql, school } = await staffOf(userId, input.schoolId, { write: true });
  const me = (await sql<Row>`select id, name from staff where school_id = ${input.schoolId} and user_id = ${userId} and left_on is null`)[0];
  if (!me) throw new Error("This login is not on the staff list.");
  await askLeave(sql, school, String(me.id), input.from, input.to, input.reason, "pending");
  await tellStaff(sql, input.schoolId, null, "Staff leave", `${me.name}: ${input.from} to ${input.to}`);
  return { ok: true as const };
}

/* ---------- Library, hostel, stock, spending, visitors ---------- */

export async function stores(userId: string, input: { schoolId: string; month: string }) {
  const { sql } = await officeOf(userId, input.schoolId);
  if (!isMonth(input.month)) throw new Error("Choose a month.");
  const id = input.schoolId;
  const first = `${input.month}-01`;
  const [books, loans, rooms, beds, items, moves, spent, visitors] = await Promise.all([
    sql<Row>`select b.id, b.title, b.author, b.copies, l.name as old_holder from library_books b left join learners l on l.id = b.issued_to where b.school_id = ${id} order by b.title limit 1000`,
    sql<Row>`select n.id, n.due_on::text as due, (n.due_on < current_date) as late, b.title, l.name, l.class_label, l.guardian_phone from library_loans n join library_books b on b.id = n.book_id join learners l on l.id = n.learner_id where n.school_id = ${id} and n.returned_on is null order by n.due_on limit 300`,
    sql<Row>`select id, room_no, capacity from hostel_rooms where school_id = ${id} order by room_no`,
    sql<Row>`select b.learner_id, b.room_id, b.since::text as since, l.name, l.class_label from hostel_beds b join learners l on l.id = b.learner_id where b.school_id = ${id} order by l.name`,
    sql<Row>`select id, name, qty, unit, reorder_at from inventory_items where school_id = ${id} order by name`,
    sql<Row>`select m.change, m.note, m.created_at::text as at, i.name from stock_moves m join inventory_items i on i.id = m.item_id where m.school_id = ${id} order by m.created_at desc limit 12`,
    sql<Row>`select id, category, amount_paise, note, spent_on::text as spent_on from expenses where school_id = ${id} and spent_on >= ${first}::date and spent_on < ${first}::date + interval '1 month' order by spent_on desc, id limit 300`,
    sql<Row>`select id, name, phone, purpose, meets, came_at::text as came, left_at::text as gone from visitors where school_id = ${id} and (left_at is null or came_at > now() - interval '2 days') order by (left_at is null) desc, came_at desc limit 40`,
  ]);
  return {
    books: books.map((row) => ({ id: String(row.id), title: String(row.title), author: String(row.author ?? ""), copies: count(row.copies), oldHolder: String(row.old_holder ?? "") })),
    loans: loans.map((row) => ({ id: String(row.id), title: String(row.title), name: String(row.name), classLabel: String(row.class_label), phone: String(row.guardian_phone ?? ""), due: day(row.due), late: row.late === true })),
    rooms: rooms.map((row) => ({ id: String(row.id), no: String(row.room_no), beds: count(row.capacity), kids: beds.filter((bed) => bed.room_id === row.id).map((bed) => ({ id: String(bed.learner_id), name: String(bed.name), classLabel: String(bed.class_label), since: day(bed.since) })) })),
    items: items.map((row) => ({ id: String(row.id), name: String(row.name), qty: count(row.qty), unit: String(row.unit), low: count(row.qty) <= count(row.reorder_at), reorderAt: count(row.reorder_at) })),
    moves: moves.map((row) => ({ name: String(row.name), change: count(row.change), note: String(row.note), at: day(row.at) })),
    spent: spent.map((row) => ({ id: String(row.id), category: String(row.category), amountPaise: count(row.amount_paise), note: String(row.note ?? ""), on: day(row.spent_on) })),
    visitors: visitors.map((row) => ({ id: String(row.id), name: String(row.name), phone: String(row.phone), purpose: String(row.purpose), meets: String(row.meets), came: String(row.came), gone: String(row.gone ?? "") })),
  };
}

export async function addSpend(userId: string, input: { schoolId: string; category: string; rupees: number; note: string; on: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  if (!text(input.category, 60)) throw new Error("Write what the money was for.");
  if (!isDay(input.on)) throw new Error("Pick the date.");
  await sql`insert into expenses (id, school_id, owner_user_id, category, amount_paise, note, spent_on) values (${uid()}, ${input.schoolId}, ${String(school.owner_user_id)}, ${text(input.category, 60)}, ${paiseOf(input.rupees)}, ${text(input.note, 200)}, ${input.on})`;
  return { ok: true as const };
}

export async function removeSpend(userId: string, input: { schoolId: string; id: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const row = (await sql<Row>`delete from expenses where id = ${input.id} and school_id = ${input.schoolId} and category <> ${"Salary"} returning category, amount_paise`)[0];
  if (!row) throw new Error("A salary entry stays in the cash book.");
  await log(sql, userId, input.schoolId, "expense.remove", `${row.category} ${count(row.amount_paise) / 100}`);
  return { ok: true as const };
}

export async function saveRoom(userId: string, input: { schoolId: string; no: string; beds: number }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const no = text(input.no, 20);
  if (!no || !Number.isInteger(input.beds) || input.beds < 1 || input.beds > 100) throw new Error("Write the room and how many beds it has.");
  const same = await sql`select id from hostel_rooms where school_id = ${input.schoolId} and lower(room_no) = lower(${no})`;
  if (same[0]) throw new Error("This room is already on the list.");
  await sql`update schools set hostel_enabled = true where id = ${input.schoolId}`;
  await sql`insert into hostel_rooms (id, school_id, owner_user_id, room_no, capacity, occupied) values (${uid()}, ${input.schoolId}, ${String(school.owner_user_id)}, ${no}, ${input.beds}, 0)`;
  return { ok: true as const };
}

/** An empty roomId takes the bed back. A full room refuses. */
export async function giveBed(userId: string, input: { schoolId: string; learnerId: string; roomId: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  if (input.roomId) {
    const done = await sql.query(
      `insert into hostel_beds (learner_id, school_id, room_id) select l.id, $1, r.id from learners l, hostel_rooms r
       where l.id = $2 and l.school_id = $1 and r.id = $3 and r.school_id = $1 and (select count(*) from hostel_beds b where b.room_id = r.id and b.learner_id <> l.id) < r.capacity
       on conflict (learner_id) do update set room_id = excluded.room_id, since = current_date returning learner_id`, [input.schoolId, input.learnerId, input.roomId]);
    if (!done[0]) throw new Error("This room is full.");
  } else await sql`delete from hostel_beds where learner_id = ${input.learnerId} and school_id = ${input.schoolId}`;
  await sql`update hostel_rooms r set occupied = (select count(*)::int from hostel_beds b where b.room_id = r.id) where r.school_id = ${input.schoolId}`;
  return { ok: true as const };
}

export async function addItem(userId: string, input: { schoolId: string; name: string; qty: number; unit: string; reorderAt: number }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const name = text(input.name, 80);
  if (!name || ![input.qty, input.reorderAt].every((value) => Number.isInteger(value) && value >= 0 && value < 1_000_000)) throw new Error("Write the item and a whole number.");
  await sql`insert into inventory_items (id, school_id, owner_user_id, name, qty, unit, reorder_at) values (${uid()}, ${input.schoolId}, ${String(school.owner_user_id)}, ${name}, ${input.qty}, ${text(input.unit, 20) || "nos"}, ${input.reorderAt})`;
  return { ok: true as const };
}

export async function moveStock(userId: string, input: { schoolId: string; itemId: string; change: number; note: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  if (!Number.isInteger(input.change) || !input.change || Math.abs(input.change) > 1_000_000) throw new Error("Write a whole number.");
  const done = await sql`update inventory_items set qty = qty + ${input.change} where id = ${input.itemId} and school_id = ${input.schoolId} and qty + ${input.change} >= 0 returning id`;
  if (!done[0]) throw new Error("There is not that much in stock.");
  await sql`insert into stock_moves (id, school_id, item_id, change, note) values (${uid()}, ${input.schoolId}, ${input.itemId}, ${input.change}, ${text(input.note, 120)})`;
  return { ok: true as const };
}

export async function visitor(userId: string, input: { schoolId: string; id: string; name: string; phone: string; purpose: string; meets: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  if (input.id) {
    await sql`update visitors set left_at = now() where id = ${input.id} and school_id = ${input.schoolId} and left_at is null`;
    return { ok: true as const };
  }
  if (text(input.name, 80).length < 2) throw new Error("Write the visitor's name.");
  await sql`insert into visitors (id, school_id, name, phone, purpose, meets) values (${uid()}, ${input.schoolId}, ${text(input.name, 80)}, ${input.phone.replace(/\D/g, "").slice(-10)}, ${text(input.purpose, 120)}, ${text(input.meets, 80)})`;
  return { ok: true as const };
}

/* ---------- Part payment and concession ---------- */

/** Splits off what was paid as its own receipt. The rest stays due under the same name and date. */
export async function partPay(userId: string, input: { schoolId: string; invoiceId: string; rupees: number; method: string; reference: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const paise = paiseOf(input.rupees);
  const receipt = `R-${uid().slice(0, 8).toUpperCase()}`;
  const row = (await sql.query<Row>(
    `with rest as (
       update fee_invoices set amount_paise = amount_paise - $3 where id = $1 and school_id = $2 and status <> 'paid' and amount_paise > $3 returning id, school_id, owner_user_id, learner_id, title, amount_paise, due_on
     ) insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status, method, reference_no, receipt_no, paid_on, due_on, part_of)
       select gen_random_uuid()::text, school_id, owner_user_id, learner_id, title || ' (part)', $3, 'paid', $4, nullif($5, ''), $6, current_date, due_on, id from rest
       returning id, learner_id, title, (select amount_paise from rest) as left_paise`,
    [input.invoiceId, input.schoolId, paise, text(input.method, 20) || "Cash", text(input.reference, 60), receipt],
  ))[0];
  if (!row) throw new Error("A part payment must be less than the fee that is due.");
  await log(sql, userId, input.schoolId, "fee.part", receipt);
  await tellFamilies(sql, input.schoolId, { learnerId: String(row.learner_id) }, "Fee received", `${row.title}: Rs ${paise / 100}. Still due: Rs ${count(row.left_paise) / 100}.`);
  await (await import("./whatsapp.server")).waReceipt(input.schoolId, String(row.id));
  return { invoiceId: String(row.id), leftPaise: count(row.left_paise) };
}

export async function concession(userId: string, input: { schoolId: string; invoiceId: string; rupees: number; reason: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const paise = paiseOf(input.rupees);
  const reason = text(input.reason, 120);
  if (reason.length < 3) throw new Error("Write the reason for the concession.");
  const row = (await sql<Row>`update fee_invoices set amount_paise = amount_paise - ${paise} where id = ${input.invoiceId} and school_id = ${input.schoolId} and status <> ${"paid"} and amount_paise > ${paise} returning learner_id, title, amount_paise`)[0];
  if (!row) throw new Error("A concession must be less than the fee that is due.");
  await sql`insert into fee_concessions (id, school_id, learner_id, title, amount_paise) values (${uid()}, ${input.schoolId}, ${String(row.learner_id)}, ${`${row.title}: ${reason}`.slice(0, 200)}, ${paise})`;
  await log(sql, userId, input.schoolId, "fee.concession", `${row.title}: ${paise / 100}, ${reason}`);
  return { leftPaise: count(row.amount_paise) };
}

/* ---------- Reports ---------- */

export async function monthRegister(userId: string, input: { schoolId: string; classLabel: string; month: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId);
  if (!isMonth(input.month)) throw new Error("Choose a month.");
  if (!sees(input.classLabel)) throw new Error("This class is not one of yours.");
  const first = `${input.month}-01`;
  const kids = await sql.query<Row>(
    `select l.id, l.name, l.section, l.roll_no, (select jsonb_object_agg(extract(day from a.day)::int, left(a.status, 1)) from attendance_marks a where a.learner_id = l.id and a.day >= $3::date and a.day < $3::date + interval '1 month') as marks
     from learners l where l.school_id = $1 and l.class_label = $2 order by l.section, nullif(regexp_replace(l.roll_no, '\\D', '', 'g'), '')::numeric nulls last, l.name`,
    [input.schoolId, input.classLabel, first],
  );
  const [year, month] = input.month.split("-").map(Number) as [number, number];
  return {
    days: new Date(Date.UTC(year, month, 0)).getUTCDate(),
    rows: kids.map((row) => {
      const marks = (typeof row.marks === "string" ? JSON.parse(row.marks) : row.marks ?? {}) as Record<string, string>;
      const all = Object.values(marks);
      return { id: String(row.id), name: String(row.name), rollNo: String(row.roll_no ?? ""), section: String(row.section ?? ""), marks, came: all.filter((mark) => mark !== "a").length, away: all.filter((mark) => mark === "a").length };
    }),
  };
}

export async function moneyReport(userId: string, input: { schoolId: string; from: string; to: string }) {
  const { sql } = await officeOf(userId, input.schoolId);
  if (!isDay(input.from) || !isDay(input.to) || input.to < input.from) throw new Error("Pick the first and the last date.");
  const args = [input.schoolId, input.from, input.to];
  const [paid, spent, dues, given] = await Promise.all([
    sql.query<Row>(`select f.paid_on::text as d, f.receipt_no, f.title, f.method, f.amount_paise, l.name, l.class_label from fee_invoices f join learners l on l.id = f.learner_id where f.school_id = $1 and f.status = 'paid' and f.paid_on between $2::date and $3::date order by f.paid_on, f.receipt_no`, args),
    sql.query<Row>("select spent_on::text as d, category, note, amount_paise from expenses where school_id = $1 and spent_on between $2::date and $3::date order by spent_on", args),
    sql.query<Row>("select l.class_label, count(distinct l.id)::int as kids, sum(f.amount_paise)::bigint as total from fee_invoices f join learners l on l.id = f.learner_id where f.school_id = $1 and f.status <> 'paid' group by l.class_label", [input.schoolId]),
    sql.query<Row>("select coalesce(sum(amount_paise), 0)::bigint as total from fee_concessions where school_id = $1 and created_at::date between $2::date and $3::date", args),
  ]);
  return {
    paid: paid.map((row) => ({ on: day(row.d), receiptNo: String(row.receipt_no ?? ""), title: String(row.title), method: String(row.method ?? "Cash"), amountPaise: count(row.amount_paise), name: String(row.name), classLabel: String(row.class_label) })),
    spent: spent.map((row) => ({ on: day(row.d), category: String(row.category), note: String(row.note ?? ""), amountPaise: count(row.amount_paise) })),
    dues: dues.map((row) => ({ classLabel: String(row.class_label), kids: count(row.kids), totalPaise: count(row.total) })),
    concessionPaise: count(given[0]?.total),
  };
}

export async function strength(userId: string, schoolId: string) {
  const { sql } = await officeOf(userId, schoolId);
  const rows = await sql<Row>`
    select class_label, section, count(*)::int as n, count(*) filter (where lower(gender) in ('girl', 'female', 'f'))::int as girls, count(*) filter (where lower(gender) in ('boy', 'male', 'm'))::int as boys,
      count(*) filter (where guardian_user_id is not null)::int as linked
    from learners where school_id = ${schoolId} group by class_label, section
  `;
  return rows.map((row) => ({ classLabel: String(row.class_label), section: String(row.section ?? ""), total: count(row.n), girls: count(row.girls), boys: count(row.boys), linked: count(row.linked) }));
}

/* ---------- Full backup ---------- */

/** Every register a school owns, with the children who left. Logins, codes, keys, push addresses, receipt links and files are never listed here. */
const TABLES = [
  "learners", "learner_gov", "staff", "attendance_marks", "staff_attendance", "fee_invoices", "fee_concessions", "payment_claims", "expenses", "salary_slips", "leave_requests", "leave_notes",
  "homework", "homework_submissions", "assessments", "assessment_scores", "exam_days", "question_papers", "omr_tests", "omr_sheets", "school_sites", "notices", "messages", "timetable_slots", "substitutions", "library_books", "library_loans",
  "bus_routes", "bus_stops", "hostel_rooms", "hostel_beds", "inventory_items", "stock_moves", "visitors", "certificates", "school_events", "calendar_items", "incidents", "batches", "batch_members", "promotion_log",
  "enquiries", "admission_applications", "class_subjects", "syllabus_items", "doubts", "school_reports",
] as const;
const PAGE = 2000;

export async function backupTables(userId: string, schoolId: string) {
  const { school } = await officeOf(userId, schoolId);
  return { schoolName: String(school.name), tables: [...TABLES] };
}

export async function backupPart(userId: string, input: { schoolId: string; table: string; offset: number }) {
  const { sql } = await officeOf(userId, input.schoolId);
  const table = TABLES.find((name) => name === input.table);
  if (!table) throw new Error("This table is not part of the backup.");
  const offset = Math.max(0, Math.round(input.offset) || 0);
  const from = table === "batch_members" ? "batch_members t join batches b on b.id = t.batch_id and b.school_id = $1" : `${table === "learners" ? "learners_all" : table} t where t.school_id = $1`;
  const drop = "- 'owner_user_id' - 'attachment_data' - 'guardian_user_id' - 'linked_user_id' - 'user_id' - 'must_change_password'";
  const rows = await sql.query<{ row: unknown }>(`select (to_jsonb(t) ${drop})::text as row from ${from} order by t.ctid limit ${PAGE + 1} offset ${offset}`, [input.schoolId]);
  if (table === "learners" && !offset) await log(sql, userId, input.schoolId, "backup", "full");
  return { rows: rows.slice(0, PAGE).map((row) => String(row.row)), next: rows.length > PAGE ? offset + PAGE : 0 };
}
