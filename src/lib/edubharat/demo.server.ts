import "@tanstack/react-start/server-only";
import type { Sql } from "@/lib/db";
import { count, log, superAdmin, type Row } from "./access.server";
import { makeWeek, periodTimes } from "./autotable";
import { createCredentialUser, tempPassword } from "./credentials.server";
import { albumImage, DEMO, DEMO_ALBUM, DEMO_CLASSES, DEMO_LOCK, DEMO_PAPER, DEMO_PAPERS, DEMO_STEPS, demoPhone, demoRoster, demoStaff, drawnFace, pickOf, quarterFee, quartersOf, randomOf, topicsOf, type DemoStep, type Rand } from "./demo";
import { randomOrgCode } from "./org";
import { formatOrgCode } from "./org-code";
import type { CertificateFacts } from "./journey";
import { scoreOf } from "./omr";
import type { BoardPage, Slide, Site } from "./studio";
import { usualSubjects } from "./subjects";

const uid = () => crypto.randomUUID();
const json = (value: unknown) => JSON.stringify(value);
type Set = { sql: Sql; schoolId: string; owner: string; today: string; rand: Rand };

/** Puts many rows in one statement. Column types come from the table itself, and school_id is always this school. */
async function put(set: Set, table: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const names = Object.keys(rows[0]!);
  const cols = names.map((name) => `"${name}"`).join(", ");
  await set.sql.query(`insert into ${table} (id, school_id, ${cols}) select gen_random_uuid()::text, $1, ${names.map((name) => `r."${name}"`).join(", ")} from jsonb_populate_recordset(null::${table}, $2::jsonb) r`, [set.schoolId, json(rows)]);
}
/** The same, for the tables that also keep the school's owner. */
const own = (set: Set, table: string, rows: Record<string, unknown>[]) => put(set, table, rows.map((row) => ({ owner_user_id: set.owner, ...row })));

const shift = (day: string, by: number) => { const at = new Date(`${day}T00:00:00Z`); at.setUTCDate(at.getUTCDate() + by); return at.toISOString().slice(0, 10); };
const HOLIDAYS = ["01-26", "08-15", "10-02", "12-25"];
const SCHOOL_DAY = `extract(dow from d) <> 0 and to_char(d, 'MM-DD') not in ('${HOLIDAYS.join("','")}')`;

/** Deletes the demo school and nothing else. The flag is checked in every statement. */
async function wipe(sql: Sql) {
  for (const { id } of await sql<{ id: string }>`select id from schools where is_demo = true`) {
    const tables = (await sql<{ t: string }>`
      select c.table_name as t from information_schema.columns c join information_schema.tables b on b.table_name = c.table_name and b.table_schema = c.table_schema
      where c.table_schema = 'public' and c.column_name = 'school_id' and b.table_type = 'BASE TABLE'`).map((row) => row.t).filter((name) => /^[a-z_]+$/.test(name));
    const first = ["attendance_marks", "assessment_scores", "student_documents", "fee_invoices", "homework_submissions", "omr_sheets"];
    for (const table of first) await sql.query(`delete from ${table} where school_id = $1`, [id]);
    await sql`delete from schools where id = ${id} and is_demo = true`;
    const rest = tables.filter((name) => !first.includes(name));
    await sql.query(`with ${rest.map((name, at) => `t${at} as (delete from "${name}" where school_id = $1)`).join(", ")} select 1`, [id]);
  }
}

async function demoOf(sql: Sql): Promise<Set> {
  const school = (await sql<{ id: string; owner_user_id: string }>`select id, owner_user_id from schools where is_demo = true order by created_at desc limit 1`)[0];
  if (!school) throw new Error("Start the demo school from the first step.");
  const today = (await sql<{ d: string }>`select current_date::text as d`)[0]!.d;
  return { sql, schoolId: school.id, owner: school.owner_user_id, today, rand: randomOf(Date.now()) };
}

/* ---------- Step 1: the school and its people ---------- */

async function people(sql: Sql) {
  await wipe(sql);
  const today = (await sql<{ d: string }>`select current_date::text as d`)[0]!.d;
  const rand = randomOf(Date.now());
  const account = await createCredentialUser(sql, { name: DEMO.principal, email: DEMO.email, password: tempPassword(), role: "school" });
  const owner = account.userId;
  // The shared password is put back every time, so a visitor who changed it does not lock everyone out.
  await sql`update "account" set password = ${DEMO_LOCK} where "userId" = ${owner} and "providerId" = ${"credential"}`;
  const schoolId = uid();
  const set: Set = { sql, schoolId, owner, today, rand };
  let code: string = DEMO.orgCode;
  while ((await sql`select 1 as ok from schools where org_code = ${code}`)[0]) code = randomOrgCode();
  const slug = (await sql`select 1 as ok from schools where slug = ${DEMO.slug}`)[0] ? `${DEMO.slug}-${schoolId.slice(0, 4)}` : DEMO.slug;
  const year = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0);
  await sql`
    insert into schools (id, owner_user_id, name, branch_name, district, state_name, board_id, medium, academic_year, plan_id, status, student_cap, founding, sample, sample_ack, phone, is_live, is_demo, org_code, slug, city, primary_color, app_display_name,
      role_teacher, role_parent, role_student, driver_enabled, hostel_enabled, whatsapp_enabled, sms_enabled, recognition_no, affiliation)
    values (${schoolId}, ${owner}, ${DEMO.name}, ${"Main campus"}, ${"Jaipur"}, ${"Rajasthan"}, ${"rbse"}, ${"Hindi and English"}, ${`${year}-${String(year + 1).slice(2)}`}, ${"starter"}, ${"active"}, ${1500}, ${false}, ${false}, ${true}, ${demoPhone(0)}, ${false}, ${true}, ${code}, ${slug},
      ${"Jaipur"}, ${"#17275c"}, ${DEMO.name}, ${true}, ${true}, ${true}, ${true}, ${true}, ${false}, ${false}, ${"DEMO"}, ${"DEMO"})
  `;
  await sql.query("insert into memberships (id, user_id, school_id, role) select gen_random_uuid()::text, $1, $2, r from unnest(array['school','teacher','parent','student','driver']) r on conflict do nothing", [owner, schoolId]);

  const kids = demoRoster(rand, today).map((kid) => ({ ...kid, id: uid() }));
  await sql.query(
    `insert into learners_all (id, school_id, owner_user_id, name, class_label, section, roll_no, guardian_name, guardian_phone, guardian_user_id, linked_user_id, board_id, consent_on, sample, dob, gender, address, mother_name, previous_school)
     select x.id, $1, $2, x.name, x."classLabel", x.section, x."rollNo", x.father, x.phone, case when x.mine then $2 end, case when x.mine then $2 end, 'rbse', x.admitted, false, x.dob, case when x.girl then 'Girl' else 'Boy' end, x.address, x.mother, x.previous
     from jsonb_to_recordset($3::jsonb) as x(id text, name text, "classLabel" text, section text, "rollNo" text, father text, phone text, mine boolean, admitted date, dob text, girl boolean, address text, mother text, previous text)`,
    [schoolId, owner, json(kids.map(({ photo: _photo, ...kid }) => kid))]);
  // Government numbers are left empty on purpose: the desk then shows which children still need them.
  await sql.query(
    `insert into learner_gov (learner_id, school_id, admission_no, admission_date, social_category, minority, mother_tongue, bpl, special_needs, rte, blood_group)
     select x.id, $1, x."admissionNo", x.admitted, x.category, case when x.name like '% Khan' then 'Muslim' when x.name like '% Jain' then 'Jain' else 'None' end, 'Hindi', x.rte, x.needs, x.rte, x.blood
     from jsonb_to_recordset($2::jsonb) as x(id text, "admissionNo" text, admitted date, category text, name text, rte boolean, needs boolean, blood text)`,
    [schoolId, json(kids.map((kid) => ({ id: kid.id, admissionNo: kid.admissionNo, admitted: kid.admitted, category: rand() < 0.06 ? "" : kid.category, name: kid.name, rte: kid.rte, needs: kid.needs, blood: kid.blood })))]);
  for (let from = 0; from < kids.length; from += 500) {
    await sql.query("insert into learner_photos (learner_id, school_id, image) select x.id, $1, x.photo from jsonb_to_recordset($2::jsonb) as x(id text, photo text)", [schoolId, json(kids.slice(from, from + 500).map(({ id, photo }) => ({ id, photo })))]);
  }
  await own(set, "staff", demoStaff(rand, today).map((row) => ({ name: row.name, role_title: row.role, subjects: row.subjects, assigned_classes: row.classes, phone: row.phone, joined_on: row.joined, monthly_paise: row.pay * 100, user_id: row.mine ? owner : null, must_change_password: false })));
  const main = kids.find((kid) => kid.mine && kid.classLabel === "8")!;
  await sql`update profiles set display_name = ${DEMO.principal}, active_school_id = ${schoolId}, active_role = ${"school"}, active_learner_id = ${main.id}, must_change_password = ${false}, theme = ${"light"} where user_id = ${owner}`;
  return set;
}

/* ---------- Step 2: attendance ---------- */

/** One learner in forty is away often, so "who is absent most" has something to show. */
const REGISTER = `
  insert into attendance_marks (id, school_id, owner_user_id, learner_id, day, status)
  select gen_random_uuid()::text, $1, $2, l.id, g.d, case when r.n < l.away then 'absent' when r.n < l.away + 3 then 'late' else 'present' end
  from (select id, class_label, case when guardian_user_id is not null then 3 when h < 3 then 36 when h < 12 then 16 else 4 end as away from (select id, class_label, guardian_user_id, abs(hashtext(id)) % 100 as h from learners where school_id = $1) k) l
  cross join (select d::date as d from generate_series($3::date, $4::date, interval '1 day') d where ${SCHOOL_DAY}) g
  cross join lateral (select abs(hashtext(l.id || g.d::text)) % 100 as n) r
  where not ($5 and g.d = current_date and l.class_label = '5') on conflict (learner_id, day) do nothing`;
const STAFF_REGISTER = `
  insert into staff_attendance (id, school_id, staff_id, day, status)
  select gen_random_uuid()::text, $1, s.id, d::date, case when abs(hashtext(s.id || d::text)) % 100 < 5 then 'absent' else 'present' end
  from staff s cross join generate_series($2::date, $3::date, interval '1 day') d where s.school_id = $1 and s.left_on is null and ${SCHOOL_DAY} on conflict (school_id, staff_id, day) do nothing`;

async function attendance(set: Set) {
  const { sql, schoolId, owner, today } = set;
  for (const [from, to] of [[130, 88], [87, 44], [43, 0]] as const) await sql.query(REGISTER, [schoolId, owner, shift(today, -from), shift(today, -to), true]);
  await sql.query(STAFF_REGISTER, [schoolId, shift(today, -100), today]);
}

/** A demo that nobody opened for some days gets its missing days, and its coming lessons move forward with the calendar. */
export async function keepFresh(sql: Sql, schoolId: string) {
  const school = (await sql<Row>`select owner_user_id, (select max(day)::text from attendance_marks where school_id = ${schoolId}) as last, current_date::text as today from schools where id = ${schoolId} and is_demo = true and is_live = true`)[0];
  const last = String(school?.last ?? "");
  if (!school || !last || last >= String(school.today)) return;
  const gap = (Date.parse(String(school.today)) - Date.parse(last)) / 86_400_000;
  await sql.query(REGISTER, [schoolId, String(school.owner_user_id), shift(last, 1), String(school.today), true]);
  await sql.query(STAFF_REGISTER, [schoolId, shift(last, 1), String(school.today)]);
  // One statement, and only while the old last day still stands, so two open screens do not push the dates twice.
  await sql.query(
    `with due as (select 1 where not exists (select 1 from audit_logs where school_id = $1 and action = 'demo.fresh' and detail = $3)),
      note as (insert into audit_logs (id, user_id, school_id, action, detail) select gen_random_uuid()::text, $4, $1, 'demo.fresh', $3 from due returning 1),
      a as (update homework set due_on = due_on + $2::int where school_id = $1 and exists (select 1 from note)),
      b as (update live_classes set starts_at = starts_at + make_interval(days => $2::int) where school_id = $1 and exists (select 1 from note)),
      c as (update exam_days set day = day + $2::int where school_id = $1 and exists (select 1 from note)),
      d as (update ptm_slots set day = day + $2::int where school_id = $1 and exists (select 1 from note)),
      e as (update bus_pings set recorded_at = now() where school_id = $1) select 1`,
    [schoolId, Math.round(gap), String(school.today), String(school.owner_user_id)]);
}

/* ---------- Step 3: money ---------- */

async function fees(set: Set) {
  const { sql, schoolId, owner, today, rand } = set;
  const quarters = quartersOf(today).map((row, at, all) => ({ ...row, late: at === all.length - 1 ? 27 : at === all.length - 2 ? 7 : 2 }));
  const prices = DEMO_CLASSES.map((label) => ({ label, paise: quarterFee(label) * 100 }));
  await sql.query(
    `insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status, method, reference_no, receipt_no, paid_on, due_on)
     select gen_random_uuid()::text, $1, $2, x.id, x.title, x.paise, case when x.paid then 'paid' else 'pending' end, case when x.paid then (array['Cash','UPI','UPI','Bank','Cheque'])[1 + x.n % 5] end, case when x.paid then case when x.n % 5 = 0 then '' else 'DEMO' || lpad((x.n % 100000)::text, 5, '0') end end,
       case when x.paid then 'R-' || upper(substr(md5(x.id || x.title), 1, 8)) end, case when x.paid then least($5::date, x.due - 18 + x.n % (case when x.late >= 20 then greatest(20, $5::date - x.due + 19) else 34 end)) end, x.due
     from (select l.id, q.title, q.due, q.late, p.paise, abs(hashtext(l.id || q.title)) as n, abs(hashtext(q.title || l.id || 'p')) % 100 >= q.late and l.guardian_user_id is null as paid
       from learners l join jsonb_to_recordset($3::jsonb) as p(label text, paise int) on p.label = l.class_label cross join jsonb_to_recordset($4::jsonb) as q(title text, due date, late int) where l.school_id = $1) x`,
    [schoolId, owner, json(prices), json(quarters), today]);
  const now = quarters.at(-1)!;
  // The demo parent has paid the older quarters and owes the newest one.
  await sql.query("update fee_invoices f set status = 'paid', method = 'UPI', reference_no = 'DEMO00001', receipt_no = 'R-' || upper(substr(md5(f.id), 1, 8)), paid_on = f.due_on - 3 from learners l where l.id = f.learner_id and f.school_id = $1 and l.guardian_user_id = $2 and f.title <> $3", [schoolId, owner, now.title]);
  await sql.query(
    `insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status, method, receipt_no, paid_on, due_on)
     select gen_random_uuid()::text, $1, $2, l.id, 'Bus fee, ' || $3, 240000, case when n % 4 = 0 then 'pending' else 'paid' end, case when n % 4 <> 0 then 'Cash' end, case when n % 4 <> 0 then 'R-' || upper(substr(md5(l.id || 'bus'), 1, 8)) end, case when n % 4 <> 0 then least($4::date, $5::date + n % 30) end, $5::date
     from (select id, abs(hashtext(id || 'bus')) as n from learners where school_id = $1) l where n % 5 = 1`, [schoolId, owner, now.title.replace("Tuition fee, ", ""), today, now.due]);
  const open = await sql<Row>`select f.id, f.learner_id, f.title, f.amount_paise from fee_invoices f join learners l on l.id = f.learner_id where f.school_id = ${schoolId} and f.status = ${"pending"} and l.guardian_user_id is null order by md5(f.id) limit 30`;
  await put(set, "payment_claims", open.slice(0, 7).map((row, at) => ({ invoice_id: row.id, learner_id: row.learner_id, reference_no: `DEMO7${String(at + 1).padStart(4, "0")}`, status: "pending", created_by: owner })));
  const less = open.slice(7, 21);
  await put(set, "fee_concessions", less.map((row) => ({ learner_id: row.learner_id, title: `${row.title}: ${pickOf(rand, ["Brother or sister in school", "Merit", "Staff child", "Family hardship"])}`, amount_paise: 50_000 })));
  await sql.query("update fee_invoices set amount_paise = amount_paise - 50000 where school_id = $1 and id in (select jsonb_array_elements_text($2::jsonb))", [schoolId, json(less.map((row) => row.id))]);
  // Some families paid a part. The rest stays due.
  await own(set, "fee_invoices", open.slice(21).map((row) => ({ learner_id: row.learner_id, title: `${row.title} (part)`, amount_paise: 200_000, status: "paid", method: "Cash", reference_no: "", receipt_no: `R-${uid().slice(0, 8).toUpperCase()}`, paid_on: shift(today, -Math.floor(rand() * 20)), part_of: row.id })));
  await sql.query("update fee_invoices set amount_paise = amount_paise - 200000 where school_id = $1 and id in (select jsonb_array_elements_text($2::jsonb))", [schoolId, json(open.slice(21).map((row) => row.id))]);

  const months = [4, 3, 2, 1].map((back) => { const at = new Date(`${today.slice(0, 7)}-01T00:00:00Z`); at.setUTCMonth(at.getUTCMonth() - back); return at.toISOString().slice(0, 7); });
  for (const [at, month] of months.entries()) {
    const label = new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
    const last = at === months.length - 1;
    const paidOn = shift(`${month}-28`, 4);
    // The newest month is ready but not all paid, so there is something to do.
    await sql.query(
      `with made as (insert into salary_slips (id, school_id, owner_user_id, staff_id, month_label, month, gross_paise, amount_paise, cut_note, status, paid_on, method)
        select gen_random_uuid()::text, $1, $2, s.id, $3, $4, s.monthly_paise, s.monthly_paise - cut, case when cut > 0 then '1 day without pay' else '' end, case when $5 and h % 6 = 0 then 'draft' else 'paid' end, case when $5 and h % 6 = 0 then null else $6::date end, case when $5 and h % 6 = 0 then '' else 'Bank' end
        from (select *, abs(hashtext(id || $4)) as h, case when abs(hashtext(id || $4)) % 8 = 1 then monthly_paise / 30 else 0 end as cut from staff where school_id = $1) s returning staff_id, amount_paise, status)
       insert into expenses (id, school_id, owner_user_id, category, amount_paise, note, spent_on) select gen_random_uuid()::text, $1, $2, 'Salary', m.amount_paise, s.name || ', ' || $3, $6::date from made m join staff s on s.id = m.staff_id where m.status = 'paid'`,
      [schoolId, owner, label, month, last, paidOn > today ? today : paidOn]);
  }
  const spends: [string, string, number, number][] = [["Stationery", "Chalk, registers and paper", 2500, 6000], ["Electricity", "Electricity bill", 14000, 22000], ["Repair", "Benches and fans", 1800, 9000], ["Transport", "Diesel for four buses", 26000, 42000], ["Cleaning", "Cleaning things", 1200, 3000], ["Event", "Sports and annual day", 5000, 18000], ["Other", "Tea, water and small things", 900, 2600]];
  await own(set, "expenses", Array.from({ length: 120 }, (_, back) => back).filter((back) => back % 3 === 0).map((back) => { const [category, note, low, high] = pickOf(rand, spends); return { category, note, amount_paise: Math.round(low + rand() * (high - low)) * 100, spent_on: shift(today, -back) }; }));
}

/* ---------- Step 4: exams, marks, timetable, syllabus ---------- */

async function marks(set: Set) {
  const { sql, schoolId, owner, today, rand } = set;
  const subjects = DEMO_CLASSES.flatMap((label) => usualSubjects(label).map((name, at) => ({ label, name, at })));
  await put(set, "class_subjects", subjects.map((row) => ({ class_label: row.label, name: row.name, sort_order: row.at, created_by: owner })));
  for (const [title, kind, max] of [["Unit Test 1", "unit", 25], ["Half Yearly", "term", 100]] as const) {
    await own(set, "assessments", subjects.map((row) => ({ title, subject: row.name, class_label: row.label, kind, max_marks: max })));
  }
  await sql.query(
    `insert into assessment_scores (id, assessment_id, learner_id, school_id, owner_user_id, marks)
     select gen_random_uuid()::text, a.id, l.id, $1, $2, greatest(0, least(a.max_marks, round(a.max_marks * (38 + abs(hashtext(l.id || 'skill')) % 50 + abs(hashtext(l.id || a.id)) % 25 - 10) / 100.0)))::int
     from assessments a join learners l on l.school_id = a.school_id and l.class_label = a.class_label where a.school_id = $1 and abs(hashtext(a.id || l.id)) % 60 > 0`, [schoolId, owner]);
  // The demo family does well, so the report card is a pleasant one to open.
  await sql.query("update assessment_scores s set marks = round(a.max_marks * (72 + abs(hashtext(a.id)) % 24) / 100.0)::int from assessments a, learners l where a.id = s.assessment_id and l.id = s.learner_id and s.school_id = $1 and l.guardian_user_id = $2", [schoolId, owner]);
  let day = shift(today, 9);
  const days: Record<string, unknown>[] = [];
  for (let at = 0; at < 7; at += 1) {
    if (new Date(`${day}T00:00:00Z`).getUTCDay() === 0) day = shift(day, 1);
    for (const label of DEMO_CLASSES) { const name = usualSubjects(label)[at]; if (name) days.push({ class_label: label, exam_name: "Unit Test 2", subject: name, day, start_time: "09:00", max_marks: 25 }); }
    day = shift(day, 1);
  }
  await put(set, "exam_days", days);

  const staff = await sql<Row>`select id, name, subjects, assigned_classes from staff where school_id = ${schoolId} and role_title = ${"Teacher"}`;
  const names = new Map(staff.map((row) => [String(row.id), String(row.name)]));
  const made = makeWeek(DEMO_CLASSES.map((label) => ({ label, subjects: usualSubjects(label) })), staff.map((row) => ({ id: String(row.id), subjects: String(row.subjects), classes: String(row.assigned_classes) })), 8, 7, 8);
  const times = periodTimes("08:00", 40, 4, 30, 8);
  await own(set, "timetable_slots", made.lessons.map((row) => ({ class_label: row.classLabel, weekday: row.weekday, period_no: row.period, subject: row.subject, teacher_name: names.get(row.staffId) ?? "", staff_id: row.staffId || null, starts_at: times[row.period - 1]!.from, ends_at: times[row.period - 1]!.to })));
  await put(set, "syllabus_items", subjects.flatMap((row) => { const done = 3 + Math.floor(rand() * 4); return topicsOf(row.name).map((title, at) => ({ class_label: row.label, subject: row.name, title, sort_order: at + 1, done_on: at < done ? shift(today, -(done - at) * 16) : null, done_by: at < done ? "Class teacher" : "" })); }));

  // A test on OMR sheets, already read for one class.
  const testId = uid();
  const examId = uid();
  const key = Array.from({ length: 20 }, () => pickOf(rand, ["A", "B", "C", "D"])).join("");
  await sql`insert into assessments (id, school_id, owner_user_id, title, subject, class_label, kind, max_marks) values (${examId}, ${schoolId}, ${owner}, ${"OMR quiz"}, ${"Science"}, ${"8"}, ${"unit"}, ${20})`;
  await sql`insert into omr_tests (id, school_id, assessment_id, class_label, tag, questions, right_marks, minus_part, answer_key, created_by) values (${testId}, ${schoolId}, ${examId}, ${"8"}, ${5}, ${20}, ${1}, ${0}, ${key}, ${owner})`;
  const eight = await sql<{ id: string }>`select id from learners where school_id = ${schoolId} and class_label = ${"8"} order by section, roll_no::int`;
  const sheets = eight.map((kid, at) => { const skill = 0.45 + rand() * 0.5; const answers = [...key].map((letter) => (rand() < skill ? letter : pickOf(rand, ["A", "B", "C", "D", "-"]))).join(""); return { id: kid.id, no: at + 1, answers: at < 48 ? answers : null, score: at < 48 ? scoreOf(answers, key, 1, 0).score : null }; });
  await sql.query("insert into omr_sheets (test_id, school_id, learner_id, sheet_no, answers, score, checked, scanned_at) select $1, $2, x.id, x.no, x.answers, x.score, x.answers is not null, case when x.answers is not null then now() end from jsonb_to_recordset($3::jsonb) as x(id text, no int, answers text, score numeric)", [testId, schoolId, json(sheets)]);
}

/* ---------- Step 5: the classroom ---------- */

const ink = "#17224d";
const BOARDS: { label: string; title: string; pages: BoardPage[] }[] = [
  { label: "8", title: "Triangle: angles add up to 180°", pages: [{ bg: "squares", ink: [
    { t: "text", c: ink, s: 60, at: [90, 80], x: "Angles of a triangle" }, { t: "line", c: "#c93344", w: 8, a: [260, 760], b: [1080, 760] }, { t: "line", c: "#c93344", w: 8, a: [260, 760], b: [620, 260] }, { t: "line", c: "#c93344", w: 8, a: [620, 260], b: [1080, 760] },
    { t: "text", c: "#2549c9", s: 48, at: [330, 690], x: "60°" }, { t: "text", c: "#2549c9", s: 48, at: [590, 350], x: "75°" }, { t: "text", c: "#2549c9", s: 48, at: [920, 690], x: "45°" }, { t: "text", c: "#14805a", s: 60, at: [500, 860], x: "60° + 75° + 45° = 180°" }] }] },
  { label: "6", title: "Water cycle", pages: [{ bg: "plain", ink: [
    { t: "text", c: ink, s: 60, at: [90, 80], x: "Water cycle" }, { t: "oval", c: "#2f62e6", w: 8, a: [900, 160], b: [1380, 360] }, { t: "text", c: "#2f62e6", s: 48, at: [1040, 240], x: "Cloud" }, { t: "arrow", c: "#d4570c", w: 8, a: [420, 760], b: [900, 380] }, { t: "text", c: "#d4570c", s: 44, at: [330, 520], x: "Vapour goes up" },
    { t: "arrow", c: "#2f62e6", w: 8, a: [1160, 380], b: [1160, 760] }, { t: "text", c: "#2f62e6", s: 44, at: [1200, 540], x: "Rain comes down" }, { t: "box", c: "#0a7f90", w: 8, a: [160, 780], b: [1440, 920] }, { t: "text", c: "#0a7f90", s: 48, at: [640, 830], x: "River and sea" }] }] },
  { label: "UKG", title: "अ से अनार", pages: [{ bg: "ruled", ink: [{ t: "text", c: "#c92f74", s: 200, at: [200, 300], x: "अ" }, { t: "text", c: ink, s: 90, at: [560, 360], x: "अ से अनार" }, { t: "oval", c: "#c93344", w: 12, a: [1100, 260], b: [1380, 540] }] }] },
];
const slide = (kind: Slide["kind"], title: string, body = "", side = ""): Slide => ({ kind, title, body, side, image: "" });
const DECKS: { label: string; subject: string; title: string; theme: string; slides: Slide[] }[] = [
  { label: "8", subject: "Science", title: "Force and pressure", theme: "navy", slides: [slide("title", "Force and pressure", "Class 8 Science"), slide("points", "What a force can do", "It can move a thing that is at rest\nIt can stop a moving thing\nIt can change its direction\nIt can change its shape"), slide("two", "Two kinds", "Contact force\nPushing a door\nRubbing hands", "Force from far\nA magnet and a pin\nA stone falling down"), slide("question", "Why is a school bag's strap wide?", "", "A wide strap spreads the weight on a bigger area, so the pressure on the shoulder is less.")] },
  { label: "8", subject: "Mathematics", title: "Percentage in daily life", theme: "green", slides: [slide("title", "Percentage in daily life", "Class 8 Mathematics"), slide("points", "Percent means out of hundred", "25% is 25 out of 100\n50% is half\n10% of 600 is 60"), slide("question", "A shirt of ₹800 has 15% off. What is the price?", "", "15% of 800 is 120. So the price is ₹680.")] },
  { label: "10", subject: "Social Science", title: "Our Constitution", theme: "maroon", slides: [slide("title", "Our Constitution", "Class 10 Social Science"), slide("points", "Main ideas", "Justice\nLiberty\nEquality\nFraternity"), slide("question", "On which day do we remember that it came into force?", "", "26 January, Republic Day.")] },
];

async function classes(set: Set) {
  const { sql, schoolId, owner, today, rand } = set;
  const kids = await sql<Row>`select id, name, class_label, section, guardian_user_id from learners where school_id = ${schoolId}`;
  const mine = kids.find((kid) => kid.guardian_user_id && kid.class_label === "8")!;
  const of = (label: string) => kids.filter((kid) => kid.class_label === label);
  const some = (n: number, from = kids) => Array.from({ length: n }, () => pickOf(rand, from));

  const work = DEMO_CLASSES.flatMap((label) => usualSubjects(label).slice(0, 4).map((subject, at) => { const topic = topicsOf(subject)[3 + (at % 3)]!; return { id: uid(), subject, label, title: `${subject}: ${topic}`, due: shift(today, [2, 1, 3, -2][at]!), text: /^(math|numbers|phys|chem)/i.test(subject) ? pickOf(rand, ["Do questions 1 to 6. Show every step.", "Do the solved example again, then questions 1 to 4."]) : /^(sci|evs|bio|soc|draw)/i.test(subject) ? pickOf(rand, ["Draw it neatly and write the names of its parts.", "Write the answers in your notebook and send a photo."]) : pickOf(rand, ["Read the lesson aloud at home and write five new words.", "Write the answers in your notebook and send a photo."]) }; }));
  await sql.query("insert into homework (id, school_id, owner_user_id, title, subject, class_label, due_on, instructions, created_at) select x.id, $1, $2, x.title, x.subject, x.label, x.due, x.text, now() - interval '20 hours' from jsonb_to_recordset($3::jsonb) as x(id text, title text, subject text, label text, due date, text text)", [schoolId, owner, json(work)]);
  // Children of three classes have handed work in. Part of it waits for the teacher.
  await sql.query(
    `insert into homework_submissions (id, homework_id, learner_id, school_id, owner_user_id, note, status, feedback, submitted_at)
     select gen_random_uuid()::text, h.id, l.id, $1, $2, (array['I did all the questions.','Please check question 4.','Done, sir.','काम पूरा कर लिया है।'])[1 + n % 4], case when n % 5 = 0 then 'submitted' when n % 5 = 1 then 'returned' else 'accepted' end, case when n % 5 = 0 then '' when n % 5 = 1 then 'Check the second step and send again.' else 'Good work.' end, now() - (n % 40) * interval '1 hour'
     from homework h join learners l on l.school_id = h.school_id and l.class_label = h.class_label cross join lateral (select abs(hashtext(h.id || l.id)) as n) r
     where h.school_id = $1 and h.class_label in ('6','7','8') and l.guardian_user_id is null and n % 3 = 0`, [schoolId, owner]);
  await sql.query("insert into homework_submissions (id, homework_id, learner_id, school_id, owner_user_id, note, status, feedback, submitted_at) select gen_random_uuid()::text, h.id, $3, $1, $2, 'Please check question 4.', 'accepted', 'Very neat. Keep it up.', now() - interval '6 hours' from homework h where h.school_id = $1 and h.class_label = '8' order by h.due_on limit 1", [schoolId, owner, String(mine.id)]);

  await put(set, "class_boards", BOARDS.map((row, at) => ({ class_label: row.label, title: row.title, body: json(row.pages), shared: true, live: at === 0, created_by: owner })));
  const deckIds = DECKS.map(() => uid());
  await sql.query("insert into class_decks (id, school_id, class_label, subject, title, theme, body, slides, shared, created_by) select x.id, $1, x.label, x.subject, x.title, x.theme, x.body, x.n, true, $2 from jsonb_to_recordset($3::jsonb) as x(id text, label text, subject text, title text, theme text, body text, n int)", [schoolId, owner, json(DECKS.map((row, at) => ({ id: deckIds[at], label: row.label, subject: row.subject, title: row.title, theme: row.theme, body: json(row.slides), n: row.slides.length })))]);

  const soon = (hours: number) => new Date(Math.round((Date.now() + hours * 3_600_000) / 900_000) * 900_000).toISOString();
  const live = [["8", "Science", "Force and pressure", -0.2, 60, deckIds[0], true], ["8", "Mathematics", "Percentage: doubts", 22, 40, deckIds[1], false], ["10", "Social Science", "Our Constitution", 26, 40, deckIds[2], false], ["3", "English", "Story time", 46, 30, null, false], ["8", "Hindi", "पत्र लेखन", -50, 40, null, false], ["12", "Physics", "Current electricity", -74, 60, null, false]] as const;
  const liveIds = live.map(() => uid());
  await sql.query("insert into live_classes (id, school_id, class_label, subject, title, teacher_name, starts_at, minutes, link, created_by, deck_id, slides_on, slide_no, status) select x.id, $1, x.label, x.subject, x.title, $3, x.at, x.minutes, x.link, $2, x.deck, x.show, case when x.show then 1 else 0 end, case when x.show then 'live' when x.at < now() then 'ended' else 'scheduled' end from jsonb_to_recordset($4::jsonb) as x(id text, label text, subject text, title text, at timestamptz, minutes int, link text, deck text, show boolean)",
    [schoolId, owner, DEMO.teacher, json(live.map(([label, subject, title, at, minutes, deck, show], index) => ({ id: liveIds[index], label, subject, title, at: soon(at), minutes, link: `https://meet.jit.si/EduBharat-${uid().replaceAll("-", "").slice(0, 20)}`, deck, show })))]);
  await sql.query("insert into live_joins (live_id, learner_id, joined_at) select c.id, l.id, c.starts_at + interval '2 minutes' from live_classes c join learners l on l.school_id = c.school_id and l.class_label = c.class_label where c.school_id = $1 and c.starts_at < now() and abs(hashtext(l.id || c.id)) % 10 < 7 on conflict do nothing", [schoolId]);

  const asks: [string, string, string][] = [["Mathematics", "How do I find 15% of 640 without a calculator?", "10% of 640 is 64. Half of it, 5%, is 32. Add them: 96."], ["Science", "Why does a sharp knife cut better?", "The edge is thin, so the same push falls on a very small area. The pressure is more."], ["Hindi", "संज्ञा और सर्वनाम में क्या अंतर है?", ""], ["English", "When do we use 'has' and when 'have'?", ""], ["Science", "Why is the sky blue in the day?", ""], ["Social Science", "What does the word secular mean?", "The state has no religion of its own and treats all of them alike."]];
  await put(set, "doubts", asks.map(([subject, body, answer], at) => ({ learner_id: at === 0 || at === 2 ? mine.id : pickOf(rand, of("8")).id, class_label: "8", subject, body, answer, answered_by: answer ? DEMO.teacher : "", answered_at: answer ? soon(-5) : null, created_at: soon(-9 - at * 3), image: "" })));
  await put(set, "teacher_materials", [["8", "Mathematics", "Percentage: ten practice sums", "1. Find 12% of 450.\n2. A bat of ₹900 is sold for ₹1,035. What percent is the profit?\n3. 30 of 40 children came. What percent is that?"], ["7", "Mathematics", "Simple equations", "x + 7 = 15\n3x = 27\n2x + 5 = 19"], ["6", "Mathematics", "Fractions with pictures", "Colour 3 parts of 8. Write it as a fraction."]].map(([class_label, subject, title, body]) => ({ owner_user_id: owner, class_label, subject, title, body })));
  await put(set, "question_papers", [["8", "Mathematics", "Unit Test 2, Mathematics, class 8", "Time: 45 minutes. Marks: 25\n\nSection A (5 marks)\n1. 20% of 350 is ____. [1]\n2. The three angles of a triangle add up to ____. [1]\n3. Write 0.75 as a percent. [1]\n4. (-3) x 4 = ____. [1]\n5. The square of 13 is ____. [1]\n\nSection B (8 marks)\n6. Two angles of a triangle are 50° and 65°. Find the third. [4]\n7. A chair of ₹1,200 is sold at 10% loss. Find the price. [4]\n\nSection C (12 marks)\n8. The table shows how 40 children come to school. Draw a bar graph. [6]\n9. Solve: 3(x - 2) = 18. Check your answer. [6]"], ["10", "Science", "Practice paper, Science, class 10", "Time: 1 hour. Marks: 30\n\n1. Why is the image in a plane mirror turned left to right? [3]\n2. Draw a ray diagram for a convex lens. [5]\n3. What happens when a metal meets an acid? Write one equation. [5]\n4. Explain how blood moves in the heart. [7]\n5. A bulb of 60 W burns for 5 hours each day. How many units in 30 days? [10]"]].map(([class_label, subject, title, body]) => ({ class_label, subject, title, body, created_by: owner })));

  const notes: [string, string, string, boolean, number][] = [["Unit Test 2 date sheet", "The date sheet is on the app under Exams. Tests start at 9 am. Please send the ID card with the child.", "all", true, 4], ["Parents' meeting on Saturday", "Meet the class teacher and see your child's notebooks. Choose your time on the app.", "parents", false, 20], ["Winter uniform", "Please send children in a navy sweater from this week.", "parents", false, 50], ["Sports day practice", "Classes 6 to 12: practice on the ground at 2 pm.", "students", false, 70], ["Fee date", "The last date of this quarter's fee has passed for some families. You can see it under Fees.", "parents", false, 90], ["Staff meeting", "All teachers, staff room, 2:30 pm. Bring the marks register.", "staff", false, 26]];
  await own(set, "notices", notes.map(([title, body, audience, urgent, ago]) => ({ title, body, audience, urgent, created_at: soon(-ago) })));
  const talk: [string, string, string, number][] = [["parent", "Good morning. Aarav has fever and will not come today.", String(mine.id), 30], ["teacher", "Thank you for telling us. I will send the homework on the app.", String(mine.id), 29], ["parent", "Please tell me how he is doing in Mathematics.", String(mine.id), 5]];
  const words = ["Please call me about the bus time.", "My child forgot the science notebook. Can he bring it tomorrow?", "क्या कल की छुट्टी है?", "Fee is paid by UPI. Please check.", "Which book is needed for drawing?", "बच्चे की दवा दोपहर में देनी है, कृपया याद दिला दें।"];
  await own(set, "messages", [...talk.map(([from_role, body, learner_id, ago]) => ({ from_role, body, learner_id, created_at: soon(-ago) })), ...some(16).map((kid, at) => ({ from_role: "parent", body: pickOf(rand, words), learner_id: kid.id, created_at: soon(-2 - at * 5) }))]);
  await sql.query("update messages set read_at = now() where school_id = $1 and created_at < now() - interval '20 hours'", [schoolId]);

  const why = ["Fever", "Family wedding", "Going to the village", "Dental check-up", "बुखार है", "Eye check-up"];
  await put(set, "leave_notes", some(16, kids.filter((kid) => !kid.guardian_user_id)).map((kid, at) => { const from = shift(today, at < 7 ? Math.floor(rand() * 3) : -4 - at); return { learner_id: kid.id, from_day: from, to_day: shift(from, Math.floor(rand() * 3)), reason: pickOf(rand, why), status: at < 7 ? "pending" : at === 9 ? "refused" : "approved", created_by: owner }; }));
  await put(set, "leave_notes", [{ learner_id: mine.id, from_day: shift(today, -12), to_day: shift(today, -11), reason: "Fever", status: "approved", created_by: owner }]);

  const groups = [["Class 10 maths, morning", "Mathematics", "6:30 to 7:30 am", "10", 60000], ["Class 12 physics", "Physics", "4 to 5 pm", "12", 80000], ["Class 9 science", "Science", "4 to 5 pm", "9", 50000], ["Spoken English", "English", "Saturday, 1 to 2 pm", "8", 30000]] as const;
  for (const [name, subject, timing, label, fee] of groups) {
    const id = uid();
    await sql`insert into batches (id, school_id, name, subject, timing, teacher_name, fee_paise) values (${id}, ${schoolId}, ${name}, ${subject}, ${timing}, ${DEMO.teacher}, ${fee})`;
    await sql.query("insert into batch_members (batch_id, learner_id) select $1, id from learners where school_id = $2 and class_label = $3 and abs(hashtext(id || $1)) % 10 < 4", [id, schoolId, label]);
  }
  const items = ["abc", "swar", "vyanjan", "ginti", "colours", "animals", "fruits", "body", "chidiya", "bag", "haath"];
  await sql.query("insert into kid_progress (learner_id, item, stars) select l.id, i, 1 + abs(hashtext(l.id || i)) % 3 from learners l cross join jsonb_array_elements_text($2::jsonb) i where l.school_id = $1 and l.class_label in ('LKG','UKG') and abs(hashtext(i || l.id)) % 10 < 6 on conflict do nothing", [schoolId, json(items)]);
}

/* ---------- Step 6: papers and pictures ---------- */

async function papers(set: Set) {
  const { sql, schoolId, owner } = set;
  for (const [kind, title, line, color, share, from] of DEMO_PAPERS) {
    await sql.query(
      `insert into student_documents (id, school_id, learner_id, uploaded_by, category, file_key, file_name, mime_type, size_bytes, status, rejection_reason, file_data, created_at)
       select gen_random_uuid()::text, $1, x.id, $2, $3, gen_random_uuid()::text, $3 || '.svg', 'image/svg+xml', length(x.art), case when n % 10 < 7 then 'verified' when n % 10 < 9 then 'pending' else 'rejected' end, case when n % 10 = 9 then 'The photo is not clear. Please send it again.' else '' end,
         'data:image/svg+xml;base64,' || replace(encode(convert_to(x.art, 'UTF8'), 'base64'), E'\\n', ''), now() - (n % 200) * interval '1 day'
       from (select l.id, abs(hashtext($3 || l.id)) as n,
         replace(replace(replace(replace(replace(replace($4, '{name}', l.name), '{father}', l.guardian_name), '{mother}', coalesce(l.mother_name, '')), '{dob}', coalesce(l.dob, '')), '{class}', l.class_label || '-' || l.section), '{number}', coalesce(g.admission_no, '')) as art
         from learners l left join learner_gov g on g.learner_id = l.id
         where l.school_id = $1 and (abs(hashtext(l.id || $3)) % 100 < $5 or l.guardian_user_id is not null) and (case when l.class_label ~ '^[0-9]+$' then l.class_label::int else 0 end) >= $6) x`,
      [schoolId, owner, kind, DEMO_PAPER.replace("{title}", title).replace("{line}", line).replaceAll("{ink}", color), share, from]);
  }
  await sql.query("insert into student_documents (id, school_id, learner_id, uploaded_by, category, file_key, file_name, mime_type, size_bytes, status, file_data) select gen_random_uuid()::text, $1, l.id, $2, 'photo', gen_random_uuid()::text, 'photo.svg', 'image/svg+xml', length(p.image), 'verified', p.image from learners l join learner_photos p on p.learner_id = l.id where l.school_id = $1 and abs(hashtext(l.id || 'photo')) % 100 < 80", [schoolId, owner]);
  const album = [...DEMO_ALBUM.map((row) => { const image = albumImage(row.art); return { title: row.title, thumb: image, image }; }), { title: "Our classroom", thumb: "/photos/yellow-room.webp", image: "/photos/yellow-room.webp" }];
  await put(set, "school_photos", album.map((row, at) => ({ ...row, kind: "gallery", created_by: owner, created_at: new Date(Date.now() - at * 5 * 86_400_000).toISOString() })));
}

/* ---------- Step 7: the office ---------- */

const BOOKS: [string, string][] = [["Panchatantra stories", "Vishnu Sharma"], ["Godan", "Premchand"], ["Gitanjali", "Rabindranath Tagore"], ["Wings of Fire", "A. P. J. Abdul Kalam"], ["The Jungle Book", "Rudyard Kipling"], ["Malgudi Days", "R. K. Narayan"], ["Science dictionary", ""], ["Hindi shabdkosh", ""], ["Atlas of India", ""], ["Akbar and Birbal", ""], ["Tenali Raman", ""], ["My Experiments with Truth", "M. K. Gandhi"], ["Mathematics for fun", ""], ["Birds of India", ""], ["Gulliver's Travels", "Jonathan Swift"], ["Treasure Island", "R. L. Stevenson"], ["Rani Lakshmibai", ""], ["Space for children", ""]];

async function office(set: Set) {
  const { sql, schoolId, owner, today, rand } = set;
  const kids = await sql<Row>`select l.id, l.name, l.guardian_name, l.guardian_phone, l.mother_name, l.dob, l.class_label, l.section, l.roll_no, l.guardian_user_id, g.admission_no, g.admission_date::text as admitted, g.social_category from learners l left join learner_gov g on g.learner_id = l.id where l.school_id = ${schoolId}`;
  const some = (n: number, test: (kid: Row) => boolean = () => true) => { const from = kids.filter(test); return Array.from({ length: n }, () => pickOf(rand, from)); };
  const each = (n: number, test: (kid: Row) => boolean = () => true) => [...new Map(some(n, test).map((kid) => [String(kid.id), kid])).values()];
  const mine = kids.filter((kid) => kid.guardian_user_id);
  const stranger = () => { const kid = pickOf(rand, kids); const other = pickOf(rand, kids); const last = String(kid.name).split(" ").at(-1); return { child: `${String(other.name).split(" ")[0]} ${last}`, father: String(kid.guardian_name), mother: String(kid.mother_name) }; };

  /* Admissions: the form, the enquiries, the open dates. */
  const year = Number(today.slice(0, 4));
  await sql`insert into admission_settings (school_id, open_on, close_on, classes, seats, fee_rupees, instructions, documents) values (${schoolId}, ${shift(today, -30)}, ${shift(today, 120)}, ${DEMO_CLASSES.join(",")}, ${60}, ${1000}, ${"Fill the form and come with the papers. The office replies in two days."}, ${"Photo, Birth certificate, Previous marksheet"}) on conflict (school_id) do nothing`;
  const forms = Array.from({ length: 22 }, (_, at) => {
    const who = stranger();
    const label = pickOf(rand, DEMO_CLASSES);
    const n = Number(label) || 0;
    return { id: uid(), number: `DEMO${String(at + 1).padStart(4, "0")}`, status: at < 9 ? "new" : at < 12 ? "documents" : at < 14 ? "waiting" : at < 17 ? "rejected" : "pending", student_name: who.child, dob: `${year - 5 - n}-0${1 + Math.floor(rand() * 9)}-1${Math.floor(rand() * 9)}`, gender: rand() < 0.5 ? "Girl" : "Boy", father_name: who.father, mother_name: who.mother, phone: demoPhone(3000 + at), address: "Jaipur", previous_school: n > 1 ? "Bal Vikas School" : "", previous_class: n > 1 ? String(n - 1) : "", applying_class: label, document_note: "", reply: at >= 9 && at < 12 ? "Please bring the birth certificate." : "", created_at: new Date(Date.now() - at * 15 * 3_600_000).toISOString(), photo: drawnFace(rand, rand() < 0.5) };
  });
  await sql.query(`insert into admission_applications (id, school_id, number, status, student_name, dob, gender, father_name, mother_name, phone, address, previous_school, previous_class, applying_class, document_note, reply, created_at)
    select x.id, $1, case when exists (select 1 from admission_applications a where a.number = x.number) then 'D' || upper(substr(md5(x.id), 1, 8)) else x.number end, x.status, x.student_name, x.dob, x.gender, x.father_name, x.mother_name, x.phone, x.address, x.previous_school, x.previous_class, x.applying_class, x.document_note, x.reply, x.created_at from jsonb_populate_recordset(null::admission_applications, $2::jsonb) x`, [schoolId, json(forms)]);
  await sql.query("insert into admission_papers (id, application_id, school_id, kind, image) select gen_random_uuid()::text, x.id, $1, 'photo', x.photo from jsonb_to_recordset($2::jsonb) as x(id text, photo text)", [schoolId, json(forms.map(({ id, photo }) => ({ id, photo })))]);
  await put(set, "enquiries", Array.from({ length: 18 }, (_, at) => { const who = stranger(); return { child_name: who.child, parent_name: who.father, phone: demoPhone(3100 + at), class_label: pickOf(rand, DEMO_CLASSES), source: pickOf(rand, ["walk-in", "phone", "friend", "social", "poster"]), note: pickOf(rand, ["Wants to see the school first.", "Asked about the bus.", "Will come with the marksheet.", "Asked for fee details."]), status: pickOf(rand, ["new", "new", "call", "visit", "lost"]), follow_on: shift(today, Math.floor(rand() * 6) - 2), created_by: owner, created_at: new Date(Date.now() - at * 21 * 3_600_000).toISOString() }; }));

  /* Certificates, and nine children who left with a TC. */
  const facts = (kid: Row, kind: string, no: number): CertificateFacts => ({ number: `${{ tc: "TC", bonafide: "BON", character: "CC" }[kind]}/${year}/${String(no).padStart(3, "0")}`, on: shift(today, -no * 4), school: DEMO.name, address: "Shanti Nagar, Jaipur, Rajasthan", board: "RBSE", affiliation: "DEMO", udise: "", year: "", name: String(kid.name), father: String(kid.guardian_name), mother: String(kid.mother_name ?? ""), dob: String(kid.dob), admissionNo: String(kid.admission_no ?? ""), admittedOn: String(kid.admitted ?? "").slice(0, 10), classLabel: String(kid.class_label), section: String(kid.section), rollNo: String(kid.roll_no), category: String(kid.social_category ?? ""), came: 88 + (no % 9), marked: 104, paidPaise: 0, paidFrom: "", paidTo: "", leavingOn: kind === "tc" ? shift(today, -no * 4) : "", reason: kind === "tc" ? pickOf(rand, ["Family is moving to another city", "Parent's job was transferred", "Joining a school near home"]) : "", conduct: "Good", result: kind === "tc" ? "Studying" : "", purpose: kind === "bonafide" ? pickOf(rand, ["Bank account", "Scholarship", "Bus pass"]) : "" });
  const gone = Array.from({ length: 9 }, (_, at) => { const who = stranger(); const label = String(2 + at); return { id: uid(), name: who.child, guardian_name: who.father, mother_name: who.mother, dob: `${year - 7 - at}-05-1${at}`, class_label: label, section: "B", roll_no: String(60 + at), admission_no: String(1900 + at), admitted: `${year - 2}-04-05`, social_category: "General" } as Row; });
  const paper = (kid: Row, kind: string, no: number) => { const it = facts(kid, kind, no); return { learner_id: kid.id, kind, body: `${it.number}: ${it.name}, class ${it.classLabel}`, issued_on: it.on, number: it.number, facts: json(it), left: it.leavingOn, why: it.reason }; };
  const tcs = gone.map((kid, at) => paper(kid, "tc", at + 1));
  await sql.query(`insert into learners_all (id, school_id, owner_user_id, name, class_label, section, roll_no, guardian_name, guardian_phone, board_id, consent_on, sample, dob, gender, address, mother_name, left_on, left_reason)
    select x.id, $1, $2, x.name, x.class_label, x.section, x.roll_no, x.guardian_name, '', 'rbse', x.admitted, false, x.dob, '', 'Jaipur', x.mother_name, x.gone, x.why from jsonb_to_recordset($3::jsonb) as x(id text, name text, class_label text, section text, roll_no text, guardian_name text, dob text, mother_name text, admitted date, gone date, why text)`,
  [schoolId, owner, json(gone.map((kid, at) => ({ ...kid, gone: tcs[at]!.left, why: tcs[at]!.why })))]);
  await sql.query("insert into learner_gov (learner_id, school_id, admission_no, admission_date) select x.id, $1, x.admission_no, x.admitted from jsonb_to_recordset($2::jsonb) as x(id text, admission_no text, admitted date)", [schoolId, json(gone)]);
  await own(set, "certificates", [...tcs, ...some(10).map((kid, at) => paper(kid, "bonafide", at + 1)), ...some(5).map((kid, at) => paper(kid, "character", at + 1))].map(({ left: _left, why: _why, ...row }) => row));

  /* Library */
  await own(set, "library_books", BOOKS.map(([title, author]) => ({ title, author, copies: 2 + Math.floor(rand() * 5) })));
  const books = await sql<{ id: string }>`select id from library_books where school_id = ${schoolId}`;
  await put(set, "library_loans", [mine[0]!, ...each(34)].map((kid, at) => { const out = at === 0 ? 5 : Math.floor(rand() * 40); return { book_id: books[at % books.length]!.id, learner_id: kid.id, issued_on: shift(today, -out), due_on: shift(today, 14 - out), returned_on: at > 0 && rand() < 0.4 ? shift(today, -Math.floor(rand() * Math.max(1, out))) : null }; }));

  /* Buses. The place on the map is the middle of the city, not a home. */
  const routes = [["Route 1, Shanti Nagar", "Shanti Nagar, Green Park, Subhash Nagar, School", "Bus 1"], ["Route 2, Station Road", "Station Road, Nehru Bazaar, Mandi Road, School", "Bus 2"], ["Route 3, Old Town", "Old Town, Gandhi Colony, Shiv Colony, School", "Bus 3"], ["Route 4, Bus Stand", "Bus Stand Road, Ganesh Vihar, Indira Colony, School", "Bus 4"]].map(([name, stops, vehicle]) => ({ id: uid(), name: name!, stops: stops!, vehicle: vehicle! }));
  await sql.query("insert into bus_routes (id, school_id, owner_user_id, name, stops, vehicle) select x.id, $1, $2, x.name, x.stops, x.vehicle from jsonb_to_recordset($3::jsonb) as x(id text, name text, stops text, vehicle text)", [schoolId, owner, json(routes)]);
  await put(set, "bus_stops", routes.flatMap((route) => route.stops.split(", ").map((name, at) => ({ route_id: route.id, name, sort_order: at + 1 }))));
  await put(set, "bus_pings", routes.map((route, at) => ({ route_id: route.id, driver_user_id: owner, lat: 26.9124 + at * 0.006, lng: 75.7873 - at * 0.005, accuracy_m: 12, recorded_at: new Date().toISOString() })));
  await put(set, "bus_boardings", [mine[0]!, ...each(40)].map((kid, at) => ({ learner_id: kid.id, route_id: routes[at % 4]!.id, kind: "board", stop_name: routes[at % 4]!.stops.split(", ")[at % 3], recorded_by: owner })));
  await sql.query("update staff s set subjects = x.name from (select id, row_number() over (order by id) as n from staff where school_id = $1 and role_title = 'Driver') d join jsonb_to_recordset($2::jsonb) as x(n int, name text) on x.n = d.n where s.id = d.id", [schoolId, json(routes.map((route, at) => ({ n: at + 1, name: route.name })))]);

  /* Hostel, stock, gate */
  const rooms = Array.from({ length: 8 }, (_, at) => ({ id: uid(), no: String(101 + at), beds: 4 }));
  const boys = each(34, (kid) => ["9", "10", "11", "12"].includes(String(kid.class_label)) && !kid.guardian_user_id).slice(0, 26);
  await sql.query("insert into hostel_rooms (id, school_id, owner_user_id, room_no, capacity, occupied) select x.id, $1, $2, x.no, x.beds, x.full from jsonb_to_recordset($3::jsonb) as x(id text, no text, beds int, \"full\" int)", [schoolId, owner, json(rooms.map((room, at) => ({ ...room, full: boys.filter((_, index) => Math.floor(index / 4) === at).length })))]);
  await sql.query("insert into hostel_beds (learner_id, school_id, room_id, since) select x.kid, $1, x.room, $3::date from jsonb_to_recordset($2::jsonb) as x(kid text, room text)", [schoolId, json(boys.map((kid, at) => ({ kid: kid.id, room: rooms[Math.floor(at / 4)]!.id }))), shift(today, -120)]);
  const stock = [["Chalk box", 42, "box", 20], ["Register, 200 pages", 65, "piece", 30], ["Whiteboard marker", 18, "piece", 25], ["A4 paper", 12, "packet", 10], ["Football", 6, "piece", 4], ["Cricket bat", 5, "piece", 3], ["Test tube", 90, "piece", 40], ["Broom", 7, "piece", 10], ["First aid box", 4, "piece", 3], ["Uniform sweater", 38, "piece", 20]] as const;
  const items = stock.map(([name, qty, unit, least]) => ({ id: uid(), name, qty, unit, least }));
  await sql.query("insert into inventory_items (id, school_id, owner_user_id, name, qty, unit, reorder_at) select x.id, $1, $2, x.name, x.qty, x.unit, x.least from jsonb_to_recordset($3::jsonb) as x(id text, name text, qty int, unit text, least int)", [schoolId, owner, json(items)]);
  await put(set, "stock_moves", items.flatMap((item) => [{ item_id: item.id, change: item.qty + 10, note: "Bought", created_at: new Date(Date.now() - 20 * 86_400_000).toISOString() }, { item_id: item.id, change: -10, note: "Given to classes", created_at: new Date(Date.now() - 6 * 86_400_000).toISOString() }]));
  await put(set, "visitors", Array.from({ length: 12 }, (_, at) => { const came = new Date(Date.now() - at * 2.2 * 3_600_000 - 900_000); return { name: stranger().father, phone: demoPhone(3200 + at), purpose: pickOf(rand, ["Meet the class teacher", "Fee", "Admission", "Bring lunch box", "Book supply"]), meets: pickOf(rand, ["Office", "Principal", DEMO.teacher]), came_at: came.toISOString(), left_at: at < 3 ? null : new Date(came.getTime() + 1_500_000).toISOString() }; }));

  /* Calendar, meetings, staff leave, reports of trouble, bus and pickup safety */
  const sunday = (from: number) => { let at = shift(today, from); while (new Date(`${at}T00:00:00Z`).getUTCDay() === 0) at = shift(at, 1); return at; };
  await put(set, "calendar_items", [["Unit Test 2 starts", sunday(9), "exam"], ["Parents' meeting", sunday(5), "event"], ["Republic Day", `${Number(today.slice(5, 7)) > 1 ? year + 1 : year}-01-26`, "holiday"], ["Science fair", sunday(16), "event"], ["Annual day", sunday(30), "event"]].map(([title, day, kind]) => ({ title, day, kind })));
  await own(set, "school_events", [["Science fair", sunday(16), "School hall"], ["Annual day", sunday(30), "Main ground"], ["Parents' meeting", sunday(5), "Classrooms"]].map(([title, day, place]) => ({ title, day, place })));
  const slots = ["9:00 am", "9:20 am", "9:40 am", "10:00 am", "10:20 am", "10:40 am", "11:00 am", "11:20 am"];
  await put(set, "ptm_slots", slots.map((label, at) => ({ day: sunday(5), label, learner_id: at < 3 ? some(1)[0]!.id : null, booked_by: at < 3 ? owner : null, status: at < 3 ? "booked" : "open" })));
  const staff = await sql<Row>`select id, name, user_id, subjects from staff where school_id = ${schoolId} and role_title = ${"Teacher"} order by id`;
  await own(set, "leave_requests", staff.filter((row) => !row.user_id).slice(0, 7).map((row, at) => ({ staff_id: row.id, from_day: shift(today, at < 3 ? 2 + at : -8 * at), to_day: shift(today, at < 3 ? 3 + at : -8 * at + 1), reason: pickOf(rand, ["Family function", "Not well", "Work at the bank"]), status: at < 3 ? "pending" : at === 5 ? "rejected" : "approved" })));
  await own(set, "leave_requests", staff.filter((row) => row.user_id).map((row) => ({ staff_id: row.id, from_day: shift(today, -30), to_day: shift(today, -29), reason: "Family function", status: "approved" })));
  await put(set, "incidents", [["complaint", "Water cooler near class 5 is not cold.", "open"], ["safety", "A tile is loose on the stairs of the second floor.", "open"], ["suggestion", "Please keep the library open on Saturday.", "open"], ["complaint", "Bus 3 came ten minutes late two days in a row.", "closed"]].map(([kind, body, status]) => ({ kind, body, status, learner_id: some(1)[0]!.id, reported_by: owner })));
  await sql.query("insert into safety_contacts (learner_id, school_id, pickup_name, pickup_phone, note) select l.id, $1, 'Grandfather', $3, 'Only with a pickup code' from learners l where l.school_id = $1 and l.guardian_user_id = $2 on conflict do nothing", [schoolId, owner, demoPhone(1)]);
  await own(set, "documents", [["Fire safety check", "Done this year. File 4 in the office."], ["Building safety certificate", "Copy in file 2."], ["Bus fitness papers", "All four buses, file 7."]].map(([title, note]) => ({ title, note })));
  await sql.query("insert into class_rooms (school_id, class_label, room_code) select $1, x, substr(md5(random()::text), 1, 16) from jsonb_array_elements_text($2::jsonb) x on conflict do nothing", [schoolId, json(DEMO_CLASSES)]);
  await put(set, "government_exports", [{ kind: "students", prepared_by: owner, status: "prepared", row_count: DEMO.total }]);
  await put(set, "social_posts", ["Sports day was full of energy. Well done to every child who ran!", "Admissions are open from LKG to class 12. Come and see the school on any working day.", "Our class 8 children made a water filter at the science fair."].map((body, at) => ({ body, image: "", created_by: owner, created_at: new Date(Date.now() - (at + 1) * 3 * 86_400_000).toISOString() })));

  /* The school's own web page */
  const photos = await sql<{ id: string }>`select id from school_photos where school_id = ${schoolId} and kind = ${"gallery"} order by created_at desc limit 6`;
  const site: Site = { line: "A happy school from LKG to class 12", about: "This is a made-up school that shows what a school's own page on Edu Bharat looks like. The office writes these words, picks the photos and turns the page on.", principal: DEMO.principal, message: "Every child is good at something. Our work is to find it and help it grow.", facilities: "Library with 2,000 books\nScience and computer labs\nFour school buses\nHostel for classes 9 to 12\nBig playground", results: "Class 10: 96% passed\nClass 12: 94% passed", timings: "Monday to Saturday, 8:00 am to 1:50 pm", address: "Shanti Nagar, Jaipur, Rajasthan", phone: "", email: "", map: "", admission: true, admissionNote: "Forms are open. The office replies in two days.", notices: true, photos: photos.map((row) => row.id) };
  await sql`insert into school_sites (school_id, published, body) values (${schoolId}, ${true}, ${json(site)}) on conflict (school_id) do update set published = true, body = excluded.body`;

  /* What happened lately, and the bell */
  await put(set, "institute_events", [["attendance", "Attendance saved for class 8", "8", "family"], ["homework", "Homework given: Mathematics", "8", "family"], ["fee", "A fee was received", null, "office"], ["admission", "A new admission form came", null, "office"], ["marks", "Half Yearly marks are ready", "8", "family"], ["bus", "Bus 1 left for school", null, "office"]].map(([entity_type, summary, class_label, audience], at) => ({ actor_user_id: owner, entity_type, summary, class_label, audience, created_at: new Date(Date.now() - at * 3_600_000).toISOString() })));
  await sql`delete from notifications where user_id = ${owner}`;
  await put(set, "notifications", [["Homework", "New Mathematics homework for class 8."], ["Marks", "Half Yearly marks are ready."], ["Fee", "This quarter's fee is due."], ["Message from the teacher", "I will send the homework on the app."]].map(([title, body], at) => ({ user_id: owner, title, body, read_at: null, created_at: new Date(Date.now() - at * 7_200_000).toISOString() })));
}

/* ---------- Step 8: reports, and the door opens ---------- */

async function reports(set: Set) {
  const { sql, schoolId, owner, today } = set;
  // The database learns how big the tables are now, so its next answers are quick.
  for (const table of ["learners_all", "attendance_marks", "assessment_scores", "fee_invoices"]) await sql.query(`analyze ${table}`).catch(() => undefined);
  const { fillReports } = await import("./insight.server");
  await fillReports(sql, schoolId, today);
  await sql`delete from notifications where user_id = ${owner} and title like ${"%school report"}`;
  await sql`update schools set is_live = ${true} where id = ${schoolId} and is_demo = true`;
}

/** The owner's screen calls the steps one after another, so no single request has to do everything. */
export async function demoStep(userId: string, step: DemoStep) {
  const sql = await superAdmin(userId);
  if (!DEMO_STEPS.includes(step)) throw new Error("That step is not known.");
  if (step === "people") await people(sql);
  else {
    const set = await demoOf(sql);
    if (step === "attendance") await attendance(set);
    else if (step === "fees") await fees(set);
    else if (step === "marks") await marks(set);
    else if (step === "classes") await classes(set);
    else if (step === "papers") await papers(set);
    else if (step === "office") await office(set);
    else { await reports(set); await log(sql, userId, set.schoolId, "demo.make", "Demo school made fresh"); }
  }
  return demoInfo(sql);
}

async function demoInfo(sql: Sql) {
  const row = (await sql<Row>`select id, org_code, slug, is_live, created_at::text as at, (select count(*)::int from learners l where l.school_id = s.id) as kids from schools s where is_demo = true order by created_at desc limit 1`)[0];
  return row ? { ready: row.is_live === true, orgCode: formatOrgCode(String(row.org_code ?? "")), slug: String(row.slug ?? ""), kids: count(row.kids), at: String(row.at).slice(0, 16), email: DEMO.email as string } : null;
}
export const demoSchool = async (userId: string) => demoInfo(await superAdmin(userId));

export async function removeDemo(userId: string) {
  const sql = await superAdmin(userId);
  await wipe(sql);
  // Without the school this login has nothing to open, so it is closed as well.
  await sql`update "account" set password = ${null} where "userId" in (select id from "user" where email = ${DEMO.email}) and "providerId" = ${"credential"}`;
  await sql`delete from "session" where "userId" in (select id from "user" where email = ${DEMO.email})`;
  await log(sql, userId, null, "demo.remove", "Demo school removed");
  return { ok: true as const };
}
