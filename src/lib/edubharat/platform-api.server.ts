import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";
import { createCredentialUser, tempPassword } from "./credentials.server";
import { assignOrg } from "./identity-api";
import { formatOrgCode, parseOrgCode } from "./org-code";
import { driverLoginId, teacherLoginId } from "./org";
import { PRINCE_DEMO } from "./prince";

type Row = Record<string, unknown>;
type Sql = Awaited<ReturnType<typeof getSql>>;

const COVER = "/photos/classroom.webp";

function logoValue(value: string): string {
  if (value.startsWith("https://") && value.length < 500) return value;
  if (value.startsWith("data:image/") && value.length < 180_000) return value;
  return "";
}

function schoolCode(stateName: string, org: string): string {
  const state = stateName.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "IND";
  const digits = org.replace(/\D/g, "").padStart(6, "0").slice(-6);
  return `EDU-${state}-${digits}`;
}

function publicSchool(row: Row) {
  const org = formatOrgCode(String(row.org_code ?? ""));
  const cover = String(row.cover_photo_url ?? "");
  const logo = String(row.logo_url ?? "");
  return {
    name: String(row.name),
    displayName: String(row.app_display_name || row.name),
    orgCode: org,
    slug: String(row.slug ?? ""),
    city: String(row.city || row.district || ""),
    district: String(row.district ?? ""),
    stateName: String(row.state_name ?? ""),
    code: schoolCode(String(row.state_name ?? ""), org),
    color: String(row.primary_color || "#145A41"),
    logoUrl: logo.startsWith("https://") || logo.startsWith("data:image/") ? logo : "",
    coverUrl: cover.startsWith("https://") ? cover : COVER,
    roles: {
      management: true,
      teacher: row.role_teacher !== false,
      parent: row.role_parent !== false,
      student: row.role_student !== false,
      driver: row.driver_enabled === true,
    },
  };
}

async function liveByOrg(sql: Sql, orgCode: string) {
  const code = parseOrgCode(orgCode);
  if (!code) return null;
  const rows = await sql<Row>`select * from schools where org_code = ${code} and is_live = true`;
  return rows[0] ?? null;
}

async function assertSuper(sql: Sql, userId: string) {
  const users = await sql<{ email: string }>`select email from "user" where id = ${userId}`;
  const email = String(users[0]?.email ?? "").toLowerCase();
  const allowed = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const profiles = await sql<{ is_platform_admin: boolean }>`
    select is_platform_admin from profiles where user_id = ${userId}
  `;
  const admin = profiles[0]?.is_platform_admin === true;
  if (allowed && email === allowed && !admin) {
    await sql`update profiles set is_platform_admin = ${true} where user_id = ${userId}`;
    return;
  }
  if (!admin) throw new Error("This desk is only for the platform owner.");
}

async function openSchool(
  sql: Sql,
  input: {
    name: string;
    principal: string;
    email: string;
    mobile: string;
    city: string;
    logoUrl: string;
    coverUrl: string;
    color: string;
    board: string;
    teacher: boolean;
    parent: boolean;
    student: boolean;
    driver: boolean;
  },
) {
  const password = tempPassword();
  const account = await createCredentialUser(sql, {
    name: input.principal || input.name,
    email: input.email,
    password,
    role: "school",
  });
  const schoolId = crypto.randomUUID();
  const trial = new Date();
  trial.setDate(trial.getDate() + 14);
  await sql`
    insert into schools (
      id, owner_user_id, name, branch_name, district, state_name, board_id, medium,
      academic_year, plan_id, status, student_cap, founding, sample, phone, trial_ends_on,
      is_live, city, logo_url, cover_photo_url, primary_color, app_display_name,
      role_teacher, role_parent, role_student, driver_enabled
    ) values (
      ${schoolId}, ${account.userId}, ${input.name}, ${"Main campus"}, ${input.city}, ${"Rajasthan"},
      ${input.board === "cbse" ? "cbse" : "rbse"}, ${"Hindi"}, ${"2026-27"}, ${"starter"}, ${"trial"}, ${200}, ${false}, ${false},
      ${input.mobile}, ${trial.toISOString().slice(0, 10)},
      ${true}, ${input.city}, ${input.logoUrl}, ${input.coverUrl || COVER}, ${input.color || "#145A41"}, ${input.name},
      ${input.teacher}, ${input.parent}, ${input.student}, ${input.driver}
    )
  `;
  const org = await assignOrg(sql, schoolId, input.name);
  await sql`
    insert into memberships (id, user_id, school_id, role)
    values (${crypto.randomUUID()}, ${account.userId}, ${schoolId}, ${"school"})
    on conflict (user_id, school_id, role) do nothing
  `;
  await sql`
    update profiles set active_school_id = ${schoolId}, active_role = ${"school"} where user_id = ${account.userId}
  `;
  return {
    schoolId,
    orgCode: formatOrgCode(org.orgCode),
    slug: org.slug,
    email: input.email.trim().toLowerCase(),
    tempPassword: account.created ? password : "",
    existingAccount: !account.created,
  };
}

export async function openOwnerAccount(data: { email: string; password: string; name: string }) {
  const allowed = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase() ?? "";
  if (!allowed) throw new Error("Set SUPER_ADMIN_EMAIL on the host before creating the platform owner.");
  if (data.email !== allowed) throw new Error("This email is not the platform owner.");
  if (data.password.length < 8) throw new Error("Use at least 8 characters.");
  const sql = await getSql();
  const admins = await sql`select user_id from profiles where is_platform_admin = true limit 1`;
  if (admins[0]) throw new Error("A platform owner already exists. Sign in.");
  const account = await createCredentialUser(sql, {
    name: data.name,
    email: data.email,
    password: data.password,
    role: "platform",
  });
  if (!account.created) throw new Error("This email already has an account. Sign in with it.");
  await sql`update profiles set is_platform_admin = ${true}, active_role = ${"platform"} where user_id = ${account.userId}`;
  return { ok: true as const };
}

export async function listLiveSchools() {
  const sql = await getSql();
  const rows = await sql<Row>`
    select name, app_display_name, org_code, slug, city, district, state_name, primary_color, logo_url, cover_photo_url
    from schools where is_live = true and is_demo = false and sample = false and phone <> ${PRINCE_DEMO.mobile} and org_code is not null
    order by name
  `;
  return rows.map(publicSchool);
}

export async function lookupOrg(orgCode: string) {
  const sql = await getSql();
  const row = await liveByOrg(sql, orgCode);
  if (!row) throw new Error("No live school found for this Organization ID.");
  return publicSchool(row);
}

export async function submitSchoolRequest(data: {
  schoolName: string;
  principalName: string;
  city: string;
  mobile: string;
  email: string;
  message: string;
  logoUrl: string;
}) {
  if (!data.schoolName || !data.principalName || !data.city || !data.mobile || !data.email.includes("@")) {
    throw new Error("School name, principal, city, mobile, and email are required.");
  }
  const sql = await getSql();
  const recent = await sql<{ n: number }>`
    select count(*)::int as n from school_requests
    where lower(email) = ${data.email} and created_at > now() - interval '1 day'
  `;
  if (Number(recent[0]?.n ?? 0) >= 3) throw new Error("This email already sent a request today.");
  await sql`
    insert into school_requests (
      id, school_name, principal_name, city, mobile, email, message, logo_url, status
    ) values (
      ${crypto.randomUUID()}, ${data.schoolName}, ${data.principalName}, ${data.city},
      ${data.mobile}, ${data.email}, ${data.message}, ${logoValue(data.logoUrl)}, ${"pending"}
    )
  `;
  return { ok: true as const };
}

export async function superAdminHome(userId: string) {
  const sql = await getSql();
  await assertSuper(sql, userId);
  const [requests, schools] = await Promise.all([
    sql<Row>`
      select id, school_name, principal_name, city, mobile, email, message, status, created_at
      from school_requests order by created_at desc limit 40
    `,
    sql<Row>`
      select id, name, city, district, org_code, slug, is_live, driver_enabled
      from schools order by created_at desc
    `,
  ]);
  return {
    requests: requests.map((row) => ({
      id: String(row.id),
      schoolName: String(row.school_name),
      principalName: String(row.principal_name),
      city: String(row.city),
      mobile: String(row.mobile),
      email: String(row.email),
      message: String(row.message ?? ""),
      status: String(row.status),
    })),
    schools: schools.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      city: String(row.city || row.district || ""),
      orgCode: formatOrgCode(String(row.org_code ?? "")),
      slug: String(row.slug ?? ""),
      live: row.is_live === true,
      driver: row.driver_enabled === true,
    })),
  };
}

export async function approveSchool(
  userId: string,
  data: { requestId: string; board: string; color: string; coverUrl: string; teacher: boolean; parent: boolean; student: boolean; driver: boolean },
) {
  const sql = await getSql();
  await assertSuper(sql, userId);
  const rows = await sql<Row>`select * from school_requests where id = ${data.requestId} and status = ${"pending"}`;
  const request = rows[0];
  if (!request) throw new Error("That request is no longer pending.");
  const opened = await openSchool(sql, {
    name: String(request.school_name),
    principal: String(request.principal_name),
    email: String(request.email),
    mobile: String(request.mobile),
    city: String(request.city),
    logoUrl: logoValue(String(request.logo_url ?? "")),
    coverUrl: data.coverUrl,
    color: data.color,
    board: data.board,
    teacher: data.teacher,
    parent: data.parent,
    student: data.student,
    driver: data.driver,
  });
  await sql`
    update school_requests set status = ${"approved"}, school_id = ${opened.schoolId} where id = ${data.requestId}
  `;
  return { ok: true as const, ...opened };
}

export async function rejectSchool(userId: string, requestId: string) {
  const sql = await getSql();
  await assertSuper(sql, userId);
  await sql`update school_requests set status = ${"rejected"} where id = ${requestId} and status = ${"pending"}`;
  return { ok: true as const };
}

export async function addSchool(
  userId: string,
  data: { name: string; principal: string; email: string; mobile: string; city: string; board: string; color: string; coverUrl: string; logoUrl: string },
) {
  const sql = await getSql();
  await assertSuper(sql, userId);
  if (!data.name || !data.email.includes("@") || !data.city) throw new Error("Name, email, and city are required.");
  const opened = await openSchool(sql, { ...data, teacher: true, parent: true, student: true, driver: false });
  return { ok: true as const, ...opened };
}

export async function setSchoolLive(userId: string, schoolId: string, live: boolean) {
  const sql = await getSql();
  await assertSuper(sql, userId);
  await sql`update schools set is_live = ${live} where id = ${schoolId}`;
  return { ok: true as const };
}

export async function resolveTeacher(orgCode: string, teacherId: string) {
  const sql = await getSql();
  const school = await liveByOrg(sql, orgCode);
  if (!school) throw new Error("No live school found for this Organization ID.");
  const staff = await sql<{ email: string }>`
    select u.email from staff s
    join "user" u on u.id = s.user_id
    where s.school_id = ${String(school.id)} and upper(s.login_id) = ${teacherId} and s.left_on is null
  `;
  if (!staff[0]) throw new Error("Teacher ID was not found at this school.");
  return { email: staff[0].email };
}

export async function markPasswordChanged(userId: string) {
  const sql = await getSql();
  await sql`update staff set must_change_password = ${false} where user_id = ${userId}`;
  await sql`update profiles set must_change_password = ${false} where user_id = ${userId}`;
  return { ok: true as const };
}

export async function provisionTeacher(
  sql: Sql,
  input: { schoolId: string; ownerUserId: string; name: string; roleTitle: string; subjects: string; assignedClasses: string; orgCode: string },
) {
  const password = tempPassword();
  let loginId = "";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = teacherLoginId();
    const taken = await sql`select id from staff where school_id = ${input.schoolId} and login_id = ${candidate}`;
    if (!taken[0]) {
      loginId = candidate;
      break;
    }
  }
  if (!loginId) throw new Error("Could not assign a teacher ID.");
  const org = formatOrgCode(input.orgCode).replace("-", "").toLowerCase();
  const email = `teacher.${loginId.toLowerCase()}.${org}@edubharat.app`;
  const account = await createCredentialUser(sql, {
    name: input.name,
    email,
    password,
    role: "teacher",
  });
  if (!account.created) throw new Error("That teacher login already exists.");
  const staffId = crypto.randomUUID();
  await sql`
    insert into staff (
      id, school_id, owner_user_id, name, role_title, subjects, assigned_classes, login_id, user_id, must_change_password
    ) values (
      ${staffId}, ${input.schoolId}, ${input.ownerUserId}, ${input.name}, ${input.roleTitle},
      ${input.subjects}, ${input.assignedClasses}, ${loginId}, ${account.userId}, ${true}
    )
  `;
  await sql`
    insert into memberships (id, user_id, school_id, role)
    values (${crypto.randomUUID()}, ${account.userId}, ${input.schoolId}, ${"teacher"})
    on conflict (user_id, school_id, role) do nothing
  `;
  await sql`
    update profiles set active_school_id = ${input.schoolId}, active_role = ${"teacher"} where user_id = ${account.userId}
  `;
  return { teacherCode: loginId, tempPassword: password };
}

export async function provisionDriver(
  sql: Sql,
  input: { schoolId: string; ownerUserId: string; name: string; orgCode: string; routeId: string },
) {
  const password = tempPassword();
  let loginId = "";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = driverLoginId();
    const taken = await sql`select id from staff where school_id = ${input.schoolId} and login_id = ${candidate}`;
    if (!taken[0]) {
      loginId = candidate;
      break;
    }
  }
  if (!loginId) throw new Error("Could not assign a driver ID.");
  const org = formatOrgCode(input.orgCode).replace("-", "").toLowerCase();
  const email = `driver.${loginId.toLowerCase()}.${org}@edubharat.app`;
  const account = await createCredentialUser(sql, {
    name: input.name,
    email,
    password,
    role: "driver",
  });
  if (!account.created) throw new Error("That driver login already exists.");
  await sql`
    insert into staff (
      id, school_id, owner_user_id, name, role_title, subjects, assigned_classes, login_id, user_id, must_change_password
    ) values (
      ${crypto.randomUUID()}, ${input.schoolId}, ${input.ownerUserId}, ${input.name}, ${"Driver"},
      ${input.routeId}, ${""}, ${loginId}, ${account.userId}, ${true}
    )
  `;
  await sql`
    insert into memberships (id, user_id, school_id, role)
    values (${crypto.randomUUID()}, ${account.userId}, ${input.schoolId}, ${"driver"})
    on conflict (user_id, school_id, role) do nothing
  `;
  await sql`
    update profiles set active_school_id = ${input.schoolId}, active_role = ${"driver"} where user_id = ${account.userId}
  `;
  await sql`update schools set driver_enabled = ${true} where id = ${input.schoolId}`;
  return { driverCode: loginId, tempPassword: password };
}
