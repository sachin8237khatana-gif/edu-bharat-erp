import { createServerFn } from "@tanstack/react-start";
import { dbSource, getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import {
  AI_DAILY_CAP,
  availableRoles,
  FOUNDING_LIMIT,
  parseAction,
  publicQuestion,
  safetyReply,
  scoreQuiz,
  seesClassRow,
  seesOfficeData,
  teacherSeesClass,
  visibleLearnersForRole,
  submitsAsSelf,
  writesAllowed,
  dataTier,
  familyMaySeeNotice,
  tierForRole,
  mayBootstrapAdmin,
  maySeeActivity,
  messageRole,
  INVITE_FAIL_CAP,
  INVITE_HOUR_CAP,
  type Access,
  type ScoreQuestion,
} from "./domain";
import { seedSampleCampus } from "./seed";
import { DEMO } from "./demo";
import { demoRole } from "./demo-role";
import { FAMILY_MAX } from "./entry";
import { swapQuotes } from "./pack";
import { classSort } from "./power";
import { completeChat, SCHOOL_AI_CAP } from "./gateway";
import { noteEvent } from "./events";
import { assignOrg } from "./identity-api";
import type {
  Action,
  AiTurn,
  Assessment,
  Attendance,
  Audit,
  Board,
  Book,
  BusLive,
  CareerNote,
  Certificate,
  DirectoryRow,
  Doc,
  Expense,
  Homework,
  Invoice,
  Item,
  Lang,
  Learner,
  Leave,
  Material,
  Message,
  Node,
  Note,
  Notice,
  PerformResult,
  Plan,
  PlannerTask,
  Profile,
  Progress,
  QuestionPublic,
  QuizReview,
  QuizScore,
  Role,
  Room,
  RouteStop,
  Salary,
  Scholarship,
  School,
  SchoolEvent,
  InstituteEvent,
  Score,
  Slot,
  Staff,
  Submission,
  Workspace,
} from "./types";

type Row = Record<string, unknown>;

function asString(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return value == null ? "" : String(value);
}

function asDate(value: unknown): string {
  const text = asString(value);
  return text.length >= 10 ? text.slice(0, 10) : text;
}

function asBool(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

function asNum(value: unknown): number {
  return Number(value ?? 0);
}

function asNull(value: unknown): string | null {
  if (value == null || value === "") return null;
  return String(value);
}

async function rowsFor(sql: Sql, schoolIds: string[], table: string, extra = ""): Promise<Row[]> {
  const all: Row[] = [];
  for (const schoolId of schoolIds) {
    const part = await sql.query<Row>(`select * from ${table} where school_id = $1 ${extra}`, [schoolId]);
    all.push(...part);
  }
  return all;
}

async function audit(sql: Sql, userId: string, schoolId: string | null, action: string, detail: string) {
  await sql`
    insert into audit_logs (id, user_id, school_id, action, detail)
    values (${crypto.randomUUID()}, ${userId}, ${schoolId}, ${action}, ${detail.slice(0, 240)})
  `;
}

/** A teacher works only in the classes the office gave them, whichever id the request names. */
async function teacherClassGuard(sql: Sql, userId: string, schoolId: string, action: Action) {
  const staff = (await sql<{ assigned_classes: string }>`select assigned_classes from staff where school_id = ${schoolId} and user_id = ${userId} and left_on is null`)[0];
  const assigned = staff?.assigned_classes ?? "*";
  if (assigned.trim() === "*") return;
  const labels: string[] = [];
  if ("classLabel" in action && action.classLabel) labels.push(action.classLabel);
  const find = async (rows: Promise<{ class_label: string }[]>) => { const row = (await rows)[0]; if (row) labels.push(String(row.class_label)); };
  if ("learnerId" in action && action.learnerId) await find(sql`select class_label from learners where id = ${action.learnerId} and school_id = ${schoolId}`);
  if ("assessmentId" in action) await find(sql`select class_label from assessments where id = ${action.assessmentId} and school_id = ${schoolId}`);
  if ("submissionId" in action) await find(sql`select h.class_label from homework_submissions s join homework h on h.id = s.homework_id where s.id = ${action.submissionId} and h.school_id = ${schoolId}`);
  if (labels.some((label) => !teacherSeesClass(assigned, label))) throw new Error("This class is not one of yours. Ask the office to add it.");
}

async function campusRole(sql: Sql, userId: string, schoolId: string) {
  const owned = await sql<{ id: string; is_demo: boolean }>`
    select id, is_demo from schools where id = ${schoolId} and owner_user_id = ${userId}
  `;
  const acting = owned[0]?.is_demo ? await demoRole(sql, userId) : "school";
  if (owned[0]) return acting === "school" ? ("owner" as const) : acting;
  const mem = await sql<{ role: string }>`
    select role from memberships where school_id = ${schoolId} and user_id = ${userId}
  `;
  const order = ["school", "teacher", "parent", "student", "driver"] as const;
  for (const role of order) {
    if (mem.some((row) => row.role === role)) return role;
  }
  return null;
}

function assertCan(role: string | null, allowed: string[]) {
  if (!role || !allowed.includes(role)) {
    throw new Error("You cannot change another school's records.");
  }
}

async function liveBuses(sql: Sql, schoolIds: string[]): Promise<BusLive[]> {
  const buses: BusLive[] = [];
  for (const schoolId of schoolIds) {
    const rows = await sql<Row>`
      select r.id, r.name, r.vehicle, r.stops, p.lat, p.lng, p.recorded_at
      from bus_routes r
      left join lateral (
        select lat, lng, recorded_at from bus_pings
        where route_id = r.id
        order by recorded_at desc
        limit 1
      ) p on true
      where r.school_id = ${schoolId}
      order by r.name
    `;
    for (const row of rows) {
      buses.push({
        routeId: String(row.id),
        schoolId,
        name: String(row.name),
        vehicle: String(row.vehicle),
        stops: String(row.stops),
        lat: row.lat == null ? null : Number(row.lat),
        lng: row.lng == null ? null : Number(row.lng),
        recordedAt: row.recorded_at ? asString(row.recorded_at) : null,
      });
    }
  }
  return buses;
}

async function learnerRow(sql: Sql, learnerId: string, schoolId: string) {
  const found = await sql<Row>`select * from learners where id = ${learnerId} and school_id = ${schoolId}`;
  if (!found[0]) throw new Error("Student not found");
  return found[0];
}

function assertLearnerSchool(learner: Row, schoolId: string) {
  if (String(learner.school_id) !== schoolId) throw new Error("Student is not in this school");
}

async function notifyFamily(
  sql: Sql,
  schoolId: string,
  kind: "homework" | "attendance" | "fees" | "exams",
  title: string,
  body: string,
  filter: { learnerId?: string; classLabel?: string },
) {
  const flag = {
    homework: "notify_homework",
    attendance: "notify_attendance",
    fees: "notify_fees",
    exams: "notify_exams",
  }[kind];
  const params: unknown[] = [schoolId];
  let extra = "";
  if (filter.learnerId) {
    params.push(filter.learnerId);
    extra = "and l.id = $2";
  } else if (filter.classLabel) {
    params.push(filter.classLabel);
    extra = "and l.class_label = $2";
  }
  const people = await sql.query<{ user_id: string }>(
    `select distinct p.user_id
     from learners l
     join profiles p on p.user_id = l.guardian_user_id or p.user_id = l.linked_user_id
     where l.school_id = $1 ${extra} and p.${flag} = true`,
    params,
  );
  for (const person of people) {
    await sql`
      insert into notifications (id, user_id, school_id, title, body)
      values (${crypto.randomUUID()}, ${person.user_id}, ${schoolId}, ${title}, ${body.slice(0, 180)})
    `;
  }
  const { sendPush } = await import("./push.server");
  await sendPush(people.map((person) => person.user_id), title, body.slice(0, 160));
}

function canActAsLearner(role: string, learner: Row, userId: string) {
  if (role === "owner" || role === "school" || role === "teacher") return true;
  if (role === "parent" && learner.guardian_user_id === userId) return true;
  if (role === "student" && learner.linked_user_id === userId) return true;
  return false;
}

async function isPlatformAdmin(sql: Sql, userId: string) {
  const rows = await sql<{ is_platform_admin: boolean }>`
    select is_platform_admin from profiles where user_id = ${userId}
  `;
  return asBool(rows[0]?.is_platform_admin);
}

function mapSchool(row: Row): School {
  return {
    id: String(row.id),
    name: String(row.name),
    branchName: String(row.branch_name),
    district: String(row.district),
    stateName: String(row.state_name),
    boardId: String(row.board_id),
    medium: String(row.medium),
    academicYear: String(row.academic_year),
    planId: String(row.plan_id),
    status: String(row.status),
    studentCap: asNum(row.student_cap),
    founding: asBool(row.founding),
    sample: asBool(row.sample),
    sampleAck: asBool(row.sample_ack),
    demo: asBool(row.is_demo),
    phone: String(row.phone ?? ""),
    hostelEnabled: asBool(row.hostel_enabled),
    trialEndsOn: row.trial_ends_on ? asDate(row.trial_ends_on) : null,
    ownerUserId: String(row.owner_user_id),
    upiId: String(row.upi_id ?? ""),
    upiName: String(row.upi_name ?? ""),
    orgCode: String(row.org_code ?? ""),
    slug: String(row.slug ?? ""),
    appDisplayName: String(row.app_display_name || row.name),
    primaryColor: String(row.primary_color || "#145A41"),
  };
}

function mapLearner(row: Row): Learner {
  return {
    id: String(row.id),
    schoolId: String(row.school_id),
    name: String(row.name),
    classLabel: String(row.class_label),
    section: String(row.section),
    rollNo: String(row.roll_no),
    guardianName: String(row.guardian_name),
    guardianPhone: String(row.guardian_phone),
    guardianUserId: asNull(row.guardian_user_id),
    linkedUserId: asNull(row.linked_user_id),
    boardId: String(row.board_id),
    stream: asNull(row.stream),
    consentOn: asDate(row.consent_on),
    sample: asBool(row.sample),
    dob: String(row.dob ?? ""),
    gender: String(row.gender ?? ""),
    address: String(row.address ?? ""),
    motherName: String(row.mother_name ?? ""),
    previousSchool: String(row.previous_school ?? ""),
  };
}

async function ensureProfile(sql: Sql, userId: string) {
  const existing = await sql<Row>`select user_id from profiles where user_id = ${userId}`;
  if (existing[0]) return;
  const user = await sql<{ name: string; email: string }>`
    select name, email from "user" where id = ${userId}
  `;
  const admins = await sql<{ n: number }>`
    select count(*)::int as n from profiles where is_platform_admin = true
  `;
  const makeAdmin = mayBootstrapAdmin(dbSource, asNum(admins[0]?.n), process.env.EDU_BHARAT_BOOTSTRAP);
  let schoolId: string | null = null;
  let learnerId: string | null = null;
  if (makeAdmin) {
    const seeded = await seedSampleCampus(sql, userId);
    schoolId = seeded.schoolId;
    learnerId = seeded.learnerId;
  }
  await sql`
    insert into profiles (
      user_id, display_name, email, language, theme, active_role, active_school_id,
      active_learner_id, is_platform_admin
    ) values (
      ${userId},
      ${user[0]?.name || "Educator"},
      ${user[0]?.email || ""},
      ${"en"},
      ${"light"},
      ${makeAdmin ? "student" : "school"},
      ${schoolId},
      ${learnerId},
      ${makeAdmin}
    )
  `;
}

async function buildWorkspace(sql: Sql, userId: string): Promise<Workspace> {
  await ensureProfile(sql, userId);
  const profileRow = (await sql<Row>`select * from profiles where user_id = ${userId}`)[0];
  if (!profileRow) throw new Error("Profile missing");

  const owned = await sql<Row>`select * from schools where owner_user_id = ${userId} order by created_at`;
  const membership = await sql<{ school_id: string; role: string }>`
    select school_id, role from memberships where user_id = ${userId}
  `;
  const extraIds = membership
    .map((row) => row.school_id)
    .filter((id) => !owned.some((school) => String(school.id) === id));
  const extraSchools: Row[] = [];
  for (const schoolId of extraIds) {
    const found = await sql<Row>`select * from schools where id = ${schoolId}`;
    if (found[0]) extraSchools.push(found[0]);
  }
  const schoolRows = [...owned, ...extraSchools];
  const schools = schoolRows.map(mapSchool);
  const schoolIds = schools.map((school) => school.id);
  const access: Access = {
    ownerSchoolIds: owned.map((school) => String(school.id)),
    rolesBySchool: {},
  };
  for (const row of membership) {
    const list = access.rolesBySchool[row.school_id] ?? [];
    list.push(row.role as Role);
    access.rolesBySchool[row.school_id] = list;
  }

  const admin = asBool(profileRow.is_platform_admin);
  const roles = availableRoles(
    admin,
    owned.length > 0,
    membership.map((row) => row.role as Role),
  );
  let activeRole = String(profileRow.active_role) as Role;
  if (!roles.includes(activeRole)) activeRole = roles[0] ?? "school";

  const learnerRows = await rowsFor(sql, schoolIds, "learners", "order by section, case when roll_no ~ '^[0-9]{1,6}$' then roll_no::int else 999999 end, name");
  let learners = visibleLearnersForRole(learnerRows.map(mapLearner).sort((a, b) => classSort(a.classLabel, b.classLabel)), access, userId, activeRole);
  const given = new Map<string, string>();
  if (activeRole === "teacher") {
    // A teacher receives only the classes the office gave them.
    const mine = await sql<{ school_id: string; assigned_classes: string }>`select school_id, assigned_classes from staff where user_id = ${userId} and left_on is null`;
    for (const row of mine) given.set(row.school_id, row.assigned_classes);
    learners = learners.filter((learner) => teacherSeesClass(given.get(learner.schoolId) ?? "*", learner.classLabel));
  }
  const learnerIds = new Set(learners.map((learner) => learner.id));
  const needsLessons = activeRole === "student" || activeRole === "parent";
  // A family gets its own children's rows and nothing else leaves the database. A staff login gets today's register;
  // old attendance and marks are fetched by the desk that shows them, so a school of a thousand opens as fast as a small one.
  const own = (more: string) => (needsLessons ? sql.query<Row>(more, [JSON.stringify([...learnerIds])]) : Promise.resolve([] as Row[]));
  const mine = "learner_id in (select jsonb_array_elements_text($1::jsonb))";

  const [
    staffRows,
    attendanceRows,
    homeworkRows,
    submissionRows,
    invoiceRows,
    noticeRows,
    assessmentRows,
    scoreRows,
    nodeRows,
    questionRows,
    planRows,
    boardRows,
    scholarshipRows,
    careerRows,
    slotRows,
    bookRows,
    routeRows,
    roomRows,
    itemRows,
    expenseRows,
    leaveRows,
    salaryRows,
    certificateRows,
    eventRows,
    documentRows,
    materialRows,
    messageRows,
  ] = await Promise.all([
    rowsFor(sql, schoolIds, "staff", "and left_on is null order by name"),
    needsLessons ? own(`select * from attendance_marks where ${mine} and day >= current_date - 9`) : rowsFor(sql, schoolIds, "attendance_marks", "and day = current_date"),
    rowsFor(sql, schoolIds, "homework", "order by due_on desc limit 80"),
    needsLessons ? own(`select * from homework_submissions where ${mine} and submitted_at >= current_date - 60`) : rowsFor(sql, schoolIds, "homework_submissions", "and submitted_at >= current_date - interval '21 days' order by (status = 'submitted') desc, submitted_at desc limit 200"),
    // School money stays with the office, so a teacher's phone is not sent any of it.
    needsLessons ? own(`select * from fee_invoices where ${mine}`) : activeRole === "teacher" ? Promise.resolve([] as Row[]) : rowsFor(sql, schoolIds, "fee_invoices", "and (status <> 'paid' or paid_on >= current_date - interval '45 days')"),
    rowsFor(sql, schoolIds, "notices", "order by created_at desc limit 40"),
    rowsFor(sql, schoolIds, "assessments"),
    own(`select * from assessment_scores where ${mine}`),
    needsLessons
      ? sql<Row>`select * from curriculum_nodes order by class_label, chapter_no, subject`
      : Promise.resolve([] as Row[]),
    needsLessons
      ? sql<Row>`select id, node_id, prompt_en, prompt_hi, options_json, hint_en, hint_hi from practice_questions`
      : Promise.resolve([] as Row[]),
    sql<Row>`select * from plans order by min_students`,
    sql<Row>`select * from boards order by name`,
    sql<Row>`select * from scholarships`,
    sql<Row>`select * from career_notes`,
    rowsFor(sql, schoolIds, "timetable_slots", "order by period_no"),
    rowsFor(sql, schoolIds, "library_books"),
    rowsFor(sql, schoolIds, "bus_routes"),
    rowsFor(sql, schoolIds, "hostel_rooms"),
    rowsFor(sql, schoolIds, "inventory_items"),
    rowsFor(sql, schoolIds, "expenses", "order by spent_on desc limit 40"),
    rowsFor(sql, schoolIds, "leave_requests"),
    rowsFor(sql, schoolIds, "salary_slips"),
    rowsFor(sql, schoolIds, "certificates"),
    rowsFor(sql, schoolIds, "school_events", "order by day"),
    rowsFor(sql, schoolIds, "documents", "order by created_at desc limit 30"),
    rowsFor(sql, schoolIds, "teacher_materials", "order by created_at desc limit 30"),
    rowsFor(sql, schoolIds, "messages", "order by created_at desc limit 40"),
  ]);

  const staff = staffRows.map(
    (row): Staff => ({
      id: String(row.id),
      schoolId: String(row.school_id),
      name: String(row.name),
      roleTitle: String(row.role_title),
      subjects: String(row.subjects),
      assignedClasses: String(row.assigned_classes),
      loginId: String(row.login_id ?? ""),
    }),
  );
  const attendance = attendanceRows
    .map(
      (row): Attendance => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        learnerId: String(row.learner_id),
        day: asDate(row.day),
        status: String(row.status) as Attendance["status"],
      }),
    )
    .filter((row) => learnerIds.has(row.learnerId));
  const homework = homeworkRows.map(
    (row): Homework => ({
      id: String(row.id),
      schoolId: String(row.school_id),
      title: String(row.title),
      subject: String(row.subject),
      classLabel: String(row.class_label),
      dueOn: asDate(row.due_on),
      instructions: String(row.instructions),
    }),
  );
  const submissions = submissionRows
    .map(
      (row): Submission => ({
        id: String(row.id),
        homeworkId: String(row.homework_id),
        learnerId: String(row.learner_id),
        schoolId: String(row.school_id),
        note: String(row.note ?? ""),
        attachmentName: asNull(row.attachment_name),
        attachmentData: asNull(row.attachment_data),
        status: String(row.status),
        feedback: asNull(row.feedback),
      }),
    )
    .filter((row) => learnerIds.has(row.learnerId));
  const invoices = invoiceRows
    .map(
      (row): Invoice => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        learnerId: String(row.learner_id),
        title: String(row.title),
        amountPaise: asNum(row.amount_paise),
        status: String(row.status),
        method: asNull(row.method),
        referenceNo: asNull(row.reference_no),
        receiptNo: asNull(row.receipt_no),
        paidOn: row.paid_on ? asDate(row.paid_on) : null,
        dueOn: row.due_on ? asDate(row.due_on) : null,
      }),
    )
    .filter((row) => learnerIds.has(row.learnerId));
  const notices = noticeRows.map(
    (row): Notice => ({
      id: String(row.id),
      schoolId: String(row.school_id),
      title: String(row.title),
      body: String(row.body),
      audience: String(row.audience),
      urgent: asBool(row.urgent),
      createdAt: asString(row.created_at),
    }),
  );
  const assessments = assessmentRows.map(
    (row): Assessment => ({
      id: String(row.id),
      schoolId: String(row.school_id),
      title: String(row.title),
      subject: String(row.subject),
      classLabel: String(row.class_label),
      kind: String(row.kind),
      maxMarks: asNum(row.max_marks),
    }),
  );
  const scores = scoreRows
    .map(
      (row): Score => ({
        id: String(row.id),
        assessmentId: String(row.assessment_id),
        learnerId: String(row.learner_id),
        schoolId: String(row.school_id),
        marks: asNum(row.marks),
      }),
    )
    .filter((row) => learnerIds.has(row.learnerId));

  const nodes: Node[] = nodeRows.map((row) => ({
    id: String(row.id),
    boardId: String(row.board_id),
    stage: String(row.stage),
    classLabel: String(row.class_label),
    stream: asNull(row.stream),
    subject: String(row.subject),
    chapterNo: asNum(row.chapter_no),
    chapterTitle: String(row.chapter_title),
    summaryEn: String(row.summary_en),
    summaryHi: String(row.summary_hi),
    bodyEn: String(row.body_en),
    bodyHi: String(row.body_hi),
  }));
  const questions: QuestionPublic[] = questionRows.map((row) =>
    publicQuestion({
      id: String(row.id),
      node_id: String(row.node_id),
      prompt_en: String(row.prompt_en),
      prompt_hi: String(row.prompt_hi),
      options_json: String(row.options_json),
      hint_en: String(row.hint_en),
      hint_hi: String(row.hint_hi),
    }),
  );
  const plans = planRows.map(
    (row): Plan => ({
      id: String(row.id),
      name: String(row.name),
      priceInr: asNum(row.price_inr),
      minStudents: asNum(row.min_students),
      maxStudents: row.max_students == null ? null : asNum(row.max_students),
      blurb: String(row.blurb),
    }),
  );
  const boards = boardRows.map(
    (row): Board => ({ id: String(row.id), name: String(row.name), stateName: String(row.state_name) }),
  );
  const scholarships = scholarshipRows.map(
    (row): Scholarship => ({
      id: String(row.id),
      title: String(row.title),
      forClasses: String(row.for_classes),
      eligibility: String(row.eligibility),
      timingNote: String(row.timing_note),
      officialUrl: String(row.official_url),
    }),
  );
  const careers = careerRows.map(
    (row): CareerNote => ({
      id: String(row.id),
      stage: String(row.stage),
      titleEn: String(row.title_en),
      titleHi: String(row.title_hi),
      bodyEn: String(row.body_en),
      bodyHi: String(row.body_hi),
    }),
  );

  const mapSimple = {
    slots: slotRows.map(
      (row): Slot => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        classLabel: String(row.class_label),
        periodNo: asNum(row.period_no),
        subject: String(row.subject),
        teacherName: String(row.teacher_name),
        weekday: row.weekday == null ? 0 : asNum(row.weekday),
        startsAt: String(row.starts_at ?? ""),
        endsAt: String(row.ends_at ?? ""),
      }),
    ),
    books: bookRows.map(
      (row): Book => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        title: String(row.title),
        author: String(row.author ?? ""),
        copies: asNum(row.copies),
        issuedTo: asNull(row.issued_to),
      }),
    ),
    routes: routeRows.map(
      (row): RouteStop => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        name: String(row.name),
        stops: String(row.stops),
        vehicle: String(row.vehicle),
      }),
    ),
    rooms: roomRows.map(
      (row): Room => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        roomNo: String(row.room_no),
        capacity: asNum(row.capacity),
        occupied: asNum(row.occupied),
      }),
    ),
    items: itemRows.map(
      (row): Item => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        name: String(row.name),
        qty: asNum(row.qty),
        unit: String(row.unit),
        reorderAt: asNum(row.reorder_at),
      }),
    ),
    expenses: expenseRows.map(
      (row): Expense => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        category: String(row.category),
        amountPaise: asNum(row.amount_paise),
        note: String(row.note),
        spentOn: asDate(row.spent_on),
      }),
    ),
    leaves: leaveRows.map(
      (row): Leave => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        staffId: String(row.staff_id),
        fromDay: asDate(row.from_day),
        toDay: asDate(row.to_day),
        reason: String(row.reason),
        status: String(row.status),
      }),
    ),
    salaries: salaryRows.map(
      (row): Salary => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        staffId: String(row.staff_id),
        monthLabel: String(row.month_label),
        amountPaise: asNum(row.amount_paise),
        status: String(row.status),
      }),
    ),
    certificates: certificateRows
      .map(
        (row): Certificate => ({
          id: String(row.id),
          schoolId: String(row.school_id),
          learnerId: String(row.learner_id),
          kind: String(row.kind),
          body: String(row.body),
          issuedOn: asDate(row.issued_on),
        }),
      )
      .filter((row) => learnerIds.has(row.learnerId)),
    events: eventRows.map(
      (row): SchoolEvent => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        title: String(row.title),
        day: asDate(row.day),
        place: String(row.place),
      }),
    ),
    documents: documentRows.map(
      (row): Doc => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        title: String(row.title),
        note: String(row.note),
      }),
    ),
    materials: materialRows.map(
      (row): Material => ({
        id: String(row.id),
        schoolId: String(row.school_id),
        classLabel: String(row.class_label),
        subject: String(row.subject),
        title: String(row.title),
        body: String(row.body),
      }),
    ),
    messages: messageRows
      .map(
        (row): Message => ({
          id: String(row.id),
          schoolId: String(row.school_id),
          fromRole: String(row.from_role),
          learnerId: asNull(row.learner_id),
          body: String(row.body),
          createdAt: asString(row.created_at),
        }),
      )
      .filter((row) => !row.learnerId || learnerIds.has(row.learnerId)),
  };

  const notifications = (
    await sql<Row>`select * from notifications where user_id = ${userId} order by created_at desc limit 30`
  ).map(
    (row): Note => ({
      id: String(row.id),
      title: String(row.title),
      body: String(row.body),
      readAt: row.read_at ? asString(row.read_at) : null,
      createdAt: asString(row.created_at),
    }),
  );
  const audits = (
    admin
      ? await sql<Row>`select * from audit_logs order by created_at desc limit 40`
      : await sql<Row>`select * from audit_logs where user_id = ${userId} order by created_at desc limit 40`
  ).map(
    (row): Audit => ({
      id: String(row.id),
      schoolId: asNull(row.school_id),
      action: String(row.action),
      detail: String(row.detail),
      createdAt: asString(row.created_at),
    }),
  );
  const aiTurns = (
    await sql<Row>`select * from ai_messages where user_id = ${userId} order by created_at desc limit 40`
  )
    .map(
      (row): AiTurn => ({
        id: String(row.id),
        learnerId: asNull(row.learner_id),
        role: String(row.role),
        content: String(row.content),
      }),
    )
    .reverse();
  const progress = (
    await sql<Row>`select learner_id, node_id from lesson_progress where user_id = ${userId}`
  )
    .map((row): Progress => ({ learnerId: String(row.learner_id), nodeId: String(row.node_id) }))
    .filter((row) => learnerIds.has(row.learnerId));
  const quizzes = (
    await sql<Row>`select learner_id, node_id, score, total from quiz_attempts where user_id = ${userId} order by created_at desc`
  )
    .map(
      (row): QuizScore => ({
        learnerId: String(row.learner_id),
        nodeId: String(row.node_id),
        score: asNum(row.score),
        total: asNum(row.total),
      }),
    )
    .filter((row) => learnerIds.has(row.learnerId));
  const planner = (
    await sql<Row>`select * from planner_tasks where user_id = ${userId}`
  )
    .map(
      (row): PlannerTask => ({
        id: String(row.id),
        learnerId: String(row.learner_id),
        title: String(row.title),
        dayLabel: String(row.day_label),
        done: asBool(row.done),
      }),
    )
    .filter((row) => learnerIds.has(row.learnerId));
  const used = await sql<{ n: number }>`
    select count(*)::int as n from ai_logs where user_id = ${userId} and created_at::date = current_date
  `;
  const founding = await sql<{ n: number }>`select count(*)::int as n from schools where founding = true`;
  const todayRow = await sql<{ today: string }>`select current_date as today`;

  const tierOf = (schoolId: string) =>
    tierForRole(
      activeRole,
      dataTier(access.ownerSchoolIds.includes(schoolId), access.rolesBySchool[schoolId] ?? []),
    );
  const classesOf = (schoolId: string) =>
    new Set(learners.filter((learner) => learner.schoolId === schoolId).map((learner) => learner.classLabel));
  const classVisible = (schoolId: string, classLabel: string) =>
    seesClassRow(tierOf(schoolId), classLabel, classesOf(schoolId)) && (activeRole !== "teacher" || teacherSeesClass(given.get(schoolId) ?? "*", classLabel));

  const staffVisible = staff.filter((row) => tierOf(row.schoolId) !== "family");
  const homeworkVisible = homework.filter((row) => classVisible(row.schoolId, row.classLabel));
  const noticesVisible = notices.filter((row) => {
    const tier = tierOf(row.schoolId);
    if (tier !== "family") return true;
    return familyMaySeeNotice(row.audience, access.rolesBySchool[row.schoolId] ?? []);
  });
  const assessmentsVisible = assessments.filter((row) => classVisible(row.schoolId, row.classLabel));
  const slotsVisible = mapSimple.slots.filter((row) => classVisible(row.schoolId, row.classLabel));
  const materialsVisible = mapSimple.materials.filter((row) => classVisible(row.schoolId, row.classLabel));
  const messagesVisible = mapSimple.messages.filter((row) => {
    const tier = tierOf(row.schoolId);
    if (tier === "desk") return true;
    return row.learnerId != null && learnerIds.has(row.learnerId);
  });
  const certificatesVisible = mapSimple.certificates.filter((row) => tierOf(row.schoolId) !== "teacher");
  const office = <T extends { schoolId: string }>(rows: T[]) => rows.filter((row) => seesOfficeData(tierOf(row.schoolId)));
  let activeSchoolId = asNull(profileRow.active_school_id);
  if (activeSchoolId && !schoolIds.includes(activeSchoolId)) activeSchoolId = schoolIds[0] ?? null;
  if (!activeSchoolId) activeSchoolId = schoolIds[0] ?? null;
  let activeLearnerId = asNull(profileRow.active_learner_id);
  if (activeLearnerId && !learnerIds.has(activeLearnerId)) activeLearnerId = learners[0]?.id ?? null;
  if (!activeLearnerId) activeLearnerId = learners[0]?.id ?? null;

  const passwordFlag = await sql<{ must: boolean }>`
    select true as must from staff where user_id = ${userId} and must_change_password = true
    union all select true from profiles where user_id = ${userId} and must_change_password = true limit 1
  `;
  const profile: Profile = {
    displayName: activeRole === "teacher" && schools.some((row) => row.demo && row.id === activeSchoolId) ? DEMO.teacher : String(profileRow.display_name),
    email: String(profileRow.email ?? ""),
    language: profileRow.language === "hi" ? "hi" : "en",
    theme: profileRow.theme === "dark" ? "dark" : "light",
    activeRole,
    activeSchoolId,
    activeLearnerId,
    isPlatformAdmin: admin,
    notifyHomework: asBool(profileRow.notify_homework),
    notifyAttendance: asBool(profileRow.notify_attendance),
    notifyFees: asBool(profileRow.notify_fees),
    notifyExams: asBool(profileRow.notify_exams),
    lowData: asBool(profileRow.low_data),
    mustChangePassword: passwordFlag[0]?.must === true,
  };

  let directory: DirectoryRow[] | null = null;
  let platformCounts: Workspace["platformCounts"] = null;
  if (admin) {
    const directoryRows = await sql<Row>`
      select s.id, s.name, s.district, s.state_name, s.plan_id, s.status, s.founding,
        (select count(*)::int from learners l where l.school_id = s.id) as students
      from schools s order by s.created_at desc
    `;
    directory = directoryRows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      district: String(row.district),
      stateName: String(row.state_name),
      planId: String(row.plan_id),
      status: String(row.status),
      founding: asBool(row.founding),
      students: asNum(row.students),
    }));
    const counts = await sql<Row>`
      select
        (select count(*)::int from schools) as schools,
        (select count(*)::int from learners) as learners,
        (select count(*)::int from staff) as staff,
        (select count(*)::int from schools where founding = true) as founding,
        (select count(*)::int from ai_logs) as ai_calls
    `;
    platformCounts = {
      schools: asNum(counts[0]?.schools),
      learners: asNum(counts[0]?.learners),
      staff: asNum(counts[0]?.staff),
      founding: asNum(counts[0]?.founding),
      aiCalls: asNum(counts[0]?.ai_calls),
    };
  }

  const activity: InstituteEvent[] = [];
  for (const schoolId of schoolIds) {
    const tier = tierOf(schoolId);
    const rows = await sql<Row>`
      select * from institute_events where school_id = ${schoolId} order by created_at desc limit 40
    `;
    const ids = new Set(learners.filter((learner) => learner.schoolId === schoolId).map((learner) => learner.id));
    for (const row of rows) {
      const audience = row.audience === "office" || row.audience === "staff" ? row.audience : "family";
      const event: InstituteEvent = {
        id: String(row.id),
        schoolId,
        entityType: String(row.entity_type),
        entityId: String(row.entity_id ?? ""),
        learnerId: asNull(row.learner_id),
        classLabel: asNull(row.class_label),
        audience,
        summary: String(row.summary),
        createdAt: asString(row.created_at),
      };
      if (maySeeActivity(tier, event, ids, classesOf(schoolId))) activity.push(event);
    }
  }
  activity.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const { aiLimits, offFeatures } = await import("./secrets.server");
  const limits = await aiLimits(sql, AI_DAILY_CAP, SCHOOL_AI_CAP);
  const off = profile.activeSchoolId ? await offFeatures(sql, profile.activeSchoolId) : [];

  return {
    profile,
    roles,
    schools,
    learners,
    staff: staffVisible,
    attendance,
    homework: homeworkVisible,
    submissions,
    invoices,
    notices: noticesVisible,
    assessments: assessmentsVisible,
    scores,
    nodes,
    questions,
    scholarships,
    careers,
    plans,
    boards,
    ...mapSimple,
    slots: slotsVisible,
    books: mapSimple.books.map((book) => (seesOfficeData(tierOf(book.schoolId)) ? book : { ...book, issuedTo: null })),
    routes: office(mapSimple.routes),
    buses: await liveBuses(sql, schoolIds),
    rooms: office(mapSimple.rooms),
    items: office(mapSimple.items),
    expenses: office(mapSimple.expenses),
    leaves: office(mapSimple.leaves),
    salaries: office(mapSimple.salaries),
    certificates: certificatesVisible,
    documents: office(mapSimple.documents),
    materials: materialsVisible,
    messages: messagesVisible,
    notifications,
    audits,
    aiTurns,
    planner,
    progress,
    quizzes,
    aiUsedToday: asNum(used[0]?.n),
    aiDailyCap: limits.user,
    offFeatures: off,
    foundingSlotsLeft: Math.max(0, FOUNDING_LIMIT - asNum(founding[0]?.n)),
    dbSource,
    today: asDate(todayRow[0]?.today),
    directory,
    platformCounts,
    activity: activity.slice(0, 24),
  };
}

async function runAction(
  sql: Sql,
  userId: string,
  action: Action,
  provisionTeacher?: (
    sql: Sql,
    input: { schoolId: string; ownerUserId: string; name: string; roleTitle: string; subjects: string; assignedClasses: string; orgCode: string },
  ) => Promise<{ teacherCode: string; tempPassword: string }>,
  provisionDriver?: (
    sql: Sql,
    input: { schoolId: string; ownerUserId: string; name: string; orgCode: string; routeId: string },
  ) => Promise<{ driverCode: string; tempPassword: string }>,
): Promise<PerformResult> {
  if (action.type === "profile") {
    const current = (await sql<Row>`select * from profiles where user_id = ${userId}`)[0];
    if (!current) throw new Error("Profile missing");
    const owned = await sql<{ id: string }>`select id from schools where owner_user_id = ${userId}`;
    const membership = await sql<{ role: string }>`select role from memberships where user_id = ${userId}`;
    const roles = availableRoles(
      asBool(current.is_platform_admin),
      owned.length > 0,
      membership.map((row) => row.role as Role),
    );
    if (action.activeRole && !roles.includes(action.activeRole)) {
      throw new Error("That workspace is not open for this account");
    }
    await sql`
      update profiles set
        display_name = ${action.displayName ?? String(current.display_name)},
        language = ${action.language ?? String(current.language)},
        theme = ${action.theme ?? String(current.theme)},
        active_role = ${action.activeRole ?? String(current.active_role)},
        active_school_id = ${action.activeSchoolId ?? current.active_school_id},
        active_learner_id = ${action.activeLearnerId ?? current.active_learner_id},
        notify_homework = ${action.notifyHomework ?? asBool(current.notify_homework)},
        notify_attendance = ${action.notifyAttendance ?? asBool(current.notify_attendance)},
        notify_fees = ${action.notifyFees ?? asBool(current.notify_fees)},
        notify_exams = ${action.notifyExams ?? asBool(current.notify_exams)},
        low_data = ${action.lowData ?? asBool(current.low_data)}
      where user_id = ${userId}
    `;
    if (action.sampleAck && action.schoolId) {
      const role = await campusRole(sql, userId, action.schoolId);
      assertCan(role, ["owner", "school"]);
      await sql`update schools set sample_ack = true where id = ${action.schoolId}`;
    }
    return { ok: true };
  }

  if (action.type === "plan.update") {
    if (!(await isPlatformAdmin(sql, userId))) throw new Error("Only a platform admin can edit prices");
    const updated = await sql`update plans set price_inr = ${action.priceInr} where id = ${action.planId} returning id`;
    if (!updated[0]) throw new Error("Plan not found");
    await audit(sql, userId, null, "plan.update", `${action.planId} set to ₹${action.priceInr}`);
    return { ok: true };
  }

  if (action.type === "school.register") {
    throw new Error("A school is opened by the platform admin after the request is approved.");
  }

  if (action.type === "invite.accept") {
    const fails = await sql<{ n: number }>`
      select count(*)::int as n from audit_logs
      where user_id = ${userId}
        and action = ${"invite.fail"}
        and created_at > now() - interval '15 minutes'
    `;
    if (asNum(fails[0]?.n) >= INVITE_FAIL_CAP) {
      throw new Error("Too many attempts. Wait 15 minutes and try again.");
    }
    const invite = await sql<Row>`
      select school_id, role, learner_id from invites
      where code = ${action.code}
        and used_at is null
        and expires_at > now()
    `;
    if (!invite[0]) {
      await audit(sql, userId, null, "invite.fail", "rejected");
      throw new Error("Invite code is invalid, expired, or already used.");
    }
    const schoolId = String(invite[0].school_id);
    const role = String(invite[0].role);
    const linkedId = invite[0].learner_id ? String(invite[0].learner_id) : null;
    if ((role === "parent" || role === "student") && !linkedId) {
      throw new Error("This invite is not attached to a child.");
    }
    if (linkedId && role === "parent") {
      const claimed = await sql`
        update learners set guardian_user_id = ${userId}
        where id = ${linkedId} and school_id = ${schoolId}
          and (guardian_user_id is null or guardian_user_id = '' or guardian_user_id = ${userId})
        returning id
      `;
      if (!claimed[0]) throw new Error("This child is already linked to a parent.");
      // Brothers and sisters on the same mobile come with the first code. A number on very many children is not one family.
      await sql`
        update learners l set guardian_user_id = ${userId}
        where l.school_id = ${schoolId} and (l.guardian_user_id is null or l.guardian_user_id = '')
          and length(right(regexp_replace(l.guardian_phone, '[^0-9]', '', 'g'), 10)) = 10
          and right(regexp_replace(l.guardian_phone, '[^0-9]', '', 'g'), 10) = (select right(regexp_replace(guardian_phone, '[^0-9]', '', 'g'), 10) from learners where id = ${linkedId})
          and (select count(*) from learners n where n.school_id = ${schoolId} and right(regexp_replace(n.guardian_phone, '[^0-9]', '', 'g'), 10) = right(regexp_replace(l.guardian_phone, '[^0-9]', '', 'g'), 10)) <= ${FAMILY_MAX}
      `;
    }
    if (linkedId && role === "student") {
      const claimed = await sql`
        update learners set linked_user_id = ${userId}
        where id = ${linkedId} and school_id = ${schoolId}
          and (linked_user_id is null or linked_user_id = '' or linked_user_id = ${userId})
        returning id
      `;
      if (!claimed[0]) throw new Error("This child already has a student login.");
    }
    const used = await sql`
      update invites
      set used_at = now(), used_by = ${userId}
      where code = ${action.code}
        and used_at is null
        and expires_at > now()
      returning code
    `;
    if (!used[0]) {
      throw new Error("Invite code is invalid, expired, or already used.");
    }
    await sql`
      insert into memberships (id, user_id, school_id, role)
      values (${crypto.randomUUID()}, ${userId}, ${schoolId}, ${role})
      on conflict (user_id, school_id, role) do nothing
    `;
    if (linkedId) {
      await sql`
        update profiles set active_school_id = ${schoolId}, active_role = ${role}, active_learner_id = ${linkedId}
        where user_id = ${userId}
      `;
    } else {
      await sql`
        update profiles set active_school_id = ${schoolId}, active_role = ${role} where user_id = ${userId}
      `;
    }
    await audit(sql, userId, schoolId, "invite.accept", role);
    return { ok: true };
  }

  if (action.type === "notification.read") {
    await sql`
      update notifications set read_at = now()
      where id = ${action.notificationId} and user_id = ${userId}
    `;
    return { ok: true };
  }

  if (!("schoolId" in action) || !action.schoolId) throw new Error("School is required");
  const schoolId = action.schoolId;
  const role = await campusRole(sql, userId, schoolId);
  const school = (await sql<Row>`select * from schools where id = ${schoolId}`)[0];
  if (!school) throw new Error("School not found");
  const todayRow = await sql<{ today: string }>`select current_date::text as today`;
  const today = String(todayRow[0]?.today ?? "").slice(0, 10);
  const trialEnds = school.trial_ends_on ? asDate(school.trial_ends_on) : null;
  if (!writesAllowed(String(school.status), trialEnds, today)) {
    throw new Error(
      String(school.status) === "suspended"
        ? "This campus is suspended."
        : "This campus trial has ended. New records are paused until the plan is renewed.",
    );
  }

  if (role === "teacher") await teacherClassGuard(sql, userId, schoolId, action);

  const desk = ["owner", "school"];
  const teach = ["owner", "school", "teacher"];
  const study = ["owner", "school", "teacher", "student"];

  switch (action.type) {
    case "attendance": {
      assertCan(role, teach);
      const learner = await learnerRow(sql, action.learnerId, schoolId);
      assertLearnerSchool(learner, schoolId);
      await sql`
        insert into attendance_marks (id, school_id, owner_user_id, learner_id, day, status)
        values (${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.learnerId}, ${action.day}, ${action.status})
        on conflict (learner_id, day) do update set status = ${action.status}
      `;
      await audit(sql, userId, schoolId, "attendance", `${action.day} ${action.status}`);
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "attendance",
        entityId: action.learnerId,
        learnerId: action.learnerId,
        audience: "family",
        summary: `${action.day}: marked ${action.status}`,
      });
      if (action.status === "absent" || action.status === "late") {
        await notifyFamily(sql, schoolId, "attendance", "Attendance", `${action.day}: ${action.status}`, {
          learnerId: action.learnerId,
        });
      }
      let call: "sent" | "failed" | "no_phone" | "not_configured" | "skipped" | "pending" | "off" | "paused" | "school_off" | undefined;
      let sms: "sent" | "failed" | "no_phone" | "not_configured" | "skipped" | "pending" | "off" | "paused" | "school_off" | undefined;
      if (action.status === "absent") {
        const { callAbsentParent, textAbsentParent } = await import("./voice.server");
        call = await callAbsentParent(schoolId, action.learnerId, action.day);
        sms = await textAbsentParent(schoolId, action.learnerId, action.day);
      }
      await (await import("./whatsapp.server")).waAttendance(schoolId, [action.learnerId], action.day, action.status);
      return { ok: true as const, call, sms };
    }
    case "homework.create": {
      assertCan(role, teach);
      await sql`
        insert into homework (id, school_id, owner_user_id, title, subject, class_label, due_on, instructions)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.title},
          ${action.subject}, ${action.classLabel}, ${action.dueOn}, ${action.instructions}
        )
      `;
      await notifyFamily(sql, schoolId, "homework", "Homework", action.title, { classLabel: action.classLabel });
      await audit(sql, userId, schoolId, "homework.create", action.title);
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "homework",
        classLabel: action.classLabel,
        audience: "family",
        summary: `Homework for class ${action.classLabel}: ${action.title}`,
      });
      return { ok: true };
    }
    case "homework.submit": {
      assertCan(role, study);
      const learner = await learnerRow(sql, action.learnerId, schoolId);
      assertLearnerSchool(learner, schoolId);
      if (!submitsAsSelf(role ?? "", asNull(learner.linked_user_id), userId)) {
        throw new Error("Only this student can submit that.");
      }
      const hw = await sql`select id from homework where id = ${action.homeworkId} and school_id = ${schoolId}`;
      if (!hw[0]) throw new Error("Homework not found");
      await sql`
        insert into homework_submissions (
          id, homework_id, learner_id, school_id, owner_user_id, note, attachment_name, attachment_data, status
        ) values (
          ${crypto.randomUUID()}, ${action.homeworkId}, ${action.learnerId}, ${schoolId},
          ${String(school.owner_user_id)}, ${action.note}, ${action.attachmentName || null},
          ${action.attachmentData || null}, ${"submitted"}
        )
        on conflict (homework_id, learner_id) do update set
          note = ${action.note},
          attachment_name = ${action.attachmentName || null},
          attachment_data = ${action.attachmentData || null},
          status = ${"submitted"},
          submitted_at = now()
      `;
      await audit(sql, userId, schoolId, "homework.submit", action.homeworkId);
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "homework",
        entityId: action.homeworkId,
        learnerId: action.learnerId,
        audience: "staff",
        summary: "Homework submitted",
      });
      return { ok: true };
    }
    case "homework.review": {
      assertCan(role, teach);
      const sub = await sql<Row>`select * from homework_submissions where id = ${action.submissionId} and school_id = ${schoolId}`;
      if (!sub[0]) throw new Error("Submission not found");
      await sql`
        update homework_submissions set feedback = ${action.feedback}, status = ${action.status}
        where id = ${action.submissionId} and school_id = ${schoolId}
      `;
      await audit(sql, userId, schoolId, "homework.review", action.status);
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "homework",
        entityId: action.submissionId,
        learnerId: String(sub[0].learner_id),
        audience: "family",
        summary: `Homework ${action.status}`,
      });
      return { ok: true };
    }
    case "notice.create": {
      assertCan(role, teach);
      await sql`
        insert into notices (id, school_id, owner_user_id, title, body, audience, urgent)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.title},
          ${action.body}, ${action.audience}, ${action.urgent}
        )
      `;
      const audience = action.audience.trim().toLowerCase();
      const parents = audience === "all" || audience === "everyone" || audience === "" || audience === "parents" || audience === "parent" || audience === "families";
      const students = audience === "all" || audience === "everyone" || audience === "" || audience === "students" || audience === "student";
      const people = await sql.query<{ user_id: string }>(
        `select distinct user_id from (
           select guardian_user_id as user_id from learners
           where school_id = $1 and guardian_user_id is not null and $2 = true
           union
           select linked_user_id from learners
           where school_id = $1 and linked_user_id is not null and $3 = true
         ) ids where user_id is not null`,
        [schoolId, parents, students],
      );
      for (const person of people) {
        await sql`
          insert into notifications (id, user_id, school_id, title, body)
          values (${crypto.randomUUID()}, ${person.user_id}, ${schoolId}, ${action.title}, ${action.body.slice(0, 180)})
        `;
      }
      const { sendPush } = await import("./push.server");
      await sendPush(people.map((person) => person.user_id), action.title, action.body.slice(0, 160));
      await audit(sql, userId, schoolId, "notice.create", action.title);
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "notice",
        audience: "family",
        summary: `Notice: ${action.title}`,
      });
      return { ok: true };
    }
    case "fee.create": {
      assertCan(role, desk);
      const learner = await learnerRow(sql, action.learnerId, schoolId);
      assertLearnerSchool(learner, schoolId);
      await sql`
        insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.learnerId},
          ${action.title}, ${action.amountRupees * 100}, ${"pending"}
        )
      `;
      await audit(sql, userId, schoolId, "fee.create", action.title);
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "fee",
        learnerId: action.learnerId,
        audience: "family",
        summary: `Fee recorded: ${action.title}`,
      });
      await notifyFamily(sql, schoolId, "fees", "Fee", action.title, { learnerId: action.learnerId });
      await (await import("./whatsapp.server")).waNewFees(schoolId, action.title, [action.learnerId]);
      return { ok: true };
    }
    case "fee.pay": {
      // Only the office can say money arrived. A parent sends a payment reference, and the office checks it.
      assertCan(role, desk);
      const learnerIdRow = await sql<Row>`select learner_id, status from fee_invoices where id = ${action.invoiceId} and school_id = ${schoolId}`;
      if (!learnerIdRow[0]) throw new Error("Invoice not found");
      if (String(learnerIdRow[0].status) === "paid") throw new Error("This fee already has a receipt.");
      const receipt = `R-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      await sql`
        update fee_invoices set
          status = ${"paid"}, method = ${action.method}, reference_no = ${action.referenceNo || null},
          receipt_no = ${receipt}, paid_on = current_date
        where id = ${action.invoiceId} and school_id = ${schoolId} and status <> ${"paid"}
      `;
      await sql`update payment_claims set status = ${"accepted"}, decided_at = now() where invoice_id = ${action.invoiceId} and status = ${"pending"}`;
      await audit(sql, userId, schoolId, "fee.pay", receipt);
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "fee",
        entityId: action.invoiceId,
        learnerId: String(learnerIdRow[0].learner_id),
        audience: "family",
        summary: "Fee marked paid",
      });
      await (await import("./whatsapp.server")).waReceipt(schoolId, action.invoiceId);
      return { ok: true };
    }
    case "assessment.create": {
      assertCan(role, teach);
      await sql`
        insert into assessments (id, school_id, owner_user_id, title, subject, class_label, kind, max_marks)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.title},
          ${action.subject}, ${action.classLabel}, ${action.kind}, ${action.maxMarks}
        )
      `;
      await audit(sql, userId, schoolId, "assessment.create", action.title);
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "marks",
        classLabel: action.classLabel,
        audience: "family",
        summary: `Exam for class ${action.classLabel}: ${action.title}`,
      });
      return { ok: true };
    }
    case "score.save": {
      assertCan(role, teach);
      const exam = await sql<Row>`select max_marks from assessments where id = ${action.assessmentId} and school_id = ${schoolId}`;
      if (!exam[0]) throw new Error("Assessment not found");
      if (action.marks > asNum(exam[0].max_marks)) throw new Error("Marks cannot exceed the maximum");
      const learner = await learnerRow(sql, action.learnerId, schoolId);
      assertLearnerSchool(learner, schoolId);
      await sql`
        insert into assessment_scores (id, assessment_id, learner_id, school_id, owner_user_id, marks)
        values (
          ${crypto.randomUUID()}, ${action.assessmentId}, ${action.learnerId}, ${schoolId},
          ${String(school.owner_user_id)}, ${action.marks}
        )
        on conflict (assessment_id, learner_id) do update set marks = ${action.marks}
      `;
      await audit(sql, userId, schoolId, "score.save", String(action.marks));
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "marks",
        entityId: action.assessmentId,
        learnerId: action.learnerId,
        audience: "family",
        summary: "Marks saved",
      });
      await notifyFamily(sql, schoolId, "exams", "Marks", `${action.marks} marks saved`, { learnerId: action.learnerId });
      return { ok: true };
    }
    case "progress.toggle": {
      assertCan(role, ["owner", "school", "student"]);
      const learner = await learnerRow(sql, action.learnerId, schoolId);
      assertLearnerSchool(learner, schoolId);
      if (!submitsAsSelf(role ?? "", asNull(learner.linked_user_id), userId)) {
        throw new Error("Only this student can submit that.");
      }
      const existing = await sql`
        select node_id from lesson_progress
        where user_id = ${userId} and learner_id = ${action.learnerId} and node_id = ${action.nodeId}
      `;
      if (existing[0]) {
        await sql`
          delete from lesson_progress
          where user_id = ${userId} and learner_id = ${action.learnerId} and node_id = ${action.nodeId}
        `;
      } else {
        await sql`
          insert into lesson_progress (user_id, learner_id, node_id)
          values (${userId}, ${action.learnerId}, ${action.nodeId})
        `;
      }
      return { ok: true };
    }
    case "quiz.submit": {
      assertCan(role, study);
      const learner = await learnerRow(sql, action.learnerId, schoolId);
      assertLearnerSchool(learner, schoolId);
      if (!submitsAsSelf(role ?? "", asNull(learner.linked_user_id), userId)) {
        throw new Error("Only this student can submit that.");
      }
      const keyed = await sql<Row>`
        select id, answer_index, explanation_en, explanation_hi
        from practice_questions where node_id = ${action.nodeId}
      `;
      const questions: ScoreQuestion[] = keyed.map((row) => ({
        id: String(row.id),
        answerIndex: asNum(row.answer_index),
        explanationEn: String(row.explanation_en),
        explanationHi: String(row.explanation_hi),
      }));
      if (!questions.length) throw new Error("This lesson has no practice set yet");
      const scored = scoreQuiz(questions, action.answers);
      await sql`
        insert into quiz_attempts (id, user_id, learner_id, node_id, score, total)
        values (${crypto.randomUUID()}, ${userId}, ${action.learnerId}, ${action.nodeId}, ${scored.score}, ${scored.total})
      `;
      const review: QuizReview[] = scored.review;
      return { ok: true, review, score: scored.score, total: scored.total };
    }
    case "planner.add": {
      assertCan(role, study);
      const learner = await learnerRow(sql, action.learnerId, schoolId);
      assertLearnerSchool(learner, schoolId);
      if (!submitsAsSelf(role ?? "", asNull(learner.linked_user_id), userId)) {
        throw new Error("Only this student can submit that.");
      }
      await sql`
        insert into planner_tasks (id, user_id, learner_id, school_id, title, day_label, done)
        values (${crypto.randomUUID()}, ${userId}, ${action.learnerId}, ${schoolId}, ${action.title}, ${action.dayLabel}, ${false})
      `;
      return { ok: true };
    }
    case "planner.toggle": {
      assertCan(role, study);
      const task = await sql<Row>`
        select learner_id from planner_tasks
        where id = ${action.taskId} and user_id = ${userId} and school_id = ${schoolId}
      `;
      if (!task[0]) throw new Error("Task not found");
      const learner = await learnerRow(sql, String(task[0].learner_id), schoolId);
      assertLearnerSchool(learner, schoolId);
      if (!submitsAsSelf(role ?? "", asNull(learner.linked_user_id), userId)) {
        throw new Error("Only this student can submit that.");
      }
      await sql`
        update planner_tasks set done = not done
        where id = ${action.taskId} and user_id = ${userId} and school_id = ${schoolId}
      `;
      return { ok: true };
    }
    case "message.send": {
      assertCan(role, ["owner", "school", "teacher", "parent", "student"]);
      if (role !== "owner" && role !== "school" && role !== "teacher" && role !== "parent" && role !== "student") {
        throw new Error("You cannot change another school's records.");
      }
      const learner = await learnerRow(sql, action.learnerId, schoolId);
      assertLearnerSchool(learner, schoolId);
      if (!canActAsLearner(role, learner, userId)) throw new Error("This student record is not linked to you");
      const fromRole = messageRole(role);
      await sql`
        insert into messages (id, school_id, owner_user_id, from_role, learner_id, body)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${fromRole},
          ${action.learnerId}, ${action.body}
        )
      `;
      return { ok: true };
    }
    case "learner.admit": {
      assertCan(role, desk);
      const count = await sql<{ n: number }>`select count(*)::int as n from learners where school_id = ${schoolId}`;
      if (asNum(count[0]?.n) >= asNum(school.student_cap)) {
        throw new Error("This plan's student limit is full");
      }
      const learnerId = crypto.randomUUID();
      await sql`
        insert into learners (
          id, school_id, owner_user_id, name, class_label, section, roll_no, guardian_name,
          guardian_phone, board_id, stream, consent_on, sample
        ) values (
          ${learnerId}, ${schoolId}, ${String(school.owner_user_id)}, ${action.name},
          ${action.classLabel}, ${action.section}, ${action.rollNo}, ${action.guardianName},
          ${action.guardianPhone}, ${String(school.board_id)}, ${action.stream || null}, current_date, ${false}
        )
      `;
      await audit(sql, userId, schoolId, "learner.admit", action.name);
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "admission",
        entityId: learnerId,
        learnerId,
        classLabel: action.classLabel,
        audience: "office",
        summary: `Student admitted in class ${action.classLabel}`,
      });
      return { ok: true };
    }
    case "learner.remove": {
      assertCan(role, desk);
      await sql`delete from learners where id = ${action.learnerId} and school_id = ${schoolId}`;
      await audit(sql, userId, schoolId, "learner.remove", action.learnerId);
      return { ok: true };
    }
    case "sample.clear": {
      assertCan(role, desk);
      await sql`delete from learners where school_id = ${schoolId} and sample = true`;
      await sql`update schools set sample = false, sample_ack = true where id = ${schoolId}`;
      await audit(sql, userId, schoolId, "sample.clear", "Sample students removed");
      return { ok: true };
    }
    case "staff.add": {
      assertCan(role, desk);
      let orgCode = String(school.org_code ?? "");
      if (!orgCode) {
        const assigned = await assignOrg(sql, schoolId, String(school.name));
        orgCode = assigned.orgCode;
      }
      if (!provisionTeacher) throw new Error("Teacher login could not be created.");
      const issued = await provisionTeacher(sql, {
        schoolId,
        ownerUserId: String(school.owner_user_id),
        name: action.name,
        roleTitle: action.roleTitle,
        subjects: action.subjects,
        assignedClasses: action.assignedClasses,
        orgCode,
      });
      await audit(sql, userId, schoolId, "staff.add", issued.teacherCode);
      return { ok: true, teacherCode: issued.teacherCode, tempPassword: issued.tempPassword };
    }
    case "driver.add": {
      assertCan(role, desk);
      if (!provisionDriver) throw new Error("Driver login could not be created.");
      const route = await sql`select id from bus_routes where id = ${action.routeId} and school_id = ${schoolId}`;
      if (!route[0]) throw new Error("Save the bus route first.");
      let orgCode = String(school.org_code ?? "");
      if (!orgCode) {
        const assigned = await assignOrg(sql, schoolId, String(school.name));
        orgCode = assigned.orgCode;
      }
      const issued = await provisionDriver(sql, {
        schoolId,
        ownerUserId: String(school.owner_user_id),
        name: action.name,
        orgCode,
        routeId: action.routeId,
      });
      await audit(sql, userId, schoolId, "driver.add", issued.driverCode);
      return { ok: true, driverCode: issued.driverCode, tempPassword: issued.tempPassword };
    }
    case "bus.ping": {
      assertCan(role, ["driver", "owner", "school"]);
      const route = await sql`select id from bus_routes where id = ${action.routeId} and school_id = ${schoolId}`;
      if (!route[0]) throw new Error("That bus route is not on this campus.");
      const recent = await sql`
        select id from bus_pings
        where driver_user_id = ${userId} and recorded_at > now() - interval '12 seconds'
        limit 1
      `;
      if (recent[0]) return { ok: true };
      await sql`
        insert into bus_pings (id, school_id, route_id, driver_user_id, lat, lng, accuracy_m)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${action.routeId}, ${userId},
          ${action.lat}, ${action.lng}, ${action.accuracyM}
        )
      `;
      return { ok: true };
    }
    case "library.toggle": {
      assertCan(role, desk);
      if (action.bookId) {
        const book = await sql<Row>`select issued_to from library_books where id = ${action.bookId} and school_id = ${schoolId}`;
        if (!book[0]) throw new Error("Book not found");
        const next = book[0].issued_to ? null : action.learnerId || null;
        await sql`update library_books set issued_to = ${next} where id = ${action.bookId}`;
      } else if (action.title) {
        const copies = action.copies && action.copies > 0 ? action.copies : 1;
        await sql`
          insert into library_books (id, school_id, owner_user_id, title, author, copies)
          values (${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.title}, ${action.author || ""}, ${copies})
        `;
      } else throw new Error("Add a title or choose a book");
      return { ok: true };
    }
    case "expense.add": {
      assertCan(role, desk);
      await sql`
        insert into expenses (id, school_id, owner_user_id, category, amount_paise, note, spent_on)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.category},
          ${action.amountRupees * 100}, ${action.note}, ${action.spentOn}
        )
      `;
      return { ok: true };
    }
    case "inventory.adjust": {
      assertCan(role, desk);
      if (action.itemId) {
        await sql`update inventory_items set qty = ${action.qty} where id = ${action.itemId} and school_id = ${schoolId}`;
      } else if (action.name) {
        await sql`
          insert into inventory_items (id, school_id, owner_user_id, name, qty, unit, reorder_at)
          values (${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.name}, ${action.qty}, ${action.unit || "nos"}, ${2})
        `;
      }
      return { ok: true };
    }
    case "leave.request": {
      // A teacher asks for their own leave from My work. Only the office writes one for somebody else.
      assertCan(role, desk);
      await sql`
        insert into leave_requests (id, school_id, owner_user_id, staff_id, from_day, to_day, reason, status)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.staffId},
          ${action.fromDay}, ${action.toDay}, ${action.reason}, ${"pending"}
        )
      `;
      return { ok: true };
    }
    case "leave.decide": {
      assertCan(role, desk);
      await sql`
        update leave_requests set status = ${action.status}
        where id = ${action.leaveId} and school_id = ${schoolId}
      `;
      return { ok: true };
    }
    case "route.add": {
      assertCan(role, desk);
      const routeId = crypto.randomUUID();
      await sql`
        insert into bus_routes (id, school_id, owner_user_id, name, stops, vehicle)
        values (${routeId}, ${schoolId}, ${String(school.owner_user_id)}, ${action.name}, ${action.stops}, ${action.vehicle})
      `;
      await noteEvent(sql, {
        schoolId,
        actorUserId: userId,
        entityType: "bus",
        entityId: routeId,
        audience: "office",
        summary: `Bus route saved: ${action.name}`,
      });
      return { ok: true };
    }
    case "hostel.add": {
      assertCan(role, desk);
      await sql`update schools set hostel_enabled = true where id = ${schoolId}`;
      await sql`
        insert into hostel_rooms (id, school_id, owner_user_id, room_no, capacity, occupied)
        values (${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.roomNo}, ${action.capacity}, ${0})
      `;
      return { ok: true };
    }
    case "event.add": {
      assertCan(role, desk);
      await sql`
        insert into school_events (id, school_id, owner_user_id, title, day, place)
        values (${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.title}, ${action.day}, ${action.place})
      `;
      return { ok: true };
    }
    case "salary.add": {
      assertCan(role, desk);
      await sql`
        insert into salary_slips (id, school_id, owner_user_id, staff_id, month_label, amount_paise, status)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.staffId},
          ${action.monthLabel}, ${action.amountRupees * 100}, ${"draft"}
        )
      `;
      return { ok: true };
    }
    case "salary.pay": {
      assertCan(role, desk);
      await sql`update salary_slips set status = ${"paid"} where id = ${action.slipId} and school_id = ${schoolId}`;
      await audit(sql, userId, schoolId, "salary.pay", action.slipId);
      return { ok: true };
    }
    case "document.add": {
      assertCan(role, desk);
      await sql`
        insert into documents (id, school_id, owner_user_id, title, note)
        values (${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.title}, ${action.note})
      `;
      return { ok: true };
    }
    case "material.add": {
      assertCan(role, teach);
      await sql`
        insert into teacher_materials (id, school_id, owner_user_id, class_label, subject, title, body)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.classLabel},
          ${action.subject}, ${action.title}, ${action.body}
        )
      `;
      return { ok: true };
    }
    case "timetable.add": {
      assertCan(role, teach);
      await sql`
        insert into timetable_slots (id, school_id, owner_user_id, class_label, period_no, subject, teacher_name)
        values (
          ${crypto.randomUUID()}, ${schoolId}, ${String(school.owner_user_id)}, ${action.classLabel},
          ${action.periodNo}, ${action.subject}, ${action.teacherName}
        )
      `;
      return { ok: true };
    }
    case "invite.create": {
      assertCan(role, desk);
      const recent = await sql<{ n: number }>`
        select count(*)::int as n from invites
        where owner_user_id = ${userId} and created_at > now() - interval '1 hour'
      `;
      if (asNum(recent[0]?.n) >= INVITE_HOUR_CAP) {
        throw new Error("Too many invite codes. Try again in an hour.");
      }
      // Ten letters and digits a person can read out, without 0, 1, I, L and O.
      const code = Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[byte % 31]).join("");
      let learnerId: string | null = null;
      if (action.learnerId && (action.role === "parent" || action.role === "student")) {
        const learner = await learnerRow(sql, action.learnerId, schoolId);
        assertLearnerSchool(learner, schoolId);
        learnerId = action.learnerId;
      }
      if ((action.role === "parent" || action.role === "student") && !learnerId) {
        throw new Error("Choose the child this invite is for");
      }
      await sql`
        insert into invites (code, school_id, owner_user_id, role, expires_at, learner_id)
        values (${code}, ${schoolId}, ${userId}, ${action.role}, now() + interval '7 days', ${learnerId})
      `;
      await audit(sql, userId, schoolId, "invite.create", action.role);
      return { ok: true, inviteCode: code };
    }
    default:
      return { ok: true };
  }
}

export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  // Sent as plain JSON text. The framework's own format wraps every value, which more than doubles a big school.
  .handler(async ({ context }): Promise<string> => {
    const sql = await getSql();
    return swapQuotes(JSON.stringify(await buildWorkspace(sql, context.userId)));
  });

export const perform = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parseAction(input))
  .handler(async ({ context, data }): Promise<PerformResult> => {
    const sql = await getSql();
    await ensureProfile(sql, context.userId);
    const loginServer = data.type === "staff.add" || data.type === "driver.add" ? await import("./platform-api.server") : null;
    return runAction(sql, context.userId, data, loginServer?.provisionTeacher, loginServer?.provisionDriver);
  });

export const getPublicCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await getSql();
  const plans = await sql<Row>`select id, name, price_inr, min_students, max_students, blurb from plans order by min_students`;
  const boards = await sql<Row>`select id, name, state_name from boards order by name`;
  const founding = await sql<{ n: number }>`select count(*)::int as n from schools where founding = true`;
  return {
    plans: plans.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      priceInr: asNum(row.price_inr),
      minStudents: asNum(row.min_students),
      maxStudents: row.max_students == null ? null : asNum(row.max_students),
      blurb: String(row.blurb),
    })),
    boards: boards.map((row) => ({ id: String(row.id), name: String(row.name), stateName: String(row.state_name) })),
    foundingSlotsLeft: Math.max(0, FOUNDING_LIMIT - asNum(founding[0]?.n)),
    foundingLimit: FOUNDING_LIMIT,
  };
});

export const askTeacher = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Invalid question");
    const body = input as Record<string, unknown>;
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
    const image = typeof body.imageDataUrl === "string" ? body.imageDataUrl : "";
    if (!message && !image) throw new Error("Ask a question first");
    if (image && (!image.startsWith("data:image/") || image.length > 1_500_000)) {
      throw new Error("Use a smaller photo");
    }
    const lang: Lang = body.lang === "hi" ? "hi" : "en";
    return {
      learnerId: typeof body.learnerId === "string" ? body.learnerId.slice(0, 80) : "",
      message,
      image,
      lang,
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const userId = context.userId;
    const learner = data.learnerId ? (await sql<Row>`select * from learners where id = ${data.learnerId}`)[0] : undefined;
    if (data.learnerId && !learner) throw new Error("Student not found");
    if (learner) {
      const role = await campusRole(sql, userId, String(learner.school_id));
      if (!role || !canActAsLearner(role, learner, userId)) {
        throw new Error("You cannot use AI for this student");
      }
    }
    const { aiLimits } = await import("./secrets.server");
    const cap = (await aiLimits(sql, AI_DAILY_CAP, SCHOOL_AI_CAP)).user;
    const blocked = safetyReply(data.message, data.lang);
    const storedUser = data.message || "Photo question";
    await sql`
      insert into ai_messages (id, user_id, learner_id, role, content)
      values (${crypto.randomUUID()}, ${userId}, ${data.learnerId || null}, ${"user"}, ${storedUser})
    `;
    if (blocked) {
      await sql`
        insert into ai_messages (id, user_id, learner_id, role, content)
        values (${crypto.randomUUID()}, ${userId}, ${data.learnerId || null}, ${"assistant"}, ${blocked})
      `;
      return { ok: true as const, text: blocked, used: 0, cap };
    }
    const usedRow = await sql<{ n: number }>`
      select count(*)::int as n from ai_logs where user_id = ${userId} and created_at::date = current_date
    `;
    const used = asNum(usedRow[0]?.n);
    if (used >= cap) {
      return { ok: false as const, error: "Daily AI limit reached. It resets tomorrow.", used, cap };
    }
    const history = await sql<Row>`
      select role, content from ai_messages
      where user_id = ${userId} and learner_id = ${data.learnerId || null}
      order by created_at desc limit 8
    `;
    const classLabel = learner ? String(learner.class_label) : "school";
    const prior = history.reverse().slice(0, -1).map((row) => ({
      role: (String(row.role) === "assistant" ? "assistant" : "user") as "assistant" | "user",
      content: String(row.content),
    }));
    const userContent = data.image
      ? [
          { type: "text" as const, text: data.message || "Please explain the question in this photo." },
          { type: "image_url" as const, image_url: { url: data.image } },
        ]
      : data.message;
    const result = await completeChat(sql, {
      userId,
      schoolId: learner ? String(learner.school_id) : null,
      alias: "smart_teacher",
      purpose: "teacher",
      vars: {
        classLabel,
        stream: learner?.stream ? String(learner.stream) : "not chosen",
        lang: data.lang === "hi" ? "simple Hindi" : "simple English",
      },
      messages: [...prior, { role: "user", content: userContent }],
    });
    if (!result.ok) return { ok: false as const, error: result.error, used, cap };
    await sql`
      insert into ai_messages (id, user_id, learner_id, role, content)
      values (${crypto.randomUUID()}, ${userId}, ${data.learnerId || null}, ${"assistant"}, ${result.text})
    `;
    return { ok: true as const, text: result.text, used: used + 1, cap };
  });
