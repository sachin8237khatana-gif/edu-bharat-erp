import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";
import { createCredentialUser, tempPassword } from "./credentials.server";
import { assignOrg } from "./identity-api";
import { formatOrgCode, parseOrgCode } from "./org-code";
import { driverLoginId, teacherLoginId } from "./org";
import { noteEvent } from "./events";
import { PRINCE_DEMO, princeRoster } from "./prince";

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
    from schools where is_live = true and org_code is not null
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
  const requests = await sql<Row>`
    select id, school_name, principal_name, city, mobile, email, message, status, created_at
    from school_requests order by created_at desc limit 40
  `;
  const schools = await sql<Row>`
    select id, name, city, district, org_code, slug, is_live, driver_enabled
    from schools order by created_at desc
  `;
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
    where s.school_id = ${String(school.id)} and upper(s.login_id) = ${teacherId}
  `;
  if (!staff[0]) throw new Error("Teacher ID was not found at this school.");
  return { email: staff[0].email };
}

export async function resolveFamily(data: { orgCode: string; phone: string; code: string; role: "parent" | "student" }) {
  if (data.phone.length < 10 || data.code.length < 8) throw new Error("Enter the registered mobile and the invite code.");
  const sql = await getSql();
  const school = await liveByOrg(sql, data.orgCode);
  if (!school) throw new Error("No live school found for this Organization ID.");
  const invites = await sql<Row>`
    select i.role, l.guardian_phone
    from invites i
    join learners l on l.id = i.learner_id
    where i.code = ${data.code}
      and i.school_id = ${String(school.id)}
      and i.role = ${data.role}
      and i.used_at is null
      and i.expires_at > now()
  `;
  const invite = invites[0];
  const phone = String(invite?.guardian_phone ?? "").replace(/\D/g, "").slice(-10);
  if (!invite || phone !== data.phone) throw new Error("That invite does not match this school and mobile.");
  const org = formatOrgCode(String(school.org_code ?? ""));
  const email = `${data.role}.${data.phone}.${org.replace("-", "").toLowerCase()}@edubharat.app`;
  const existing = await sql`select id from "user" where lower(email) = ${email}`;
  return { email, hasAccount: Boolean(existing[0]) };
}

export async function markPasswordChanged(userId: string) {
  const sql = await getSql();
  await sql`update staff set must_change_password = ${false} where user_id = ${userId}`;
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

export async function seedPrinceSchool(userId: string) {
  const sql = await getSql();
  await assertSuper(sql, userId);
  const existing = await sql<{ org_code: string; slug: string }>`
    select org_code, slug from schools where name = ${PRINCE_DEMO.schoolName} limit 1
  `;
  if (existing[0]) {
    return {
      already: true as const,
      orgCode: formatOrgCode(String(existing[0].org_code ?? "")),
      slug: String(existing[0].slug ?? ""),
      students: 1000,
      officeEmail: PRINCE_DEMO.officeEmail,
      officePassword: "",
      teacherCode: "",
      teacherPassword: "",
      childName: PRINCE_DEMO.childName,
      childClass: `${PRINCE_DEMO.classLabel}-${PRINCE_DEMO.section}`,
      mobile: PRINCE_DEMO.mobile,
      parentCode: "",
      studentCode: "",
    };
  }

  const officePassword = tempPassword();
  const account = await createCredentialUser(sql, {
    name: PRINCE_DEMO.principal,
    email: PRINCE_DEMO.officeEmail,
    password: officePassword,
    role: "school",
  });
  const { hashPassword } = await import("better-auth/crypto");
  const hashed = await hashPassword(officePassword);
  await sql`
    update "account" set password = ${hashed}
    where "userId" = ${account.userId} and "providerId" = ${"credential"}
  `;

  const schoolId = crypto.randomUUID();
  const ownerId = account.userId;
  const trial = new Date();
  trial.setDate(trial.getDate() + 365);
  try {
    await sql`
      insert into schools (
        id, owner_user_id, name, branch_name, district, state_name, board_id, medium,
        academic_year, plan_id, status, student_cap, founding, sample, phone, trial_ends_on,
        is_live, city, primary_color, app_display_name,
        role_teacher, role_parent, role_student, driver_enabled
      ) values (
        ${schoolId}, ${ownerId}, ${PRINCE_DEMO.schoolName}, ${"Main campus"}, ${PRINCE_DEMO.city}, ${"Rajasthan"},
        ${"rbse"}, ${"Hindi"}, ${"2026-27"}, ${"starter"}, ${"active"}, ${1200}, ${false}, ${false},
        ${PRINCE_DEMO.mobile}, ${trial.toISOString().slice(0, 10)},
        ${true}, ${PRINCE_DEMO.city}, ${"#145A41"}, ${PRINCE_DEMO.schoolName},
        ${true}, ${true}, ${true}, ${false}
      )
    `;
    const org = await assignOrg(sql, schoolId, PRINCE_DEMO.schoolName);
    await sql`
      insert into memberships (id, user_id, school_id, role)
      values (${crypto.randomUUID()}, ${ownerId}, ${schoolId}, ${"school"})
      on conflict (user_id, school_id, role) do nothing
    `;
    await sql`
      update profiles set active_school_id = ${schoolId}, active_role = ${"school"} where user_id = ${ownerId}
    `;

    const roster = princeRoster();
    const ids = roster.map(() => crypto.randomUUID());
    await sql.query(
      `insert into learners (
         id, school_id, owner_user_id, name, class_label, section, roll_no, guardian_name,
         guardian_phone, board_id, stream, consent_on, sample
       )
       select id, $1, $2, name, class_label, section, roll_no, guardian_name, guardian_phone, 'rbse', null, '2026-04-01', false
       from unnest($3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::text[], $9::text[])
         as u(id, name, class_label, section, roll_no, guardian_name, guardian_phone)`,
      [
        schoolId,
        ownerId,
        ids,
        roster.map((row) => row.name),
        roster.map((row) => row.classLabel),
        roster.map((row) => row.section),
        roster.map((row) => row.rollNo),
        roster.map((row) => row.guardianName),
        roster.map((row) => row.guardianPhone),
      ],
    );
    await sql.query(
      `insert into attendance_marks (id, school_id, owner_user_id, learner_id, day, status)
       select id, $1, $2, learner_id, current_date, status
       from unnest($3::text[], $4::text[], $5::text[]) as u(id, learner_id, status)`,
      [schoolId, ownerId, roster.map(() => crypto.randomUUID()), ids, roster.map((row) => row.attendance)],
    );
    await sql.query(
      `insert into fee_invoices (
         id, school_id, owner_user_id, learner_id, title, amount_paise, status, method, reference_no, receipt_no, paid_on
       )
       select id, $1, $2, learner_id, 'April 2026 tuition', amount, status,
         case when status = 'paid' then 'cash' else null end,
         case when status = 'paid' then 'desk' else null end,
         case when status = 'paid' then 'R-' || right(id, 6) else null end,
         case when status = 'paid' then current_date else null end
       from unnest($3::text[], $4::text[], $5::int[], $6::text[]) as u(id, learner_id, amount, status)`,
      [
        schoolId,
        ownerId,
        roster.map(() => crypto.randomUUID()),
        ids,
        roster.map((row) => row.feePaise),
        roster.map((row) => row.feeStatus),
      ],
    );

    const examByClass = new Map<string, string>();
    for (let klass = 1; klass <= 10; klass += 1) {
      const examId = crypto.randomUUID();
      examByClass.set(String(klass), examId);
      await sql`
        insert into assessments (id, school_id, owner_user_id, title, subject, class_label, kind, max_marks)
        values (${examId}, ${schoolId}, ${ownerId}, ${"April check"}, ${"Mathematics"}, ${String(klass)}, ${"weekly"}, ${20})
      `;
    }
    await sql.query(
      `insert into assessment_scores (id, assessment_id, learner_id, school_id, owner_user_id, marks)
       select id, assessment_id, learner_id, $1, $2, marks
       from unnest($3::text[], $4::text[], $5::text[], $6::int[]) as u(id, assessment_id, learner_id, marks)`,
      [
        schoolId,
        ownerId,
        roster.map(() => crypto.randomUUID()),
        roster.map((row) => examByClass.get(row.classLabel) ?? ""),
        ids,
        roster.map((row) => row.marks),
      ],
    );

    for (let klass = 1; klass <= 10; klass += 1) {
      await sql`
        insert into homework (id, school_id, owner_user_id, title, subject, class_label, due_on, instructions)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${ownerId}, ${`Class ${klass} practice`}, ${"Mathematics"},
          ${String(klass)}, current_date + 2, ${"Solve the classwork sums again. Show the steps. Do not copy an answer key."}
        )
      `;
      await sql`
        insert into timetable_slots (id, school_id, owner_user_id, class_label, period_no, subject, teacher_name)
        values
          (${crypto.randomUUID()}, ${schoolId}, ${ownerId}, ${String(klass)}, ${1}, ${"Mathematics"}, ${"Neha Sharma"}),
          (${crypto.randomUUID()}, ${schoolId}, ${ownerId}, ${String(klass)}, ${2}, ${"Hindi"}, ${"Class teacher"})
      `;
    }
    await sql`
      insert into notices (id, school_id, owner_user_id, title, body, audience, urgent)
      values (
        ${crypto.randomUUID()}, ${schoolId}, ${ownerId}, ${"Demo campus"},
        ${"Prince School has 1,000 generated student rows so attendance, fees and the AI teacher can be tested. This is not a government enrolment."},
        ${"staff"}, ${false}
      )
    `;
    const teacher = await provisionTeacher(sql, {
      schoolId,
      ownerUserId: ownerId,
      name: "Neha Sharma",
      roleTitle: "Teacher",
      subjects: "Mathematics",
      assignedClasses: "*",
      orgCode: org.orgCode,
    });
    const aaravIndex = roster.findIndex((row) => row.name === PRINCE_DEMO.childName);
    const aaravId = ids[aaravIndex];
    const parentCode = crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
    const studentCode = crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
    await sql`
      insert into invites (code, school_id, owner_user_id, role, expires_at, learner_id)
      values
        (${parentCode}, ${schoolId}, ${ownerId}, ${"parent"}, now() + interval '14 days', ${aaravId}),
        (${studentCode}, ${schoolId}, ${ownerId}, ${"student"}, now() + interval '14 days', ${aaravId})
    `;
    await sql`
      insert into audit_logs (id, user_id, school_id, action, detail)
      values (${crypto.randomUUID()}, ${userId}, ${schoolId}, ${"campus.prince"}, ${"Prince School demo loaded with 1000 generated students"})
    `;
    return {
      already: false as const,
      orgCode: formatOrgCode(org.orgCode),
      slug: org.slug,
      students: roster.length,
      officeEmail: PRINCE_DEMO.officeEmail,
      officePassword,
      teacherCode: teacher.teacherCode,
      teacherPassword: teacher.tempPassword,
      childName: PRINCE_DEMO.childName,
      childClass: `${PRINCE_DEMO.classLabel}-${PRINCE_DEMO.section}`,
      mobile: PRINCE_DEMO.mobile,
      parentCode,
      studentCode,
    };
  } catch (error) {
    await sql`delete from schools where id = ${schoolId}`;
    throw error;
  }
}

const ADMISSION_STATUS = ["new", "pending", "documents", "waiting", "approved", "rejected"] as const;

export type AdmissionInput = {
  orgCodes: string[];
  studentName: string;
  dob: string;
  gender: string;
  fatherName: string;
  motherName: string;
  phone: string;
  address: string;
  previousSchool: string;
  previousClass: string;
  applyingClass: string;
  documentNote: string;
};

async function officeSchool(sql: Sql, userId: string, schoolId: string) {
  const owned = await sql<Row>`
    select id, owner_user_id, board_id, name from schools where id = ${schoolId} and owner_user_id = ${userId}
  `;
  if (owned[0]) return owned[0];
  const mem = await sql`
    select role from memberships where user_id = ${userId} and school_id = ${schoolId} and role = ${"school"}
  `;
  if (!mem[0]) throw new Error("Only this school's office can review admissions.");
  const school = await sql<Row>`select id, owner_user_id, board_id, name from schools where id = ${schoolId}`;
  if (!school[0]) throw new Error("School not found.");
  return school[0];
}

export async function submitAdmission(data: AdmissionInput) {
  const phone = data.phone.replace(/\D/g, "").slice(-10);
  if (data.studentName.trim().length < 2) throw new Error("Enter the student's name.");
  if (phone.length !== 10) throw new Error("Enter a 10-digit mobile number.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.dob)) throw new Error("Enter the date of birth.");
  const codes = [...new Set(data.orgCodes.map((code) => parseOrgCode(code)).filter((code): code is string => Boolean(code)))].slice(0, 5);
  if (!codes.length) throw new Error("Choose at least one live school.");
  const sql = await getSql();
  const recent = await sql<{ n: number }>`
    select count(*)::int as n from admission_applications
    where phone = ${phone} and created_at > now() - interval '1 day'
  `;
  if (Number(recent[0]?.n ?? 0) + codes.length > 5) {
    throw new Error("One mobile number can send at most 5 applications a day.");
  }
  const created: { number: string; school: string; code: string; status: string }[] = [];
  for (const orgCode of codes) {
    const school = await liveByOrg(sql, orgCode);
    if (!school) throw new Error("One of the selected schools is not open.");
    const settings = await sql<Row>`select * from admission_settings where school_id = ${String(school.id)}`;
    const setting = settings[0];
    const classes = String(setting?.classes ?? "Nursery,LKG,UKG,1,2,3,4,5,6,7,8,9,10,11,12")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (classes.length && !classes.some((item) => item.toLowerCase() === data.applyingClass.toLowerCase())) {
      throw new Error(`${school.name} is not taking class ${data.applyingClass}.`);
    }
    const today = new Date().toISOString().slice(0, 10);
    const openOn = setting?.open_on ? String(setting.open_on).slice(0, 10) : "";
    const closeOn = setting?.close_on ? String(setting.close_on).slice(0, 10) : "";
    if (openOn && today < openOn) throw new Error(`${school.name} admissions have not started.`);
    if (closeOn && today > closeOn) throw new Error(`${school.name} admissions are closed.`);
    const taken = await sql<{ n: number }>`
      select count(*)::int as n from admission_applications
      where school_id = ${String(school.id)} and applying_class = ${data.applyingClass} and status = ${"approved"}
    `;
    const seats = Number(setting?.seats ?? 40);
    const status = Number(taken[0]?.n ?? 0) >= seats ? "waiting" : "new";
    let number = "";
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate = `ADM${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
      const used = await sql`select id from admission_applications where number = ${candidate}`;
      if (!used[0]) {
        number = candidate;
        break;
      }
    }
    if (!number) throw new Error("Could not issue an application number. Try again.");
    await sql`
      insert into admission_applications (
        id, school_id, number, status, student_name, dob, gender, father_name, mother_name,
        phone, address, previous_school, previous_class, applying_class, document_note
      ) values (
        ${crypto.randomUUID()}, ${String(school.id)}, ${number}, ${status}, ${data.studentName},
        ${data.dob}, ${data.gender}, ${data.fatherName}, ${data.motherName}, ${phone},
        ${data.address}, ${data.previousSchool}, ${data.previousClass}, ${data.applyingClass}, ${data.documentNote}
      )
    `;
    created.push({
      number,
      school: String(school.app_display_name || school.name),
      code: schoolCode(String(school.state_name ?? ""), String(school.org_code ?? "")),
      status,
    });
  }
  return { ok: true as const, applications: created };
}

export async function trackAdmission(number: string, phone: string) {
  const cleanNumber = number.replace(/[^A-Za-z0-9]/g, "").slice(0, 16).toUpperCase();
  const cleanPhone = phone.replace(/\D/g, "").slice(-10);
  if (cleanNumber.length < 6 || cleanPhone.length !== 10) throw new Error("Enter the application number and the same mobile number.");
  const sql = await getSql();
  const rows = await sql<Row>`
    select a.number, a.status, a.student_name, a.applying_class, s.name, s.app_display_name
    from admission_applications a
    join schools s on s.id = a.school_id
    where a.number = ${cleanNumber} and a.phone = ${cleanPhone}
  `;
  if (!rows[0]) throw new Error("No application matches that number and mobile.");
  return {
    number: String(rows[0].number),
    status: String(rows[0].status),
    studentName: String(rows[0].student_name),
    applyingClass: String(rows[0].applying_class),
    school: String(rows[0].app_display_name || rows[0].name),
  };
}

export async function officeAdmissions(userId: string, schoolId: string) {
  const sql = await getSql();
  await officeSchool(sql, userId, schoolId);
  const settings = await sql<Row>`select * from admission_settings where school_id = ${schoolId}`;
  const rows = await sql<Row>`
    select id, number, status, student_name, dob, gender, father_name, mother_name, phone, address,
      previous_school, previous_class, applying_class, document_note, learner_id, created_at
    from admission_applications where school_id = ${schoolId}
    order by created_at desc limit 80
  `;
  const setting = settings[0];
  return {
    settings: {
      openOn: setting?.open_on ? String(setting.open_on).slice(0, 10) : "",
      closeOn: setting?.close_on ? String(setting.close_on).slice(0, 10) : "",
      classes: String(setting?.classes ?? "Nursery,LKG,UKG,1,2,3,4,5,6,7,8,9,10,11,12"),
      seats: Number(setting?.seats ?? 40),
      feeRupees: Number(setting?.fee_rupees ?? 0),
      instructions: String(setting?.instructions ?? ""),
      documents: String(setting?.documents ?? "Photo, Birth certificate, Previous marksheet"),
    },
    applications: rows.map((row) => ({
      id: String(row.id),
      number: String(row.number),
      status: String(row.status),
      studentName: String(row.student_name),
      dob: row.dob ? String(row.dob).slice(0, 10) : "",
      gender: String(row.gender ?? ""),
      fatherName: String(row.father_name ?? ""),
      motherName: String(row.mother_name ?? ""),
      phone: String(row.phone),
      address: String(row.address ?? ""),
      previousSchool: String(row.previous_school ?? ""),
      previousClass: String(row.previous_class ?? ""),
      applyingClass: String(row.applying_class),
      documentNote: String(row.document_note ?? ""),
      learnerId: row.learner_id ? String(row.learner_id) : "",
    })),
  };
}

export async function saveAdmissionSettings(
  userId: string,
  data: { schoolId: string; openOn: string; closeOn: string; classes: string; seats: number; feeRupees: number; instructions: string; documents: string },
) {
  const sql = await getSql();
  await officeSchool(sql, userId, data.schoolId);
  const openOn = /^\d{4}-\d{2}-\d{2}$/.test(data.openOn) ? data.openOn : null;
  const closeOn = /^\d{4}-\d{2}-\d{2}$/.test(data.closeOn) ? data.closeOn : null;
  await sql`
    insert into admission_settings (school_id, open_on, close_on, classes, seats, fee_rupees, instructions, documents)
    values (
      ${data.schoolId}, ${openOn}, ${closeOn}, ${data.classes}, ${data.seats}, ${data.feeRupees},
      ${data.instructions}, ${data.documents}
    )
    on conflict (school_id) do update set
      open_on = ${openOn}, close_on = ${closeOn}, classes = ${data.classes}, seats = ${data.seats},
      fee_rupees = ${data.feeRupees}, instructions = ${data.instructions}, documents = ${data.documents}
  `;
  return { ok: true as const };
}

export async function decideAdmission(userId: string, data: { schoolId: string; applicationId: string; status: string }) {
  if (!ADMISSION_STATUS.includes(data.status as (typeof ADMISSION_STATUS)[number])) throw new Error("That status is not valid.");
  const sql = await getSql();
  const school = await officeSchool(sql, userId, data.schoolId);
  const rows = await sql<Row>`
    select * from admission_applications where id = ${data.applicationId} and school_id = ${data.schoolId}
  `;
  const application = rows[0];
  if (!application) throw new Error("Application not found on this campus.");
  let learnerId = application.learner_id ? String(application.learner_id) : "";
  if (data.status === "approved" && !learnerId) {
    learnerId = crypto.randomUUID();
    const count = await sql<{ n: number }>`
      select count(*)::int as n from learners where school_id = ${data.schoolId} and class_label = ${String(application.applying_class)}
    `;
    const roll = String(Number(count[0]?.n ?? 0) + 1);
    await sql`
      insert into learners (
        id, school_id, owner_user_id, name, class_label, section, roll_no, guardian_name,
        guardian_phone, board_id, stream, consent_on, sample
      ) values (
        ${learnerId}, ${data.schoolId}, ${String(school.owner_user_id)}, ${String(application.student_name)},
        ${String(application.applying_class)}, ${"A"}, ${roll}, ${String(application.father_name || application.mother_name || "Parent")},
        ${String(application.phone)}, ${String(school.board_id)}, ${null}, current_date, ${false}
      )
    `;
    const fee = await sql<{ fee_rupees: number }>`select fee_rupees from admission_settings where school_id = ${data.schoolId}`;
    const rupees = Number(fee[0]?.fee_rupees ?? 0);
    if (rupees > 0) {
      await sql`
        insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status)
        values (
          ${crypto.randomUUID()}, ${data.schoolId}, ${String(school.owner_user_id)}, ${learnerId},
          ${"Admission fee"}, ${rupees * 100}, ${"pending"}
        )
      `;
    }
    await noteEvent(sql, {
      schoolId: data.schoolId,
      actorUserId: userId,
      entityType: "admission",
      entityId: learnerId,
      learnerId,
      classLabel: String(application.applying_class),
      audience: "office",
      summary: `Admission approved: ${String(application.student_name)}`,
    });
  }
  await sql`
    update admission_applications set status = ${data.status}, learner_id = ${learnerId || null}
    where id = ${data.applicationId} and school_id = ${data.schoolId}
  `;
  return { ok: true as const, learnerId };
}
