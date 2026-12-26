import "@tanstack/react-start/server-only";
import { createHash, randomBytes } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";
import { getSql, type Sql } from "@/lib/db";
import { count, day, log, officeOf, tellFamilies, type Row } from "./access.server";
import { createCredentialUser, tempPassword } from "./credentials.server";
import { birthDay, codeFrom, FAMILY_MAX, registerKey } from "./entry";
import { liveSchool, matching, OURS, ofSchool, setPassword, tail, type Family } from "./logins.server";
import { giveNumbers } from "./numbers.server";
import { formatOrgCode } from "./org-code";
import { classSort } from "./power";
import type { WaLang } from "./whatsapp";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
type School = { id: string; org: string };
const NO_MATCH = "This does not match the school's register. Check the class, the register number and the birth date.";

/* ---------- Wrong tries ---------- */

const visitor = () => hash(`eb:${(getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for") ?? "local").split(",")[0]!.trim()}`).slice(0, 24);

/** Stops guessing: a few wrong tries for one child, and more for one phone or network, because a school's computer room shares one. */
async function guard(sql: Sql, keys: [string, number][], line = "Too many wrong tries. Wait 15 minutes, or ask the office for a login code.") {
  for (const [key, most] of keys) {
    const n = count((await sql<{ n: number }>`select count(*)::int as n from login_tries where key = ${key} and created_at > now() - interval '15 minutes'`)[0]?.n);
    if (n >= most) throw new Error(line);
  }
}
async function miss(sql: Sql, keys: [string, number][]) {
  for (const [key] of keys) await sql`insert into login_tries (id, key) values (${crypto.randomUUID()}, ${key})`;
  await sql`delete from login_tries where created_at < now() - interval '1 day'`;
}

/* ---------- The school's own front door ---------- */

/** Everything a visitor sees after typing the Organization ID: the school, its public page if there is one, and its logins. */
export async function schoolDoor(orgCode: string) {
  const [{ lookupOrg }, { openSite }, { otpReady }, { socialLinks }, sql] = await Promise.all([import("./platform-api.server"), import("./studio.server"), import("./whatsapp.server"), import("./social.server"), getSql()]);
  const inside = async () => {
    const school = await liveSchool(sql, orgCode);
    return Promise.all([
      sql<Row>`select board_id, medium, academic_year from schools where id = ${school.id}`,
      sql<{ c: string }>`select distinct class_label as c from learners where school_id = ${school.id}`,
      socialLinks(sql, school.id),
    ]);
  };
  const [card, [[found], labels, social], page, otp] = await Promise.all([lookupOrg(orgCode), inside(), openSite(orgCode), otpReady(sql, "hi")]);
  const row = found!;
  const classes = labels.map((item) => item.c).sort(classSort);
  return {
    ...card, board: String(row.board_id ?? "").toUpperCase(), medium: String(row.medium ?? ""), year: String(row.academic_year ?? ""), classes, otp: Boolean(otp), social,
    page: page ? { line: page.site.line, about: page.site.about, facilities: page.site.facilities, principal: page.site.principal, message: page.site.message, timings: page.site.timings, address: page.site.address, phone: page.site.phone, admission: page.site.admission, photos: page.photos.slice(0, 8), notices: page.notices.slice(0, 3) } : null,
  };
}

/* ---------- Students: register number, class and birth date ---------- */

/** One child of this school by the number in the register. Until the office writes a register number, the roll number in that class works. */
async function childBy(sql: Sql, school: School, register: string, classLabel: string) {
  const key = registerKey(register);
  if (!key) return [];
  return sql.query<Row>(
    `select l.id, l.name, l.dob, l.guardian_phone, l.linked_user_id, coalesce(g.admission_no, '') as admission_no from learners l left join learner_gov g on g.learner_id = l.id
     where l.school_id = $1 and l.sample is not true and ($3 = '' or l.class_label = $3)
       and (replace(upper(coalesce(g.admission_no, '')), ' ', '') = $2 or ($3 <> '' and coalesce(g.admission_no, '') = '' and replace(upper(l.roll_no), ' ', '') = $2)) limit 4`,
    [school.id, key, classLabel.trim().slice(0, 20)],
  );
}

async function loginOf(sql: Sql, userId: unknown, org: string) {
  if (!userId) return null;
  const user = (await sql<{ id: string; email: string }>`select id, email from "user" where id = ${String(userId)}`)[0];
  if (user && !ofSchool(user.email, org)) throw new Error("This child is linked to a login from outside this school. Sign in with that login.");
  return user ?? null;
}

/** First login without any code. A right answer gives a ten-minute ticket for making a password, never a session. */
export async function studentCheck(input: { orgCode: string; register: string; classLabel: string; dob: string }) {
  const sql = await getSql();
  const school = await liveSchool(sql, input.orgCode);
  const born = birthDay(input.dob);
  if (!input.classLabel) throw new Error("Choose the class.");
  if (!registerKey(input.register) || !born) throw new Error("Write the register number and the birth date.");
  const keys: [string, number][] = [[`dob:${school.id}:${registerKey(input.register)}`, 5], [`net:${visitor()}`, 30]];
  await guard(sql, keys, "Too many wrong tries. Use the WhatsApp code, or wait 15 minutes.");
  const found = (await childBy(sql, school, input.register, input.classLabel)).filter((row) => birthDay(row.dob) === born);
  if (found.length !== 1) { await miss(sql, keys); throw new Error(NO_MATCH); }
  const child = found[0]!;
  // After the first time only the password or a WhatsApp code opens the login. A birth date is known to too many people.
  if (await loginOf(sql, child.linked_user_id, school.org)) throw new Error("This student already has a password. Write it, or use the WhatsApp code if it is forgotten.");
  const ticket = randomBytes(24).toString("base64url");
  await sql`delete from login_tickets where expires_at < now() or learner_id = ${String(child.id)}`;
  await sql`insert into login_tickets (hash, school_id, learner_id, expires_at) values (${hash(ticket)}, ${school.id}, ${String(child.id)}, now() + interval '10 minutes')`;
  if (!child.admission_no) await giveNumbers(sql, school.id, [String(child.id)]);
  const number = (await sql<{ n: string }>`select admission_no as n from learner_gov where learner_id = ${String(child.id)}`)[0]?.n ?? "";
  return { ticket, name: String(child.name), register: number };
}

async function studentLogin(sql: Sql, school: School, child: Row, password: string) {
  const id = String(child.id);
  const email = `student.${id.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 24)}.${school.org}${OURS}`;
  const made = await createCredentialUser(sql, { name: String(child.name), email, password, role: "student" });
  if (!made.created) await setPassword(sql, made.userId, password);
  await link(sql, school, made.userId, "student", [id]);
  return { userId: made.userId, email };
}

/** Ties a login to its children and opens it on this school. A child already tied to somebody else is left alone. */
async function link(sql: Sql, school: School, userId: string, role: Family, ids: string[]) {
  const column = role === "parent" ? "guardian_user_id" : "linked_user_id";
  await sql.query(`update learners set ${column} = $1 where school_id = $2 and id in (select jsonb_array_elements_text($3::jsonb)) and (${column} is null or ${column} = '' or ${column} = $1)`, [userId, school.id, JSON.stringify(ids)]);
  await sql`insert into memberships (id, user_id, school_id, role) values (${crypto.randomUUID()}, ${userId}, ${school.id}, ${role}) on conflict (user_id, school_id, role) do nothing`;
  await sql`update profiles set active_school_id = ${school.id}, active_role = ${role}, active_learner_id = case when active_learner_id in (select jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)) then active_learner_id else ${ids[0] ?? null} end where user_id = ${userId}`;
}

export async function studentPassword(input: { ticket: string; password: string }) {
  if (input.password.length < 8 || input.password.length > 72) throw new Error("Use a password of at least 8 characters.");
  const sql = await getSql();
  const pass = (await sql<{ learner_id: string; school_id: string }>`delete from login_tickets where hash = ${hash(input.ticket)} and expires_at > now() returning learner_id, school_id`)[0];
  if (!pass) throw new Error("This took too long. Start again with the register number.");
  const row = (await sql<Row>`select l.id, l.name, l.linked_user_id, s.org_code from learners l join schools s on s.id = l.school_id where l.id = ${pass.learner_id} and l.school_id = ${pass.school_id} and s.is_live = true`)[0];
  if (!row || row.linked_user_id) throw new Error("This student already has a password. Write it, or use the WhatsApp code if it is forgotten.");
  const school = await liveSchool(sql, String(row.org_code));
  const { userId, email } = await studentLogin(sql, school, row, input.password);
  await log(sql, userId, school.id, "login.first", "birth date");
  // The parent hears of it, so a login made by somebody else is noticed the same day.
  await tellFamilies(sql, school.id, { learnerId: String(row.id) }, "Student login", `${row.name} made a login today. If this was not your child, tell the school office.`);
  return { email };
}

/** Register number and password. The password itself is checked again by the sign-in step. */
export async function studentEmail(input: { orgCode: string; register: string; password: string }) {
  const sql = await getSql();
  const school = await liveSchool(sql, input.orgCode);
  const key = registerKey(input.register);
  if (!key) throw new Error("Write the register number.");
  const keys: [string, number][] = [[`pass:${school.id}:${key}`, 10], [`net:${visitor()}`, 60]];
  await guard(sql, keys, "Too many wrong passwords. Wait 15 minutes, or use the WhatsApp code.");
  // Brothers and sisters never share a register number. A mobile number is accepted too, for logins made earlier.
  const phone = tail(input.register);
  const accounts = await sql.query<{ id: string; email: string }>(
    `select distinct u.id, u.email from learners l join "user" u on u.id = l.linked_user_id left join learner_gov g on g.learner_id = l.id
     where l.school_id = $1 and u.email like '%${OURS}' and (replace(upper(coalesce(g.admission_no, '')), ' ', '') = $2 or (length($3) = 10 and right(regexp_replace(l.guardian_phone, '\\D', '', 'g'), 10) = $3)) limit 6`, [school.id, key, phone],
  );
  const found = await matching(sql, accounts, input.password);
  if (!found) { await miss(sql, keys); throw new Error("Register number or password is wrong. First time here? Use the birth date."); }
  return { email: found.email };
}

/* ---------- WhatsApp code: a student by register number, a parent by mobile ---------- */

async function whoFor(sql: Sql, school: School, role: Family, who: string, classLabel: string): Promise<{ phone: string; children: Row[] }> {
  const children = role === "student"
    ? await childBy(sql, school, who, classLabel)
    : tail(who).length === 10
      ? await sql.query<Row>(`select id, name, guardian_name, guardian_phone, guardian_user_id from learners where school_id = $1 and sample is not true and right(regexp_replace(guardian_phone, '\\D', '', 'g'), 10) = $2 order by class_label, name limit 40`, [school.id, tail(who)])
      : [];
  const phone = children.length && (role === "parent" || children.length === 1) ? tail(children[0]!.guardian_phone) : "";
  return { phone: /^[6-9]\d{9}$/.test(phone) ? phone : "", children };
}

export async function codeSend(input: { orgCode: string; role: Family; who: string; classLabel: string; lang: WaLang }) {
  const sql = await getSql();
  const school = await liveSchool(sql, input.orgCode);
  const wa = await import("./whatsapp.server");
  const row = (await sql<Row>`select sample, is_demo, phone from schools where id = ${school.id}`)[0]!;
  const lang = wa.isDemo(row) ? null : await wa.otpReady(sql, input.lang);
  if (!lang) throw new Error("WhatsApp codes are not switched on yet. Ask the office for a login code.");
  const keys: [string, number][] = [[`ask:${school.id}:${registerKey(input.who)}`, 6], [`net:${visitor()}`, 30]];
  await guard(sql, keys);
  const { phone, children } = await whoFor(sql, school, input.role, input.who, input.classLabel);
  if (!phone) { await miss(sql, keys); throw new Error(input.role === "parent" ? "This mobile is not in the school's register. Ask the office to write it." : "No student with this register number and class has a mobile in the register. Ask the office."); }
  if (input.role === "parent" && children.length > FAMILY_MAX) throw new Error("This mobile is written for many children. Ask the office to correct it first.");
  const past = (await sql<{ hour: number; day: number; last: number | null }>`
    select count(*) filter (where created_at > now() - interval '1 hour')::int as hour, count(*)::int as day, extract(epoch from now() - max(created_at))::int as last
    from phone_otp_codes where phone = ${phone} and created_at > now() - interval '24 hours'
  `)[0];
  if (past?.last != null && past.last < 60) throw new Error("A code was sent just now. Wait one minute before asking again.");
  if (count(past?.hour) >= 3 || count(past?.day) >= 6) throw new Error("Too many codes for this mobile today. Ask the office for a login code.");
  const code = codeFrom(randomBytes(4));
  const id = crypto.randomUUID();
  await sql`insert into phone_otp_codes (id, school_id, phone, purpose, otp_hash, expires_at) values (${id}, ${school.id}, ${phone}, ${`${input.role}:${input.role === "student" ? String(children[0]!.id) : ""}`}, ${hash(`${id}:${code}`)}, now() + interval '10 minutes')`;
  try {
    await wa.sendOtp(sql, school.id, String(children[0]!.id), phone, code, lang);
  } catch (error) {
    await sql`delete from phone_otp_codes where id = ${id}`;
    throw error;
  }
  return { id, tail: phone.slice(-4) };
}

/** A right code opens the login itself. The first time it also makes the login, and a parent gets every child on that mobile. */
export async function codeCheck(input: { orgCode: string; role: Family; id: string; code: string }) {
  const sql = await getSql();
  const school = await liveSchool(sql, input.orgCode);
  const row = (await sql<Row>`
    update phone_otp_codes set attempts = attempts + 1 where id = ${input.id} and school_id = ${school.id} and used_at is null and expires_at > now() and attempts < 5 returning phone, purpose, otp_hash
  `)[0];
  if (!row || !String(row.purpose).startsWith(`${input.role}:`)) throw new Error("This code is finished. Ask for a new one.");
  if (hash(`${input.id}:${input.code.replace(/\D/g, "")}`) !== row.otp_hash) throw new Error("The code is wrong. Look at the last message on WhatsApp.");
  const used = await sql`update phone_otp_codes set used_at = now() where id = ${input.id} and used_at is null returning id`;
  if (!used[0]) throw new Error("This code is finished. Ask for a new one.");
  const phone = String(row.phone);
  let userId = "";
  let fresh = false;
  if (input.role === "student") {
    const child = (await sql<Row>`select id, name, linked_user_id, guardian_phone from learners where id = ${String(row.purpose).slice("student:".length)} and school_id = ${school.id}`)[0];
    if (!child || tail(child.guardian_phone) !== phone) throw new Error("The mobile was changed at the school. Ask for a new code.");
    const old = await loginOf(sql, child.linked_user_id, school.org);
    fresh = !old;
    userId = old?.id ?? (await studentLogin(sql, school, child, tempPassword() + tempPassword())).userId;
    if (old) await link(sql, school, userId, "student", [String(child.id)]);
  } else {
    const { children } = await whoFor(sql, school, "parent", phone, "");
    if (!children.length || children.length > FAMILY_MAX) throw new Error("The mobile was changed at the school. Ask for a new code.");
    const linked = children.map((child) => String(child.guardian_user_id ?? "")).find(Boolean);
    const old = (await loginOf(sql, linked, school.org)) ?? (await sql<{ id: string }>`select id from "user" where email = ${`parent.${phone}.${school.org}${OURS}`}`)[0];
    fresh = !old;
    userId = old?.id ?? (await createCredentialUser(sql, { name: String(children[0]!.guardian_name || "Parent"), email: `parent.${phone}.${school.org}${OURS}`, password: tempPassword() + tempPassword(), role: "parent" })).userId;
    await link(sql, school, userId, "parent", children.map((child) => String(child.id)));
  }
  await log(sql, userId, school.id, "login.code", input.role);
  const { auth, doorHash } = await import("@/lib/auth/server");
  const context = await auth.$context;
  const session = await context.internalAdapter.createSession(userId);
  const token = randomBytes(24).toString("base64url");
  await context.internalAdapter.createVerificationValue({ value: session.token, identifier: `one-time-token:${doorHash(token)}`, expiresAt: new Date(Date.now() + 120_000) });
  return { token, fresh };
}

/** A new password after a WhatsApp login. The old one is not asked, so the code must be fresh. */
export async function newPassword(userId: string, password: string) {
  if (password.length < 8 || password.length > 72) throw new Error("Use a password of at least 8 characters.");
  const sql = await getSql();
  const recent = await sql`select 1 as ok from audit_logs where user_id = ${userId} and action = ${"login.code"} and created_at > now() - interval '15 minutes' limit 1`;
  if (!recent[0]) throw new Error("Sign in with a WhatsApp code again, then make the password.");
  const { hashPassword } = await import("better-auth/crypto");
  await sql`update "account" set password = ${await hashPassword(password)}, "updatedAt" = ${new Date().toISOString()} where "userId" = ${userId} and "providerId" = ${"credential"}`;
  await sql`delete from audit_logs where user_id = ${userId} and action = ${"login.code"}`;
  await log(sql, userId, null, "login.password", day(new Date().toISOString()));
  return { ok: true as const };
}

/** Paper slips for a class: with the register number and the birth date a student needs no code at all. */
export async function studentSlips(userId: string, input: { schoolId: string; classLabel: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const kids = await sql<{ id: string }>`select id from learners where school_id = ${input.schoolId} and class_label = ${input.classLabel}`;
  await giveNumbers(sql, input.schoolId, kids.map((row) => row.id));
  const rows = await sql.query<Row>(
    `select l.id, l.name, l.section, l.roll_no, l.dob, l.linked_user_id, g.admission_no from learners l left join learner_gov g on g.learner_id = l.id where l.school_id = $1 and l.class_label = $2
     order by l.section, nullif(regexp_replace(l.roll_no, '\\D', '', 'g'), '')::numeric nulls last, l.name limit 400`, [input.schoolId, input.classLabel]);
  return {
    org: formatOrgCode(String(school.org_code ?? "")), school: String(school.app_display_name || school.name),
    slips: rows.map((row) => ({ id: String(row.id), name: String(row.name), section: String(row.section ?? ""), rollNo: String(row.roll_no ?? ""), register: String(row.admission_no ?? ""), born: Boolean(birthDay(row.dob)), hasLogin: Boolean(row.linked_user_id) })),
  };
}
