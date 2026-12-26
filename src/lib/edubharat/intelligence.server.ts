import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";
import { completeChat } from "./gateway";
import { absenceText, asksWhoIsAbsent } from "./power";

type Row = Record<string, unknown>;
type Sql = Awaited<ReturnType<typeof getSql>>;

type Facts = {
  role: string;
  schoolName: string;
  lang: "hi" | "en";
  students: number;
  presentToday: number;
  absentToday: number;
  pendingPaise: number;
  newAdmissions: number;
  waitingAdmissions: number;
  duplicateApplications: number;
  weak: string[];
  classes: { label: string; students: number; present: number }[];
  child: null | {
    name: string;
    classLabel: string;
    present: number;
    marked: number;
    pendingPaise: number;
    homework: string[];
    marks: string[];
  };
};

function num(value: unknown): number {
  return Number(value ?? 0);
}

async function office(sql: Sql, userId: string, schoolId: string) {
  const owned = await sql`select id from schools where id = ${schoolId} and owner_user_id = ${userId}`;
  if (owned[0]) return;
  const member = await sql`
    select role from memberships where user_id = ${userId} and school_id = ${schoolId} and role in (${"school"}, ${"teacher"})
  `;
  if (!member[0]) throw new Error("This campus is not open on this login.");
}

export async function askCampus(userId: string, question: string, lang: "hi" | "en") {
  const sql = await getSql();
  const profile = (await sql<Row>`
    select active_role, active_school_id, active_learner_id, is_platform_admin, language
    from profiles where user_id = ${userId}
  `)[0];
  if (!profile) throw new Error("Sign in again.");
  const role = String(profile.active_role || "school");
  const schoolId = String(profile.active_school_id || "");
  if (!schoolId || role === "driver") throw new Error("Open a school desk before asking.");
  if (role === "platform") throw new Error("District numbers are on the platform desk. This assistant does not open a child's record.");
  if (role === "parent" || role === "student") {
    const member = await sql`select role from memberships where user_id = ${userId} and school_id = ${schoolId} and role = ${role}`;
    if (!member[0]) throw new Error("This child is not linked to this login.");
  } else {
    await office(sql, userId, schoolId);
  }
  const facts = await loadFacts(sql, userId, schoolId, role, String(profile.active_learner_id || ""), lang);
  if (role !== "parent" && role !== "student" && asksWhoIsAbsent(question)) {
    const { absenceReport } = await import("./principal.server");
    const report = await absenceReport(userId, { schoolId, days: 30, classLabel: "" });
    return { text: absenceText(report, lang === "hi" || /[\u0900-\u097F]/.test(question)), source: "records" as const, reviewed: false };
  }
  const creative = /lesson|worksheet|question paper|practice test|prashn|प्रश्न पत्र|पाठ योजना|वर्कशीट|बनाओ/i.test(question);
  let text = answerFromRecords(facts, question);
  let source: "records" | "draft" = "records";
  if (creative && role !== "parent" && role !== "student") {
    const drafted = await draftWithModel(sql, userId, schoolId, question, lang, facts);
    text = drafted.text;
    source = drafted.source;
  }
  await sql`
    insert into audit_logs (id, user_id, school_id, action, detail)
    values (${crypto.randomUUID()}, ${userId}, ${schoolId}, ${"ai.ask"}, ${`${role} ${source}`.slice(0, 240)})
  `;
  return { text, source, reviewed: source === "draft" };
}

async function loadFacts(sql: Sql, userId: string, schoolId: string, role: string, learnerId: string, lang: "hi" | "en"): Promise<Facts> {
  const school = (await sql<Row>`select name, app_display_name from schools where id = ${schoolId}`)[0];
  const family = role === "parent" || role === "student";
  const base: Facts = {
    role,
    schoolName: String(school?.app_display_name || school?.name || "School"),
    lang,
    students: 0,
    presentToday: 0,
    absentToday: 0,
    pendingPaise: 0,
    newAdmissions: 0,
    waitingAdmissions: 0,
    duplicateApplications: 0,
    weak: [],
    classes: [],
    child: null,
  };
  if (family) {
    const columnOk = role === "parent" ? "guardian_user_id" : "linked_user_id";
    const rows = await sql.query<Row>(
      `select id, name, class_label from learners where school_id = $1 and id = $2 and ${columnOk} = $3`,
      [schoolId, learnerId, userId],
    );
    const child = rows[0];
    if (!child) {
      base.child = null;
      return base;
    }
    const [present, marked, fees, homework, marks] = await Promise.all([
      sql<{ n: number }>`
        select count(*)::int as n from attendance_marks
        where school_id = ${schoolId} and learner_id = ${String(child.id)} and status = ${"present"}
          and day >= current_date - interval '7 days'
      `,
      sql<{ n: number }>`
        select count(*)::int as n from attendance_marks
        where school_id = ${schoolId} and learner_id = ${String(child.id)} and day >= current_date - interval '7 days'
      `,
      sql<{ n: number }>`
        select coalesce(sum(amount_paise), 0)::bigint as n from fee_invoices
        where school_id = ${schoolId} and learner_id = ${String(child.id)} and status <> ${"paid"}
      `,
      sql<Row>`
        select title, due_on from homework
        where school_id = ${schoolId} and class_label = ${String(child.class_label)}
        order by due_on desc limit 5
      `,
      sql<Row>`
        select a.title, a.max_marks, s.marks from assessment_scores s
        join assessments a on a.id = s.assessment_id
        where s.school_id = ${schoolId} and s.learner_id = ${String(child.id)}
        order by a.title limit 8
      `,
    ]);
    base.child = {
      name: String(child.name),
      classLabel: String(child.class_label),
      present: num(present[0]?.n),
      marked: num(marked[0]?.n),
      pendingPaise: num(fees[0]?.n),
      homework: homework.map((row) => `${String(row.title)} (${String(row.due_on).slice(0, 10)})`),
      marks: marks.map((row) => `${String(row.title)} ${num(row.marks)}/${num(row.max_marks)}`),
    };
    return base;
  }

  const [students, present, absent, fees, admissions, classes] = await Promise.all([
    sql<{ n: number }>`select count(*)::int as n from learners where school_id = ${schoolId}`,
    sql<{ n: number }>`
      select count(*)::int as n from attendance_marks where school_id = ${schoolId} and day = current_date and status = ${"present"}
    `,
    sql<{ n: number }>`
      select count(*)::int as n from attendance_marks where school_id = ${schoolId} and day = current_date and status = ${"absent"}
    `,
    sql<{ n: number }>`
      select coalesce(sum(amount_paise), 0)::bigint as n from fee_invoices where school_id = ${schoolId} and status <> ${"paid"}
    `,
    sql<Row>`
      select status, count(*)::int as n from admission_applications where school_id = ${schoolId} group by status
    `,
    sql<Row>`
      select class_label, count(*)::int as n from learners where school_id = ${schoolId} group by class_label order by class_label
    `,
  ]);
  const weak = role === "teacher" || role === "school" || role === "owner"
    ? await sql<Row>`
        select l.name, l.class_label, round(avg(s.marks * 100.0 / nullif(a.max_marks, 0)))::int as pct
        from assessment_scores s
        join assessments a on a.id = s.assessment_id
        join learners l on l.id = s.learner_id
        where s.school_id = ${schoolId}
        group by l.id, l.name, l.class_label
        having avg(s.marks * 100.0 / nullif(a.max_marks, 0)) < 40
        order by pct asc limit 8
      `
    : [];
  const dupes = await sql<{ n: number }>`
    select count(*)::int as n from (
      select lower(student_name), phone from admission_applications
      where school_id = ${schoolId} and created_at > now() - interval '30 days'
      group by lower(student_name), phone having count(*) > 1
    ) d
  `;
  base.students = num(students[0]?.n);
  base.presentToday = num(present[0]?.n);
  base.absentToday = num(absent[0]?.n);
  base.pendingPaise = role === "teacher" ? 0 : num(fees[0]?.n);
  base.newAdmissions = role === "teacher" ? 0 : num(admissions.find((row) => row.status === "new")?.n);
  base.waitingAdmissions = role === "teacher" ? 0 : num(admissions.find((row) => row.status === "waiting")?.n);
  base.duplicateApplications = role === "teacher" ? 0 : num(dupes[0]?.n);
  base.classes = classes.map((row) => ({ label: String(row.class_label), students: num(row.n), present: 0 }));
  base.weak = weak.map((row) => `${String(row.name)} (${String(row.class_label)}, ${num(row.pct)}%)`);
  return base;
}

function rupees(paise: number): string {
  return `₹${Math.round(paise / 100)}`;
}

function answerFromRecords(facts: Facts, question: string): string {
  const hi = facts.lang === "hi" || /[\u0900-\u097F]/.test(question);
  if (!facts.child && (facts.role === "parent" || facts.role === "student")) {
    return hi
      ? "इस लॉगिन से कोई बच्चा नहीं जुड़ा है। स्कूल से उस बच्चे का कोड लें।"
      : "No child is linked to this login. Ask the school for an invite that names that child.";
  }
  if (facts.child) {
    const child = facts.child;
    const lines = hi
      ? [
          `${child.name}, कक्षा ${child.classLabel}।`,
          `पिछले 7 दिन: ${child.marked} में से ${child.present} दिन उपस्थित।`,
          `बाक़ी फीस: ${rupees(child.pendingPaise)}।`,
          child.homework.length ? `गृहकार्य: ${child.homework.join("; ")}` : "अभी कोई गृहकार्य दर्ज नहीं है।",
          child.marks.length ? `अंक: ${child.marks.join("; ")}` : "अभी कोई अंक दर्ज नहीं हैं।",
          "यह सिर्फ़ इसी बच्चे का रिकॉर्ड है। शिक्षक की जाँच के बिना यह आख़िरी फ़ैसला नहीं है।",
        ]
      : [
          `${child.name}, class ${child.classLabel}.`,
          `Last 7 days: ${child.present} present out of ${child.marked} marked days.`,
          `Pending fee: ${rupees(child.pendingPaise)}.`,
          child.homework.length ? `Homework: ${child.homework.join("; ")}` : "No homework is on record.",
          child.marks.length ? `Marks: ${child.marks.join("; ")}` : "No marks are on record.",
          "This is only this child's record. It is not a final decision without the teacher.",
        ];
    return lines.join("\n");
  }
  const weak = facts.weak.length ? facts.weak.join(", ") : hi ? "40% से नीचे कोई नहीं" : "nobody is under 40% on saved marks";
  const lines = hi
    ? [
        `${facts.schoolName}: ${facts.students} विद्यार्थी।`,
        `आज: ${facts.presentToday} उपस्थित, ${facts.absentToday} अनुपस्थित।`,
        facts.role === "teacher" ? "फीस इस डेस्क पर नहीं दिखती।" : `बाक़ी फीस: ${rupees(facts.pendingPaise)}।`,
        facts.role === "teacher" ? "" : `नए प्रवेश: ${facts.newAdmissions}। प्रतीक्षा में: ${facts.waitingAdmissions}। दोहराए गए फ़ॉर्म: ${facts.duplicateApplications}।`,
        `40% से कम अंक: ${weak}।`,
        "यहाँ से न कोई प्रवेश रद्द हुआ, न किसी बच्चे पर कार्रवाई हुई। फ़ैसला शिक्षक या प्रधानाचार्य करते हैं।",
      ]
    : [
        `${facts.schoolName}: ${facts.students} students.`,
        `Today: ${facts.presentToday} present, ${facts.absentToday} absent.`,
        facts.role === "teacher" ? "Fees stay on the office desk." : `Pending fees: ${rupees(facts.pendingPaise)}.`,
        facts.role === "teacher" ? "" : `New admissions: ${facts.newAdmissions}. Waiting: ${facts.waitingAdmissions}. Possible duplicate forms: ${facts.duplicateApplications}.`,
        `Below 40% on saved marks: ${weak}.`,
        "This did not reject an admission or punish a student. A teacher or the principal decides.",
      ];
  return lines.filter(Boolean).join("\n");
}

async function draftWithModel(sql: Sql, userId: string, schoolId: string, question: string, lang: "hi" | "en", facts: Facts) {
  const result = await completeChat(sql, {
    userId,
    schoolId,
    alias: "smart_teacher",
    purpose: "lesson_draft",
    maxTokens: 700,
    system: `You draft school material for a teacher in ${lang === "hi" ? "Hindi" : "English"}. Use only this campus summary. Do not invent student names, fees, or government dates. End with: A teacher must check this before it is used. Campus: ${facts.schoolName}. Classes: ${facts.classes.map((row) => row.label).join(", ") || "not listed"}.`,
    messages: [{ role: "user", content: question }],
  });
  if (!result.ok) {
    const fallback = lang === "hi"
      ? `ड्राफ़्ट (एआई key नहीं है): ${question}\n1. विषय 10 मिनट में समझाएँ।\n2. 5 छोटे सवाल दें।\n3. एक गृहकार्य लिखें।\nकक्षा को देने से पहले शिक्षक इसे जाँचें।`
      : `Draft (no model key): ${question}\n1. Explain the topic in 10 minutes.\n2. Give 5 short questions.\n3. Set one homework.\nA teacher must check this before it is used.`;
    return { text: fallback, source: "draft" as const };
  }
  return { text: `${result.text}\n\n${lang === "hi" ? "इस्तेमाल से पहले शिक्षक इसे जाँचें।" : "A teacher must check this before it is used."}`, source: "draft" as const };
}

export async function governmentPack(userId: string, schoolId: string) {
  const sql = await getSql();
  await officeOnly(sql, userId, schoolId);
  const school = (await sql<Row>`
    select name, district, city, state_name, board_id, udise_code, academic_year from schools where id = ${schoolId}
  `)[0];
  const missingSchool = [
    school?.name ? "" : "School name",
    school?.district ? "" : "District",
    school?.udise_code ? "" : "UDISE code",
  ].filter(Boolean);
  const learners = await sql<Row>`
    select name, class_label, section, roll_no, guardian_name, guardian_phone
    from learners where school_id = ${schoolId} order by class_label, roll_no
  `;
  const missingPhone = learners.filter((row) => !String(row.guardian_phone || "").trim()).length;
  const byClass = new Map<string, number>();
  for (const row of learners) byClass.set(String(row.class_label), (byClass.get(String(row.class_label)) ?? 0) + 1);
  const [staff, history] = await Promise.all([
    sql<{ n: number }>`select count(*)::int as n from staff where school_id = ${schoolId}`,
    sql<Row>`
      select kind, status, row_count, created_at from government_exports
      where school_id = ${schoolId} order by created_at desc limit 8
    `,
  ]);
  const header = "name,class,section,roll,guardian,phone";
  const lines = learners.map((row) => [row.name, row.class_label, row.section, row.roll_no, row.guardian_name, row.guardian_phone]
    .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(","));
  return {
    schoolName: String(school?.name ?? ""),
    udiseCode: String(school?.udise_code ?? ""),
    district: String(school?.district || school?.city || ""),
    year: String(school?.academic_year ?? ""),
    board: String(school?.board_id ?? ""),
    students: learners.length,
    staff: num(staff[0]?.n),
    missingPhone,
    missingSchool,
    classes: [...byClass.entries()].map(([label, count]) => ({ label, count })),
    csv: [header, ...lines].join("\n"),
    history: history.map((row) => ({
      kind: String(row.kind),
      status: String(row.status),
      rows: num(row.row_count),
      at: String(row.created_at),
    })),
    note: "This file is for the principal to check and then enter on the official UDISE+ or Shala Darpan site. Edu Bharat does not log in to those portals.",
  };
}

async function officeOnly(sql: Sql, userId: string, schoolId: string) {
  const owned = await sql`select id from schools where id = ${schoolId} and owner_user_id = ${userId}`;
  if (owned[0]) return;
  const member = await sql`select role from memberships where user_id = ${userId} and school_id = ${schoolId} and role = ${"school"}`;
  if (!member[0]) throw new Error("Only this school's office can prepare a government file.");
}

export async function saveUdiseCode(userId: string, schoolId: string, udiseCode: string) {
  const code = udiseCode.replace(/\D/g, "").slice(0, 11);
  if (code && code.length < 11) throw new Error("A UDISE code is 11 digits. Leave it blank if the school does not have one yet.");
  const sql = await getSql();
  await officeOnly(sql, userId, schoolId);
  await sql`update schools set udise_code = ${code} where id = ${schoolId}`;
  return { ok: true as const };
}

export async function recordGovernmentExport(userId: string, schoolId: string) {
  const sql = await getSql();
  await officeOnly(sql, userId, schoolId);
  const count = await sql<{ n: number }>`select count(*)::int as n from learners where school_id = ${schoolId}`;
  await sql`
    insert into government_exports (id, school_id, kind, prepared_by, status, row_count)
    values (${crypto.randomUUID()}, ${schoolId}, ${"udise-enrolment"}, ${userId}, ${"prepared"}, ${num(count[0]?.n)})
  `;
  await sql`
    insert into audit_logs (id, user_id, school_id, action, detail)
    values (${crypto.randomUUID()}, ${userId}, ${schoolId}, ${"government.prepare"}, ${"UDISE enrolment file prepared"})
  `;
  return { ok: true as const };
}

export async function districtPulse(userId: string) {
  const sql = await getSql();
  const admin = await sql`select user_id from profiles where user_id = ${userId} and is_platform_admin = true`;
  if (!admin[0]) throw new Error("District numbers are only for the platform owner.");
  const rows = await sql<Row>`
    select s.district, count(distinct s.id)::int as schools, count(l.id)::int as students
    from schools s
    left join learners l on l.school_id = s.id
    group by s.district
    order by schools desc, s.district
  `;
  return rows.map((row) => ({
    district: String(row.district || "Unknown"),
    schools: num(row.schools),
    students: num(row.students),
  }));
}
