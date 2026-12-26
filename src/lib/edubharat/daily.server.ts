import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";
import { demoRole } from "./demo-role";

type Row = Record<string, unknown>;
type Sql = Awaited<ReturnType<typeof getSql>>;

async function roleAt(sql: Sql, userId: string, schoolId: string) {
  const owned = await sql`select id, is_demo from schools where id = ${schoolId} and owner_user_id = ${userId}`;
  if (owned[0]) return owned[0].is_demo === true ? await demoRole(sql, userId) : "school";
  const member = await sql<{ role: string }>`select role from memberships where user_id = ${userId} and school_id = ${schoolId}`;
  return member[0]?.role ?? "";
}

function monthDay(value: string): string {
  const iso = value.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso.slice(5);
  return "";
}

export async function dailyHome(userId: string, schoolId: string) {
  const sql = await getSql();
  const role = await roleAt(sql, userId, schoolId);
  if (role !== "school" && role !== "teacher") throw new Error("Open the school desk.");
  const [[school], learners] = await Promise.all([
    sql<Row>`select name, app_display_name, district, udise_code from schools where id = ${schoolId}`,
    sql<Row>`select name, class_label, dob, guardian_phone from learners where school_id = ${schoolId}`,
  ]);
  const absent = await sql<Row>`
    select l.name, l.class_label from attendance_marks a
    join learners l on l.id = a.learner_id
    where a.school_id = ${schoolId} and a.day = current_date and a.status = ${"absent"}
    order by l.class_label, l.name limit 15
  `;
  const [absentCount, presentCount, fees] = await Promise.all([
    sql<{ n: number }>`
      select count(*)::int as n from attendance_marks where school_id = ${schoolId} and day = current_date and status = ${"absent"}
    `,
    sql<{ n: number }>`
      select count(*)::int as n from attendance_marks where school_id = ${schoolId} and day = current_date and status = ${"present"}
    `,
    sql<{ n: number; rupees: number }>`
      select count(*)::int as n, coalesce(sum(amount_paise), 0)::bigint / 100 as rupees
      from fee_invoices where school_id = ${schoolId} and status <> ${"paid"}
    `,
  ]);
  const month = new Date().toISOString().slice(5, 7);
  const birthdays = learners
    .filter((row) => monthDay(String(row.dob ?? "")).startsWith(month))
    .slice(0, 12)
    .map((row) => ({ name: String(row.name), classLabel: String(row.class_label), day: monthDay(String(row.dob ?? "")) }));
  const staffMarks = await sql<Row>`
    select s.name, a.status from staff_attendance a
    join staff s on s.id = a.staff_id
    where a.school_id = ${schoolId} and a.day = current_date
  `;
  const away = staffMarks.filter((row) => row.status === "absent").map((row) => String(row.name));
  const cover = staffMarks.filter((row) => row.status === "present").map((row) => String(row.name));
  const withPhone = learners.filter((row) => String(row.guardian_phone ?? "").replace(/\D/g, "").length >= 10).length;
  const withDob = learners.filter((row) => monthDay(String(row.dob ?? ""))).length;
  const withClass = learners.filter((row) => String(row.class_label ?? "").trim()).length;
  const total = learners.length || 1;
  const schoolBits = [school?.district, school?.udise_code].filter(Boolean).length;
  const readiness = Math.round(((withPhone + withDob + withClass) / (total * 3)) * 80 + schoolBits * 10);
  const slots = await sql<Row>`
    select p.id, p.day, p.label, p.status, l.name from ptm_slots p
    left join learners l on l.id = p.learner_id
    where p.school_id = ${schoolId} and p.day >= current_date order by p.day, p.label limit 20
  `;
  const name = String(school?.app_display_name || school?.name || "School");
  const summary = [
    `${name} evening note`,
    `Present ${Number(presentCount[0]?.n ?? 0)}, absent ${Number(absentCount[0]?.n ?? 0)}`,
    ...(role === "school" ? [`Pending fee invoices ${Number(fees[0]?.n ?? 0)}, about ₹${Math.round(Number(fees[0]?.rupees ?? 0))}`] : []),
    `Data readiness ${Math.min(100, readiness)}%`,
    "Counts only. No child list is in this note.",
  ].join("\n");
  return {
    absent: absent.map((row) => ({ name: String(row.name), classLabel: String(row.class_label) })),
    absentCount: Number(absentCount[0]?.n ?? 0),
    presentCount: Number(presentCount[0]?.n ?? 0),
    // School money stays with the office.
    feeCount: role === "school" ? Number(fees[0]?.n ?? 0) : null,
    feeRupees: role === "school" ? Math.round(Number(fees[0]?.rupees ?? 0)) : 0,
    birthdays,
    away,
    cover,
    readiness: Math.min(100, readiness),
    slots: slots.map((row) => ({ id: String(row.id), day: String(row.day).slice(0, 10), label: String(row.label), status: String(row.status), student: String(row.name ?? "") })),
    summary,
  };
}

export async function makePickupCode(userId: string) {
  const sql = await getSql();
  const profile = (await sql<Row>`select active_role, active_school_id, active_learner_id from profiles where user_id = ${userId}`)[0];
  if (String(profile?.active_role) !== "parent") throw new Error("Only the linked parent can make a pickup code.");
  const schoolId = String(profile?.active_school_id || "");
  const learnerId = String(profile?.active_learner_id || "");
  const child = await sql`select id from learners where id = ${learnerId} and school_id = ${schoolId} and guardian_user_id = ${userId}`;
  if (!child[0]) throw new Error("This login is not linked to that child.");
  const code = String(Math.floor(1000 + Math.random() * 9000));
  await sql`
    insert into pickup_codes (id, school_id, learner_id, code, expires_at)
    values (${crypto.randomUUID()}, ${schoolId}, ${learnerId}, ${code}, now() + interval '2 hours')
  `;
  return { code, expiresIn: "2 hours" };
}

export async function verifyPickupCode(userId: string, schoolId: string, code: string) {
  const sql = await getSql();
  const role = await roleAt(sql, userId, schoolId);
  if (role !== "school" && role !== "teacher") throw new Error("Only school staff can check a pickup code.");
  const clean = code.replace(/\D/g, "").slice(0, 4);
  const row = (await sql<Row>`
    select p.id, l.name from pickup_codes p
    join learners l on l.id = p.learner_id
    where p.school_id = ${schoolId} and p.code = ${clean} and p.used_at is null and p.expires_at > now()
    order by p.expires_at limit 1
  `)[0];
  if (!row) throw new Error("No active pickup code matches.");
  await sql`update pickup_codes set used_at = now() where id = ${String(row.id)}`;
  return { ok: true as const, student: String(row.name) };
}

export async function addPtmSlot(userId: string, schoolId: string, day: string, label: string) {
  const sql = await getSql();
  if ((await roleAt(sql, userId, schoolId)) !== "school") throw new Error("Only the office can open a PTM slot.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || label.trim().length < 2) throw new Error("Pick a date and a time.");
  await sql`
    insert into ptm_slots (id, school_id, day, label) values (${crypto.randomUUID()}, ${schoolId}, ${day}, ${label.trim().slice(0, 40)})
  `;
  return { ok: true as const };
}

export async function bookPtm(userId: string, slotId: string) {
  const sql = await getSql();
  const profile = (await sql<Row>`select active_role, active_school_id, active_learner_id from profiles where user_id = ${userId}`)[0];
  if (String(profile?.active_role) !== "parent") throw new Error("Only a parent can book a PTM slot.");
  const schoolId = String(profile?.active_school_id || "");
  const learnerId = String(profile?.active_learner_id || "");
  const child = await sql`select id from learners where id = ${learnerId} and school_id = ${schoolId} and guardian_user_id = ${userId}`;
  if (!child[0]) throw new Error("This login is not linked to that child.");
  const slot = await sql`select id from ptm_slots where id = ${slotId} and school_id = ${schoolId} and status = ${"open"}`;
  if (!slot[0]) throw new Error("That slot is gone.");
  await sql`
    update ptm_slots set learner_id = ${learnerId}, booked_by = ${userId}, status = ${"booked"}
    where id = ${slotId} and status = ${"open"}
  `;
  return { ok: true as const };
}

export async function openSlots(userId: string) {
  const sql = await getSql();
  const profile = (await sql<Row>`select active_school_id, active_role from profiles where user_id = ${userId}`)[0];
  if (String(profile?.active_role) !== "parent" && String(profile?.active_role) !== "student") throw new Error("Open the family desk.");
  const schoolId = String(profile?.active_school_id || "");
  const rows = await sql<Row>`
    select id, day, label, status from ptm_slots
    where school_id = ${schoolId} and day >= current_date and status = ${"open"} order by day, label limit 20
  `;
  return rows.map((row) => ({ id: String(row.id), day: String(row.day).slice(0, 10), label: String(row.label) }));
}

export async function practicePlan(userId: string) {
  const sql = await getSql();
  const profile = (await sql<Row>`select active_role, active_school_id, active_learner_id from profiles where user_id = ${userId}`)[0];
  const role = String(profile?.active_role || "");
  const schoolId = String(profile?.active_school_id || "");
  const learnerId = String(profile?.active_learner_id || "");
  if (role !== "parent" && role !== "student") throw new Error("Open the family desk.");
  const column = role === "parent" ? "guardian_user_id" : "linked_user_id";
  const child = (await sql.query<Row>(`select id, name from learners where school_id = $1 and id = $2 and ${column} = $3`, [schoolId, learnerId, userId]))[0];
  if (!child) return { name: "", lines: ["No linked child."] };
  const marks = await sql<Row>`
    select a.subject, round(avg(s.marks * 100.0 / nullif(a.max_marks, 0)))::int as pct
    from assessment_scores s join assessments a on a.id = s.assessment_id
    where s.school_id = ${schoolId} and s.learner_id = ${String(child.id)}
    group by a.subject
  `;
  const weak = marks.filter((row) => Number(row.pct ?? 100) < 50);
  const lines = weak.length
    ? weak.map((row) => `${String(row.subject)}: 20 minutes of practice. Last average ${Number(row.pct)}%. A teacher should check this plan.`)
    : ["No subject is under 50% on saved marks. Keep the regular homework."];
  return { name: String(child.name), lines };
}

export async function fileTicket(userId: string, body: string) {
  const text = body.trim().slice(0, 500);
  if (text.length < 4) throw new Error("Write the problem.");
  const sql = await getSql();
  const profile = (await sql<Row>`select active_school_id from profiles where user_id = ${userId}`)[0];
  await sql`
    insert into support_tickets (id, school_id, user_id, body)
    values (${crypto.randomUUID()}, ${profile?.active_school_id ? String(profile.active_school_id) : null}, ${userId}, ${text})
  `;
  return { ok: true as const };
}

export async function listTickets(userId: string) {
  const sql = await getSql();
  const admin = await sql`select user_id from profiles where user_id = ${userId} and is_platform_admin = true`;
  if (!admin[0]) throw new Error("Support tickets are for the platform owner.");
  const rows = await sql<Row>`
    select t.id, t.body, t.status, t.created_at, s.name from support_tickets t
    left join schools s on s.id = t.school_id
    order by t.created_at desc limit 30
  `;
  return rows.map((row) => ({ id: String(row.id), body: String(row.body), status: String(row.status), school: String(row.name ?? "No school"), at: String(row.created_at) }));
}

export async function closeTicket(userId: string, ticketId: string) {
  const sql = await getSql();
  const admin = await sql`select user_id from profiles where user_id = ${userId} and is_platform_admin = true`;
  if (!admin[0]) throw new Error("Only the platform owner can close a ticket.");
  await sql`update support_tickets set status = ${"closed"} where id = ${ticketId}`;
  return { ok: true as const };
}
