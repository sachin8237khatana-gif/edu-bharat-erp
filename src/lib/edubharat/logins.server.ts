import "@tanstack/react-start/server-only";
import { randomBytes } from "node:crypto";
import { getSql, type Sql } from "@/lib/db";
import { day, log, officeOf, superAdmin, text, type Row } from "./access.server";
import { createCredentialUser, tempPassword } from "./credentials.server";
import { formatOrgCode, parseOrgCode } from "./org-code";

/** Accounts this app made itself. Only these can be given a new password by a school. */
export const OURS = "@edubharat.app";
export type Family = "parent" | "student";

/** Made by this app for this exact school. A login from another school is never changed from here. */
export const ofSchool = (email: string, org: string) => email.endsWith(OURS) && email.slice(0, -OURS.length).split(".").includes(org);

export const tail = (value: unknown) => String(value ?? "").replace(/\D/g, "").slice(-10);

export async function liveSchool(sql: Sql, orgCode: string) {
  const school = (await sql<Row>`select id, org_code, is_live from schools where org_code = ${parseOrgCode(orgCode)}`)[0];
  if (!school || school.is_live !== true) throw new Error("No live school found for this Organization ID.");
  return { id: String(school.id), org: formatOrgCode(String(school.org_code)).replace("-", "").toLowerCase() };
}

export async function setPassword(sql: Sql, userId: string, plain: string) {
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(plain);
  const now = new Date().toISOString();
  const done = await sql`update "account" set password = ${hash}, "updatedAt" = ${now} where "userId" = ${userId} and "providerId" = ${"credential"} returning id`;
  if (!done[0]) {
    await sql`insert into "account" (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") values (${crypto.randomUUID()}, ${userId}, ${"credential"}, ${userId}, ${hash}, ${now}, ${now})`;
  }
  // Whoever is signed in on an old phone has to sign in again.
  await sql`delete from "session" where "userId" = ${userId}`;
}

/** First login, or a new password: the school's code plus the registered mobile. The code stays unused here; accepting it links the child. */
export async function familyStart(input: { orgCode: string; phone: string; code: string; role: Family; password: string }) {
  const phone = tail(input.phone);
  const code = input.code.replace(/[\s-]/g, "").toUpperCase();
  if (phone.length !== 10 || code.length < 8) throw new Error("Enter the registered mobile and the school's code.");
  if (input.password.length < 8 || input.password.length > 72) throw new Error("Use a password of at least 8 characters.");
  const sql = await getSql();
  const school = await liveSchool(sql, input.orgCode);
  const row = (await sql<Row>`
    select i.code, l.id, l.name, l.guardian_name, l.guardian_phone, l.guardian_user_id, l.linked_user_id
    from invites i join learners l on l.id = i.learner_id and l.school_id = i.school_id
    where upper(i.code) = ${code} and i.school_id = ${school.id} and i.role = ${input.role} and i.used_at is null and i.expires_at > now()
  `)[0];
  if (!row || tail(row.guardian_phone) !== phone) throw new Error("This code does not match this school and mobile, or it was used. Ask the office for a new code.");
  const base = `${input.role}.${phone}.${school.org}`;
  const linkedId = String((input.role === "parent" ? row.guardian_user_id : row.linked_user_id) ?? "");
  let account = linkedId ? (await sql<{ id: string; email: string }>`select id, email from "user" where id = ${linkedId}`)[0] : undefined;
  if (account && !ofSchool(account.email, school.org)) throw new Error("This child is linked to a login from outside this school. Sign in with that login.");
  // A parent has one login for every child here. Two students on one mobile each get their own.
  if (!account && input.role === "parent") account = (await sql<{ id: string; email: string }>`select id, email from "user" where email = ${base + OURS}`)[0];
  if (account) {
    await setPassword(sql, account.id, input.password);
    await log(sql, account.id, school.id, "login.reset", input.role);
    return { email: account.email, code: String(row.code) };
  }
  if (input.role === "student") {
    const same = await matching(sql, await familyAccounts(sql, school, phone, "student"), input.password);
    if (same) throw new Error("A brother or sister already uses this password. Choose a different one.");
  }
  const taken = await sql`select id from "user" where email = ${base + OURS}`;
  const email = (taken[0] ? `${base}.${String(row.id).replace(/[^a-z0-9]/gi, "").slice(0, 10).toLowerCase()}` : base) + OURS;
  const made = await createCredentialUser(sql, { name: String((input.role === "parent" ? row.guardian_name : row.name) || "Family"), email, password: input.password, role: input.role });
  if (!made.created) throw new Error("This login already exists. Sign in with your password.");
  return { email, code: String(row.code) };
}

async function familyAccounts(sql: Sql, school: { id: string; org: string }, phone: string, role: Family) {
  return sql.query<{ id: string; email: string }>(
    `select distinct u.id, u.email from "user" u
     left join learners l on l.${role === "parent" ? "guardian_user_id" : "linked_user_id"} = u.id and l.school_id = $1
     where u.email like '%${OURS}' and ((l.id is not null and right(regexp_replace(l.guardian_phone, '\\D', '', 'g'), 10) = $2) or u.email = $3) limit 6`,
    [school.id, phone, `${role}.${phone}.${school.org}${OURS}`],
  );
}

export async function matching(sql: Sql, accounts: { id: string; email: string }[], plain: string) {
  const { verifyPassword } = await import("better-auth/crypto");
  for (const account of accounts) {
    const saved = (await sql<{ password: string | null }>`select password from "account" where "userId" = ${account.id} and "providerId" = ${"credential"}`)[0]?.password;
    if (saved && await verifyPassword({ hash: saved, password: plain })) return account;
  }
  return null;
}

/** Turns a mobile number into the login behind it. The password itself is still checked by the sign-in step. */
export async function familyEmail(input: { orgCode: string; phone: string; role: Family; password: string }) {
  const phone = tail(input.phone);
  if (phone.length !== 10) throw new Error("Enter the 10-digit registered mobile.");
  const sql = await getSql();
  const school = await liveSchool(sql, input.orgCode);
  const accounts = await familyAccounts(sql, school, phone, input.role);
  if (accounts.length < 2) return { email: accounts[0]?.email ?? `${input.role}.${phone}.${school.org}${OURS}` };
  const fails = (await sql<{ n: number }>`select count(*)::int as n from audit_logs where school_id = ${school.id} and action = ${"login.fail"} and detail = ${phone} and created_at > now() - interval '15 minutes'`)[0]!.n;
  if (Number(fails) >= 10) throw new Error("Too many wrong passwords. Wait 15 minutes, or ask the office for a new code.");
  const found = await matching(sql, accounts, input.password);
  if (found) return { email: found.email };
  await log(sql, "guest", school.id, "login.fail", phone);
  throw new Error("Mobile or password is wrong.");
}

/** The office gives a teacher or driver a new temporary password. It is shown once and never stored. */
export async function resetStaff(userId: string, input: { schoolId: string; staffId: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId);
  const row = (await sql<Row>`
    select s.name, s.login_id, s.user_id, u.email from staff s join "user" u on u.id = s.user_id
    where s.id = ${input.staffId} and s.school_id = ${input.schoolId} and s.left_on is null
  `)[0];
  if (!row) throw new Error("This person has no login at this school.");
  if (!ofSchool(String(row.email), formatOrgCode(String(school.org_code ?? "")).replace("-", "").toLowerCase())) throw new Error("This person signs in with their own email. The school cannot change that password.");
  const password = tempPassword();
  await setPassword(sql, String(row.user_id), password);
  await sql`update staff set must_change_password = true where id = ${input.staffId} and school_id = ${input.schoolId}`;
  await log(sql, userId, input.schoolId, "staff.reset", String(row.login_id));
  return { name: String(row.name), loginId: String(row.login_id), password };
}

/** The platform owner gives a school office a new temporary password. */
export async function resetOffice(userId: string, schoolId: string) {
  const sql = await superAdmin(userId);
  const row = (await sql<Row>`
    select u.id, u.email, coalesce(p.is_platform_admin, false) as admin from schools s join "user" u on u.id = s.owner_user_id
    left join profiles p on p.user_id = u.id where s.id = ${schoolId}
  `)[0];
  if (!row) throw new Error("This school has no office login.");
  if (row.admin === true) throw new Error("This school's office is a platform owner login. Change that password from the account menu.");
  const password = tempPassword();
  await setPassword(sql, String(row.id), password);
  await sql`update profiles set must_change_password = true where user_id = ${String(row.id)}`;
  await log(sql, userId, schoolId, "office.reset", String(row.email));
  return { email: String(row.email), password };
}

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(randomBytes(10), (byte) => LETTERS[byte % LETTERS.length]).join("");

/** One parent or student code for every child of a class who has no login yet. A code already given out and still good is shown again. */
export async function classCodes(userId: string, input: { schoolId: string; classLabel: string; role: Family }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const kids = await sql.query<Row>(
    `select l.id, l.name, l.section, l.roll_no, l.guardian_name, l.guardian_phone,
       (select i.code from invites i where i.learner_id = l.id and i.school_id = l.school_id and i.role = $3 and i.used_at is null and i.expires_at > now() + interval '2 days' order by i.expires_at desc limit 1) as code
     from learners l where l.school_id = $1 and l.class_label = $2 and l.${input.role === "parent" ? "guardian_user_id" : "linked_user_id"} is null
     order by l.section, nullif(regexp_replace(l.roll_no, '\\D', '', 'g'), '')::numeric nulls last, l.name limit 400`,
    [input.schoolId, text(input.classLabel, 20), input.role],
  );
  const usable = kids.filter((row) => tail(row.guardian_phone).length === 10);
  const fresh = usable.filter((row) => !row.code).map((row) => { row.code = newCode(); return { code: row.code, id: row.id }; });
  if (fresh.length) {
    await sql.query(
      `insert into invites (code, school_id, owner_user_id, role, expires_at, learner_id)
       select x.code, $1, $2, $3, now() + interval '30 days', x.id from jsonb_to_recordset($4::jsonb) as x(code text, id text)`,
      [input.schoolId, userId, input.role, JSON.stringify(fresh)],
    );
    await log(sql, userId, input.schoolId, "invite.class", `${input.classLabel}: ${fresh.length}`);
  }
  return {
    org: formatOrgCode(String(school.org_code ?? "")), school: String(school.app_display_name || school.name),
    slips: usable.map((row) => ({ id: String(row.id), name: String(row.name), section: String(row.section ?? ""), rollNo: String(row.roll_no ?? ""), phone: tail(row.guardian_phone), code: String(row.code) })),
    noPhone: kids.filter((row) => tail(row.guardian_phone).length !== 10).map((row) => String(row.name)),
  };
}

/** Closes a login the day someone leaves. Their name stays on old registers, slips and timetables. */
export async function staffLeft(userId: string, input: { schoolId: string; staffId: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId);
  const row = (await sql<Row>`select user_id, name from staff where id = ${input.staffId} and school_id = ${input.schoolId} and left_on is null`)[0];
  if (!row) throw new Error("This person is not on the staff list.");
  if (String(row.user_id ?? "") === userId || String(row.user_id ?? "") === String(school.owner_user_id)) throw new Error("The office login cannot remove itself.");
  await sql`update staff set left_on = current_date where id = ${input.staffId} and school_id = ${input.schoolId}`;
  if (row.user_id) {
    await sql`delete from memberships where school_id = ${input.schoolId} and user_id = ${String(row.user_id)} and role in (${"teacher"}, ${"driver"})`;
    const other = await sql`select 1 as ok from memberships where user_id = ${String(row.user_id)} limit 1`;
    if (!other[0]) await sql`delete from "session" where "userId" = ${String(row.user_id)}`;
  }
  await log(sql, userId, input.schoolId, "staff.left", `${row.name} ${day(new Date().toISOString())}`);
  return { ok: true as const };
}
