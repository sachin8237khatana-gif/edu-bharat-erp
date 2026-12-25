import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";
import { serviceKeys } from "./secrets.server";

type Row = Record<string, unknown>;

async function memberRole(userId: string, schoolId: string) {
  const sql = await getSql();
  const owner = await sql<{ id: string }>`select id from schools where id = ${schoolId} and owner_user_id = ${userId}`;
  if (owner[0]) return "school";
  const role = await sql<{ role: string }>`select role from memberships where user_id = ${userId} and school_id = ${schoolId}`;
  return role[0]?.role ?? "";
}

async function office(userId: string, schoolId: string) {
  const role = await memberRole(userId, schoolId);
  if (role !== "school" && role !== "teacher") throw new Error("Open the school desk.");
  return role;
}

export async function classReport(userId: string, schoolId: string, classLabel: string) {
  await office(userId, schoolId);
  const label = classLabel.trim().slice(0, 8);
  const sql = await getSql();
  const rows = await sql<Row>`
    select l.id, l.name, l.roll_no, l.section,
      coalesce((
        select sum(s.marks)::int from assessment_scores s
        join assessments a on a.id = s.assessment_id
        where s.learner_id = l.id and a.school_id = l.school_id and a.class_label = l.class_label
      ), 0) as got,
      coalesce((
        select sum(a.max_marks)::int from assessment_scores s
        join assessments a on a.id = s.assessment_id
        where s.learner_id = l.id and a.school_id = l.school_id and a.class_label = l.class_label
      ), 0) as max_marks
    from learners l
    where l.school_id = ${schoolId} and l.class_label = ${label}
    order by got desc, l.roll_no
  `;
  return rows.map((row, index) => ({
    id: String(row.id),
    name: String(row.name),
    rollNo: String(row.roll_no ?? ""),
    section: String(row.section ?? ""),
    got: Number(row.got ?? 0),
    max: Number(row.max_marks ?? 0),
    rank: index + 1,
  }));
}

export async function hallTicket(userId: string, schoolId: string, learnerId: string) {
  const role = await memberRole(userId, schoolId);
  const sql = await getSql();
  const learner = (await sql<Row>`
    select id, name, class_label, section, roll_no, guardian_user_id, linked_user_id
    from learners where id = ${learnerId} and school_id = ${schoolId}
  `)[0];
  if (!learner) throw new Error("Student not found.");
  const family = String(learner.guardian_user_id) === userId || String(learner.linked_user_id) === userId;
  if (role !== "school" && role !== "teacher" && !family) throw new Error("This hall ticket is not yours.");
  const school = (await sql<Row>`select name from schools where id = ${schoolId}`)[0];
  const exams = await sql<Row>`
    select title, subject, max_marks from assessments
    where school_id = ${schoolId} and class_label = ${String(learner.class_label)}
    order by subject, title
  `;
  return {
    school: String(school?.name ?? ""),
    name: String(learner.name),
    classLabel: String(learner.class_label),
    section: String(learner.section ?? ""),
    rollNo: String(learner.roll_no ?? ""),
    exams: exams.map((row) => ({ title: String(row.title), subject: String(row.subject), max: Number(row.max_marks) })),
  };
}

export async function cashBook(userId: string, schoolId: string) {
  if (await memberRole(userId, schoolId) !== "school") throw new Error("Only the school office can see the cash book.");
  const sql = await getSql();
  const fees = await sql<{ n: number }>`
    select coalesce(sum(amount_paise), 0)::int as n from fee_invoices
    where school_id = ${schoolId} and status = ${"paid"} and paid_on >= date_trunc('month', current_date)::date
  `;
  const spent = await sql<{ n: number }>`
    select coalesce(sum(amount_paise), 0)::int as n from expenses
    where school_id = ${schoolId} and spent_on >= date_trunc('month', current_date)::date
  `;
  const receipts = await sql<Row>`
    select l.name, f.title, f.amount_paise, f.receipt_no, f.paid_on::text as paid_on
    from fee_invoices f join learners l on l.id = f.learner_id
    where f.school_id = ${schoolId} and f.status = ${"paid"}
    order by f.paid_on desc nulls last
    limit 30
  `;
  return {
    feePaise: Number(fees[0]?.n ?? 0),
    expensePaise: Number(spent[0]?.n ?? 0),
    receipts: receipts.map((row) => ({
      name: String(row.name),
      title: String(row.title),
      amountPaise: Number(row.amount_paise),
      receiptNo: String(row.receipt_no ?? ""),
      paidOn: String(row.paid_on ?? "").slice(0, 10),
    })),
  };
}

export async function salaryFile(userId: string, schoolId: string) {
  if (await memberRole(userId, schoolId) !== "school") throw new Error("Only the school office can export salary.");
  const sql = await getSql();
  const rows = await sql<Row>`
    select st.name, sl.month_label, sl.amount_paise, sl.status,
      (select count(*)::int from leave_requests lr
        where lr.staff_id = st.id and lr.school_id = sl.school_id and lr.status = ${"approved"}
          and lr.from_day >= date_trunc('month', current_date)::date) as leave_days
    from salary_slips sl
    join staff st on st.id = sl.staff_id
    where sl.school_id = ${schoolId}
    order by sl.month_label desc, st.name
    limit 80
  `;
  const lines = ["name,month,gross_rupees,leave_days,suggested_rupees,status"];
  const slips = rows.map((row) => {
    const gross = Number(row.amount_paise ?? 0);
    const leave = Number(row.leave_days ?? 0);
    const suggested = Math.max(0, gross - Math.round((gross / 26) * leave));
    lines.push([String(row.name), String(row.month_label), (gross / 100).toFixed(2), String(leave), (suggested / 100).toFixed(2), String(row.status)].join(","));
    return { name: String(row.name), month: String(row.month_label), gross, leave, suggested, status: String(row.status) };
  });
  return { slips, csv: lines.join("\n") };
}

export async function saveSubstitution(userId: string, input: { schoolId: string; classLabel: string; periodNo: number; absentName: string; substituteName: string; subject: string }) {
  await office(userId, input.schoolId);
  const period = Math.max(1, Math.min(8, Math.round(input.periodNo) || 1));
  const absent = input.absentName.trim().slice(0, 80);
  const substitute = input.substituteName.trim().slice(0, 80);
  if (absent.length < 2 || substitute.length < 2) throw new Error("Write both teacher names.");
  const sql = await getSql();
  await sql`
    insert into substitutions (id, school_id, day, class_label, period_no, absent_name, substitute_name, subject)
    values (${crypto.randomUUID()}, ${input.schoolId}, current_date, ${input.classLabel.trim().slice(0, 8)}, ${period}, ${absent}, ${substitute}, ${input.subject.trim().slice(0, 40)})
    on conflict (school_id, day, class_label, period_no) do update
      set absent_name = ${absent}, substitute_name = ${substitute}, subject = ${input.subject.trim().slice(0, 40)}
  `;
  return { ok: true as const };
}

export async function dutyBoard(userId: string, schoolId: string, classLabel: string) {
  await office(userId, schoolId);
  const label = classLabel.trim().slice(0, 8);
  const sql = await getSql();
  const slots = await sql<Row>`
    select period_no, subject, teacher_name from timetable_slots
    where school_id = ${schoolId} and class_label = ${label} and (weekday is null or weekday = extract(isodow from current_date)::int)
    order by period_no
  `;
  const swaps = await sql<Row>`
    select period_no, absent_name, substitute_name, subject from substitutions
    where school_id = ${schoolId} and class_label = ${label} and day = current_date
  `;
  const taken = new Set(slots.map((row) => Number(row.period_no)));
  return {
    slots: slots.map((row) => ({ period: Number(row.period_no), subject: String(row.subject), teacher: String(row.teacher_name) })),
    swaps: swaps.map((row) => ({ period: Number(row.period_no), absent: String(row.absent_name), substitute: String(row.substitute_name), subject: String(row.subject) })),
    free: [1, 2, 3, 4, 5, 6, 7, 8].filter((period) => !taken.has(period)),
  };
}

export async function liveRoom(userId: string, schoolId: string, classLabel: string) {
  const role = await memberRole(userId, schoolId);
  const sql = await getSql();
  const profile = (await sql<{ active_role: string; active_learner_id: string }>`select active_role, active_learner_id from profiles where user_id = ${userId}`)[0];
  let allowed = role === "school" || role === "teacher";
  if (!allowed && (profile?.active_role === "parent" || profile?.active_role === "student")) {
    const column = profile.active_role === "parent" ? "guardian_user_id" : "linked_user_id";
    const child = await sql.query<Row>(
      `select class_label from learners where id = $1 and school_id = $2 and ${column} = $3`,
      [profile.active_learner_id, schoolId, userId],
    );
    allowed = String(child[0]?.class_label ?? "") === classLabel.trim();
  }
  if (!allowed) throw new Error("This class room is not open for this login.");
  const label = classLabel.trim().slice(0, 8);
  const code = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  await sql`
    insert into class_rooms (school_id, class_label, room_code)
    values (${schoolId}, ${label}, ${code})
    on conflict (school_id, class_label) do nothing
  `;
  const row = (await sql<{ room_code: string }>`select room_code from class_rooms where school_id = ${schoolId} and class_label = ${label}`)[0];
  return { url: `https://meet.jit.si/EduBharat-${row?.room_code ?? code}`, publicRoom: true as const };
}

export async function postBillNotice(userId: string, schoolId: string) {
  if (await memberRole(userId, schoolId) !== "school") throw new Error("Only the school office can post the bill.");
  const sql = await getSql();
  const bill = (await sql<Row>`
    select calls, messages, amount_paise from school_usage_bills where school_id = ${schoolId} and day = current_date
  `)[0];
  const body = bill
    ? `Today: ${Number(bill.calls)} calls, ${Number(bill.messages)} SMS, ₹${(Number(bill.amount_paise) / 100).toFixed(2)}. This is a usage note. It does not collect money.`
    : "No accepted call or SMS today. ₹0.";
  const existing = await sql<{ id: string }>`
    select id from notices where school_id = ${schoolId} and title = ${"Today call and SMS bill"} and created_at::date = current_date limit 1
  `;
  if (!existing[0]) {
    const owner = (await sql<{ owner_user_id: string }>`select owner_user_id from schools where id = ${schoolId}`)[0];
    await sql`
      insert into notices (id, school_id, owner_user_id, title, body, audience, urgent)
      values (${crypto.randomUUID()}, ${schoolId}, ${owner?.owner_user_id ?? userId}, ${"Today call and SMS bill"}, ${body}, ${"office"}, ${false})
    `;
  }
  return { ok: true as const, body };
}

export async function sendWhatsApp(userId: string, schoolId: string, phone: string, text: string) {
  if (await memberRole(userId, schoolId) !== "school") throw new Error("Only the school office can send WhatsApp.");
  const keys = await serviceKeys(await getSql());
  const token = keys.WHATSAPP_TOKEN;
  const phoneId = keys.WHATSAPP_PHONE_ID;
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (!token || !phoneId) return { status: "not_configured" as const };
  if (digits.length !== 10) return { status: "no_phone" as const };
  const response = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: `91${digits}`, type: "text", text: { body: text.slice(0, 400) } }),
  });
  if (!response.ok) return { status: "failed" as const };
  return { status: "sent" as const };
}
