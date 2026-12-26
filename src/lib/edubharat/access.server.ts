import "@tanstack/react-start/server-only";
import { getSql, type Sql } from "@/lib/db";
import { demoRole } from "./demo-role";
import { teacherSeesClass, writesAllowed } from "./domain";
import { offFeatures } from "./secrets.server";
import { FEATURE_NAMES, type Feature } from "./power";

export type Row = Record<string, unknown>;
type Need = { write?: boolean; feature?: Feature };

export function text(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}
export const day = (value: unknown) => String(value ?? "").slice(0, 10);
export const count = (value: unknown) => Number(value ?? 0);

/** Asked together with the question of who is calling, so a desk opens in one trip to the database. */
async function askSchool(sql: Sql, schoolId: string, need: Need) {
  const [rows, [now], off] = await Promise.all([
    sql<Row>`select *, trial_ends_on::text as trial_text from schools where id = ${schoolId}`,
    sql<{ d: string }>`select (now() at time zone 'Asia/Kolkata')::date::text as d`,
    need.feature ? offFeatures(sql, schoolId) : Promise.resolve<string[]>([]),
  ]);
  return { school: rows[0], today: now!.d, off };
}

function openSchool({ school, today, off }: Awaited<ReturnType<typeof askSchool>>, need: Need) {
  if (!school) throw new Error("School not found.");
  if (need.write) {
    if (!writesAllowed(String(school.status), school.trial_text ? day(school.trial_text) : null, today)) {
      throw new Error(school.status === "suspended" ? "This campus is suspended." : "This campus trial has ended. New records are paused until the plan is renewed.");
    }
  }
  if (need.feature && off.includes(need.feature)) {
    throw new Error(`${FEATURE_NAMES[need.feature][0]} is switched off for this school by Edu Bharat.`);
  }
  return school;
}

/** The school office only. Membership is read from the database for this exact school, never from the browser. */
export async function officeOf(userId: string, schoolId: string, need: Need = {}) {
  const sql = await getSql();
  const [mine, asked] = await Promise.all([
    sql`
      select 1 as ok from schools where id = ${schoolId} and owner_user_id = ${userId}
      union all
      select 1 from memberships where school_id = ${schoolId} and user_id = ${userId} and role = ${"school"}
    `,
    askSchool(sql, schoolId, need),
  ]);
  if (!mine[0]) throw new Error("Only this school's office can open this.");
  return { sql, school: openSchool(asked, need) };
}

/** The office, or a teacher of this school. sees() is true for the classes this login may open. */
export async function staffOf(userId: string, schoolId: string, need: Need = {}) {
  const sql = await getSql();
  const [found, mine, asked] = await Promise.all([
    sql<{ role: string }>`
      select ${"school"} as role from schools where id = ${schoolId} and owner_user_id = ${userId}
      union all
      select role from memberships where school_id = ${schoolId} and user_id = ${userId}
    `,
    sql<{ assigned_classes: string }>`select assigned_classes from staff where school_id = ${schoolId} and user_id = ${userId}`,
    askSchool(sql, schoolId, need),
  ]);
  const roles = found.map((row) => row.role);
  // The demo login holds every role at once. While it is open as a teacher, it is a teacher and not the office.
  const acting = roles.includes("school") && roles.includes("teacher") && asked.school?.is_demo === true && (await demoRole(sql, userId)) === "teacher";
  const office = roles.includes("school") && !acting;
  if (!office && !roles.includes("teacher")) throw new Error("Only this school's office or teachers can open this.");
  const staff = office ? null : mine[0];
  const sees = (label: string) => office || teacherSeesClass(String(staff?.assigned_classes ?? "*"), label);
  return { sql, office, sees, school: openSchool(asked, need) };
}

/** The one child that is open on a parent or student login. The link is checked again on every call. */
export async function childOf(userId: string, need: Need = {}) {
  const sql = await getSql();
  const profile = (await sql<Row>`select active_role, active_school_id, active_learner_id from profiles where user_id = ${userId}`)[0];
  const role = String(profile?.active_role ?? "");
  if (role !== "parent" && role !== "student") throw new Error("Open the student or parent desk.");
  const learner = (await sql.query<Row>(
    `select * from learners where id = $1 and school_id = $2 and ${role === "parent" ? "guardian_user_id" : "linked_user_id"} = $3`,
    [String(profile?.active_learner_id ?? ""), String(profile?.active_school_id ?? ""), userId],
  ))[0];
  if (!learner) throw new Error("No child is linked to this login.");
  const school = openSchool(await askSchool(sql, String(learner.school_id), need), need);
  return { sql, role: role as "parent" | "student", learner, learnerId: String(learner.id), schoolId: String(learner.school_id), classLabel: String(learner.class_label), school };
}

export async function superAdmin(userId: string) {
  const sql = await getSql();
  const rows = await sql`select 1 as ok from profiles where user_id = ${userId} and is_platform_admin = true`;
  if (!rows[0]) throw new Error("Only the platform owner can open this.");
  return sql;
}

export async function log(sql: Sql, userId: string, schoolId: string | null, action: string, detail: string) {
  await sql`insert into audit_logs (id, user_id, school_id, action, detail) values (${crypto.randomUUID()}, ${userId}, ${schoolId}, ${action}, ${detail.slice(0, 240)})`;
}

/** In-app notice, and a phone push where one is set up, to the linked families of one child or one class. */
export async function tellFamilies(sql: Sql, schoolId: string, who: { learnerId?: string; classLabel?: string }, title: string, body: string) {
  const people = await sql.query<{ user_id: string }>(
    `insert into notifications (id, user_id, school_id, title, body)
     select gen_random_uuid()::text, u.user_id, $1, $4, $5 from (
       select distinct unnest(array[guardian_user_id, linked_user_id]) as user_id from learners
       where school_id = $1 and ($2::text is null or id = $2) and ($3::text is null or class_label = $3)
     ) u where u.user_id is not null returning user_id`,
    [schoolId, who.learnerId ?? null, who.classLabel ?? null, title.slice(0, 80), body.slice(0, 180)],
  );
  const { sendPush } = await import("./push.server");
  await sendPush(people.map((row) => row.user_id), title, body.slice(0, 160));
}
