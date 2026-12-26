import "@tanstack/react-start/server-only";
import { count, day, log, officeOf, childOf, staffOf, tellFamilies, text, type Row } from "./access.server";
import { completeChat } from "./gateway";
import { attendanceCode } from "./qr";
import { absenceText, classSort, CLASS_ORDER, csvCell, govMissing, nextClass, nextYear, receiptText, MINORITY, SOCIAL, type AbsenceReport, type GovRow } from "./power";
import { offFeatures, serviceKeys } from "./secrets.server";

/** The same day the attendance register writes, so the office and the teacher never disagree about today. */
const TODAY = "current_date";
const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

export async function absenceReport(userId: string, input: { schoolId: string; days: number; classLabel: string }): Promise<AbsenceReport> {
  const { sql, sees } = await staffOf(userId, input.schoolId);
  const days = [7, 30, 90, 365].includes(input.days) ? input.days : 30;
  const kids = new Map((await sql<Row>`select id, name, class_label, section from learners where school_id = ${input.schoolId}`)
    .filter((row) => sees(String(row.class_label)) && (!input.classLabel || row.class_label === input.classLabel)).map((row) => [String(row.id), row]));
  // The database only adds up marks, one row per child and weekday. Names join here, so a big school does not depend on the query plan.
  const sums = (await sql.query<Row>(
    `select learner_id, extract(dow from day)::int as dow, count(*)::int as marked, count(*) filter (where status = 'absent')::int as absent, count(*) filter (where status = 'late')::int as late,
       (max(day) filter (where status = 'absent'))::text as last_absent, (max(day) filter (where status <> 'absent'))::text as last_came
     from attendance_marks where school_id = $1 and day > ${TODAY} - $2::int and day <= ${TODAY} group by learner_id, extract(dow from day)`,
    [input.schoolId, days],
  )).filter((row) => kids.has(String(row.learner_id)));
  type Sum = { marked: number; absent: number };
  const add = <K>(map: Map<K, Sum>, key: K, row: Row) => { const old = map.get(key) ?? { marked: 0, absent: 0 }; map.set(key, { marked: old.marked + count(row.marked), absent: old.absent + count(row.absent) }); };
  const classes = new Map<string, Sum>();
  const weekdays = new Map<number, Sum>();
  const each = new Map<string, Sum & { late: number; lastDay: string; came: string }>();
  for (const row of sums) {
    const id = String(row.learner_id);
    add(classes, String(kids.get(id)!.class_label), row);
    add(weekdays, count(row.dow), row);
    const old = each.get(id) ?? { marked: 0, absent: 0, late: 0, lastDay: "", came: "" };
    each.set(id, {
      marked: old.marked + count(row.marked), absent: old.absent + count(row.absent), late: old.late + count(row.late),
      lastDay: [old.lastDay, day(row.last_absent)].sort()[1]!, came: [old.came, day(row.last_came)].sort()[1]!,
    });
  }
  const nameOf = (id: string) => String(kids.get(id)!.name);
  const top = [...each].sort(([idA, a], [idB, b]) => b.absent - a.absent || b.absent / b.marked - a.absent / a.marked || b.late - a.late || nameOf(idA).localeCompare(nameOf(idB))).slice(0, 60);
  // Days in a row: absent marks after the last day the child came.
  const away = top.filter(([, row]) => row.lastDay > row.came).map(([id]) => id);
  const recent = away.length ? await sql.query<Row>(`select learner_id, day::text as day from attendance_marks where school_id = $1 and learner_id = any($2::text[]) and status = 'absent' and day > ${TODAY} - $3::int and day <= ${TODAY}`, [input.schoolId, away, days]) : [];
  const streak = (id: string, came: string) => recent.filter((row) => row.learner_id === id && day(row.day) > came).length;
  return {
    days,
    marked: [...classes.values()].reduce((sum, row) => sum + row.marked, 0),
    absent: [...classes.values()].reduce((sum, row) => sum + row.absent, 0),
    students: top.map(([id, row]) => ({
      id, name: nameOf(id), classLabel: String(kids.get(id)!.class_label), section: String(kids.get(id)!.section ?? ""), marked: row.marked, absent: row.absent, late: row.late, lastDay: row.lastDay, streak: streak(id, row.came),
    })),
    classes: [...classes].map(([label, row]) => ({ label, ...row })).sort((a, b) => classSort(a.label, b.label)),
    weekdays: [...weekdays].map(([dow, row]) => ({ day: dow, ...row })).sort((a, b) => a.day - b.day),
  };
}

/** The ranking comes from the register. AI only writes the advice, and it never receives a child's name. */
export async function absenceNote(userId: string, input: { schoolId: string; days: number; classLabel: string; lang: "en" | "hi" }) {
  const { sql } = await staffOf(userId, input.schoolId);
  const report = await absenceReport(userId, input);
  const facts = absenceText(report, input.lang === "hi");
  const top = report.students.filter((row) => row.absent > 0).slice(0, 8);
  if (!top.length) return { facts, advice: "", ai: false };
  const coded = [
    `Period: last ${report.days} days. Marks: ${report.marked}. Absent marks: ${report.absent}.`,
    `Students: ${top.map((row, index) => `S${index + 1} class ${row.classLabel}, absent ${row.absent} of ${row.marked}, in a row ${row.streak}, late ${row.late}`).join("; ")}.`,
    `Classes: ${report.classes.map((row) => `${row.label}: ${row.absent}/${row.marked}`).join("; ")}.`,
    `Weekdays (0 is Sunday): ${report.weekdays.map((row) => `${row.day}: ${row.absent}/${row.marked}`).join("; ")}.`,
  ].join("\n");
  const result = await completeChat(sql, {
    userId, schoolId: input.schoolId, alias: "smart_teacher", purpose: "absence_note", maxTokens: 600, timeoutMs: 25000,
    system: `You advise the principal of a school in India about attendance. Write in ${input.lang === "hi" ? "simple Hindi" : "simple English"}. Use only the numbers given. Do not guess why a child is absent, and do not suggest punishment. Give at most 4 short numbered steps the school can take this week, naming students by their code such as S1. No headings, no markdown.`,
    messages: [{ role: "user", content: coded }],
  });
  if (!result.ok) return { facts, advice: "", ai: false, why: result.error };
  const advice = result.text.replace(/\bS(\d)\b/g, (code, digit: string) => top[Number(digit) - 1]?.name ?? code);
  return { facts, advice, ai: true };
}

export async function principalHome(userId: string, schoolId: string) {
  const { sql, school } = await officeOf(userId, schoolId);
  const one = async (query: string) => (await sql.query<Row>(query, [schoolId]))[0] ?? {};
  const [now, today, fees, waiting, trend, classes, birthdays, live, topRows] = await Promise.all([
    one(`select ${TODAY}::text as d, extract(hour from now() at time zone 'Asia/Kolkata')::int as h, $1::text as s`),
    one(`select (select count(*)::int from learners where school_id = $1) as students, count(*)::int as marked, count(*) filter (where status = 'present')::int as present,
      count(*) filter (where status = 'absent')::int as absent, count(*) filter (where status = 'late')::int as late from attendance_marks where school_id = $1 and day = ${TODAY}`),
    one(`select coalesce(sum(amount_paise) filter (where status = 'paid' and paid_on >= date_trunc('month', ${TODAY})), 0)::bigint as month, coalesce(sum(amount_paise) filter (where status = 'paid' and paid_on = ${TODAY}), 0)::bigint as today,
      coalesce(sum(amount_paise) filter (where status <> 'paid'), 0)::bigint as due, count(distinct learner_id) filter (where status <> 'paid' and due_on < ${TODAY})::int as late from fee_invoices where school_id = $1`),
    one(`select (select count(*)::int from payment_claims where school_id = $1 and status = 'pending') as claims, (select count(*)::int from leave_notes where school_id = $1 and status = 'pending') as leaves,
      (select count(*)::int from admission_applications where school_id = $1 and status = 'new') as admissions, (select count(*)::int from leave_requests where school_id = $1 and status = 'pending') as staff_leave`),
    sql.query<Row>(`select day::text as day, count(*)::int as marked, count(*) filter (where status <> 'absent')::int as here from attendance_marks where school_id = $1 and day > ${TODAY} - 30 and day <= ${TODAY} group by day order by day desc limit 12`, [schoolId]),
    sql.query<Row>(`select l.class_label as label, count(*)::int as total, count(m.id)::int as marked, count(m.id) filter (where m.status = 'present')::int as present, count(m.id) filter (where m.status = 'late')::int as late, count(m.id) filter (where m.status = 'absent')::int as absent
      from learners l left join attendance_marks m on m.learner_id = l.id and m.day = ${TODAY} where l.school_id = $1 group by l.class_label`, [schoolId]),
    sql.query<Row>(`select name, class_label from learners where school_id = $1 and dob ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and right(dob, 5) = to_char(${TODAY}, 'MM-DD') order by name limit 12`, [schoolId]),
    sql.query<Row>(`select count(*)::int as n from live_classes where school_id = $1 and status <> 'ended' and (starts_at at time zone 'Asia/Kolkata')::date = ${TODAY}`, [schoolId]),
    sql.query<Row>(`select l.id, l.name, l.class_label, l.section, count(m.id)::int as marked, count(m.id) filter (where m.status = 'absent')::int as absent
      from learners l join attendance_marks m on m.learner_id = l.id and m.school_id = l.school_id and m.day > ${TODAY} - 30 and m.day <= ${TODAY}
      where l.school_id = $1 group by l.id, l.name, l.class_label, l.section
      having count(m.id) filter (where m.status = 'absent') > 0 order by absent desc, marked desc, l.name limit 3`, [schoolId]),
  ]);
  return {
    day: day(now.d), hour: count(now.h), name: String(school.app_display_name || school.name),
    students: count(today.students), marked: count(today.marked), present: count(today.present), absent: count(today.absent), late: count(today.late),
    feeMonth: count(fees.month), feeToday: count(fees.today), feeDue: count(fees.due), feeLate: count(fees.late),
    claims: count(waiting.claims), leaves: count(waiting.leaves), admissions: count(waiting.admissions), staffLeave: count(waiting.staff_leave),
    trend: trend.map((row) => ({ day: day(row.day), percent: Math.round((count(row.here) / Math.max(1, count(row.marked))) * 100) })).reverse(),
    classes: classes.map((row) => ({ label: String(row.label), total: count(row.total), marked: count(row.marked), present: count(row.present), late: count(row.late), absent: count(row.absent) })).sort((a, b) => classSort(a.label, b.label)),
    birthdays: birthdays.map((row) => ({ name: String(row.name), classLabel: String(row.class_label) })),
    live: count(live[0]?.n),
    top: topRows.map((row) => ({ id: String(row.id), name: String(row.name), classLabel: String(row.class_label), section: String(row.section ?? ""), marked: count(row.marked), absent: count(row.absent) })),
  };
}

/* Fees */

export async function bulkFee(userId: string, input: { schoolId: string; classLabel: string; batchId: string; title: string; rupees: number; dueOn: string; parts: number }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const title = text(input.title, 80);
  const paise = Math.round(input.rupees * 100);
  if (title.length < 3) throw new Error("Write what the fee is for, such as January fee.");
  if (!Number.isFinite(paise) || paise < 100 || paise > 50_000_000) throw new Error("Write the fee in rupees.");
  if (!isDay(input.dueOn)) throw new Error("Pick the last date.");
  if (!input.classLabel && !input.batchId) throw new Error("Choose a class or a batch.");
  const parts = Math.round(input.parts);
  if (!(parts >= 1 && parts <= 12) || paise < parts * 100) throw new Error("A fee can be paid in 1 to 12 parts.");
  // Each part is a fee of its own with its own last date, one month after the part before it.
  const plan = Array.from({ length: parts }, (_, at) => ({ title: parts === 1 ? title : `${title} (${at + 1}/${parts})`, paise: at + 1 < parts ? Math.floor(paise / parts / 100) * 100 : paise - Math.floor(paise / parts / 100) * 100 * (parts - 1), at }));
  const rows = await sql.query<{ learner_id: string }>(
    `insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status, due_on)
     select gen_random_uuid()::text, $1, $2, l.id, x.title, x.paise, 'pending', ($5::date + make_interval(months => x.at))::date from learners l, jsonb_to_recordset($3::jsonb) as x(title text, paise int, at int)
     where l.school_id = $1 and ($4 = '' or l.class_label = $4)
       and ($6 = '' or exists (select 1 from batch_members b join batches t on t.id = b.batch_id where b.learner_id = l.id and b.batch_id = $6 and t.school_id = $1))
       and not exists (select 1 from fee_invoices f where f.learner_id = l.id and f.school_id = $1 and lower(f.title) = lower(x.title))
     returning learner_id`,
    [input.schoolId, String(school.owner_user_id), JSON.stringify(plan), input.classLabel, input.dueOn, input.batchId],
  );
  const children = [...new Set(rows.map((row) => row.learner_id))];
  await log(sql, userId, input.schoolId, "fee.bulk", `${title}: ${children.length} students${parts > 1 ? `, ${parts} parts` : ""}`);
  if (rows.length && input.classLabel) await tellFamilies(sql, input.schoolId, { classLabel: input.classLabel }, "Fee", parts > 1 ? `${title}: Rs ${paise / 100} in ${parts} parts, first last date ${input.dueOn}` : `${title}: Rs ${paise / 100}, last date ${input.dueOn}`);
  if (rows.length) await (await import("./whatsapp.server")).waNewFees(input.schoolId, plan[0]!.title, children);
  return { ok: true as const, made: children.length };
}

async function receiptOf(sql: Awaited<ReturnType<typeof officeOf>>["sql"], schoolId: string, invoiceId: string) {
  const row = (await sql<Row>`
    select f.id, f.title, f.amount_paise, f.receipt_no, f.paid_on::text as paid_on, f.method, l.name, l.class_label, l.guardian_phone, coalesce(nullif(s.app_display_name, ''), s.name) as school
    from fee_invoices f join learners l on l.id = f.learner_id join schools s on s.id = f.school_id
    where f.id = ${invoiceId} and f.school_id = ${schoolId} and f.status = ${"paid"}
  `)[0];
  if (!row) throw new Error("This fee is not marked paid yet.");
  const token = (crypto.randomUUID() + crypto.randomUUID()).replaceAll("-", "").slice(0, 40);
  await sql`insert into receipt_links (token, school_id, invoice_id) values (${token}, ${schoolId}, ${invoiceId}) on conflict (invoice_id) do nothing`;
  const saved = (await sql<{ token: string }>`select token from receipt_links where invoice_id = ${invoiceId}`)[0]!;
  return { row, path: `/receipt/${saved.token}` };
}

export async function receiptShare(userId: string, input: { schoolId: string; invoiceId: string; origin: string }) {
  const { sql } = await officeOf(userId, input.schoolId);
  const { row, path } = await receiptOf(sql, input.schoolId, input.invoiceId);
  const digits = String(row.guardian_phone ?? "").replace(/\D/g, "").slice(-10);
  const body = receiptText({
    school: String(row.school), child: String(row.name), classLabel: String(row.class_label), title: String(row.title), amountPaise: count(row.amount_paise),
    receiptNo: String(row.receipt_no ?? ""), paidOn: day(row.paid_on), link: `${input.origin}${path}`,
  });
  const keys = await serviceKeys(sql);
  const off = await offFeatures(sql, input.schoolId);
  const [lineFound, wentFound] = await Promise.all([
    sql`select 1 as ok from wa_templates t join wa_schools w on w.school_id = ${input.schoolId} and w.enabled = true where t.kind = ${"receipt"} and t.status = ${"APPROVED"} and not (${"receipt"} = any(string_to_array(w.off_kinds, ','))) limit 1`,
    sql<{ status: string }>`select status from wa_messages where school_id = ${input.schoolId} and dedupe = ${`receipt:${input.invoiceId}`}`,
  ]);
  const line = lineFound.length > 0;
  const went = String(wentFound[0]?.status ?? "");
  return {
    path, text: body, phoneTail: digits.slice(-4), went: (went === "queued" || went === "sending" ? "waiting" : went && went !== "failed" ? "sent" : "") as "waiting" | "sent" | "",
    whatsapp: digits.length === 10 ? `https://wa.me/91${digits}?text=${encodeURIComponent(body)}` : "",
    direct: Boolean(keys.WHATSAPP_TOKEN && keys.WHATSAPP_PHONE_ID && (keys.WHATSAPP_RECEIPT_TEMPLATE || line)) && !off.includes("whatsapp") && digits.length === 10,
  };
}

/** Sends the approved WhatsApp template. WhatsApp allows a school to write first only with a template Meta has approved. */
export async function sendReceipt(userId: string, input: { schoolId: string; invoiceId: string; origin: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { feature: "whatsapp" });
  const queued = await (await import("./whatsapp.server")).waReceiptNow(sql, input.schoolId, input.invoiceId);
  if (queued) return { ok: true as const, waiting: queued === "waiting" };
  const { row, path } = await receiptOf(sql, input.schoolId, input.invoiceId);
  const keys = await serviceKeys(sql);
  if (!keys.WHATSAPP_TOKEN || !keys.WHATSAPP_PHONE_ID || !keys.WHATSAPP_RECEIPT_TEMPLATE) throw new Error("Edu Bharat has not connected WhatsApp yet. Use Share on WhatsApp.");
  const digits = String(row.guardian_phone ?? "").replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) throw new Error("This child has no 10-digit parent mobile.");
  const values = [String(row.school), String(row.name), String(row.title), `Rs ${(count(row.amount_paise) / 100).toLocaleString("en-IN")}`, String(row.receipt_no ?? ""), `${input.origin}${path}`];
  const reply = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(keys.WHATSAPP_PHONE_ID)}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${keys.WHATSAPP_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to: `91${digits}`, type: "template",
      template: { name: keys.WHATSAPP_RECEIPT_TEMPLATE, language: { code: keys.WHATSAPP_TEMPLATE_LANG || "en" }, components: [{ type: "body", parameters: values.map((value) => ({ type: "text", text: value })) }] },
    }),
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  const body = (await reply?.json().catch(() => null)) as { messages?: { id?: string }[]; error?: { message?: string } } | null;
  if (!reply?.ok || !body?.messages?.[0]?.id) throw new Error(`WhatsApp did not accept it. ${text(body?.error?.message, 120)}`.trim());
  await log(sql, userId, input.schoolId, "receipt.whatsapp", String(row.receipt_no ?? ""));
  return { ok: true as const, waiting: false };
}

/** The page behind a receipt link. The 40-character token is the only way in, and no phone number is shown. */
export async function openReceipt(token: string) {
  if (!/^[0-9a-f]{40}$/.test(token)) return null;
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const row = (await sql<Row>`
    select f.title, f.amount_paise, f.receipt_no, f.paid_on::text as paid_on, f.method, f.reference_no, l.name, l.class_label, l.section, l.roll_no,
      coalesce(nullif(s.app_display_name, ''), s.name) as school, s.district, s.academic_year
    from receipt_links r join fee_invoices f on f.id = r.invoice_id join learners l on l.id = f.learner_id join schools s on s.id = r.school_id
    where r.token = ${token} and f.status = ${"paid"}
  `)[0];
  if (!row) return null;
  return {
    school: String(row.school), district: String(row.district ?? ""), year: String(row.academic_year), child: String(row.name), classLabel: `${row.class_label} ${row.section ?? ""}`.trim(), rollNo: String(row.roll_no ?? ""),
    title: String(row.title), amountPaise: count(row.amount_paise), receiptNo: String(row.receipt_no ?? ""), paidOn: day(row.paid_on), method: String(row.method ?? ""), reference: String(row.reference_no ?? "").slice(-6),
  };
}

export async function myReceipt(userId: string, invoiceId: string) {
  const child = await childOf(userId);
  const mine = await child.sql`select id from fee_invoices where id = ${invoiceId} and learner_id = ${child.learnerId} and school_id = ${child.schoolId}`;
  if (!mine[0]) throw new Error("This receipt is not for your child.");
  return { path: (await receiptOf(child.sql, child.schoolId, invoiceId)).path };
}

export async function claimPayment(userId: string, input: { invoiceId: string; reference: string }) {
  const child = await childOf(userId, { write: true });
  if (child.role !== "parent") throw new Error("Only the parent login can send a payment reference.");
  const reference = text(input.reference, 40);
  if (!/^[A-Za-z0-9/-]{6,40}$/.test(reference)) throw new Error("Write the UPI or bank reference number, at least 6 letters or digits.");
  const invoice = (await child.sql<Row>`select id, status from fee_invoices where id = ${input.invoiceId} and learner_id = ${child.learnerId} and school_id = ${child.schoolId}`)[0];
  if (!invoice) throw new Error("This fee is not for your child.");
  if (invoice.status === "paid") throw new Error("This fee already has a receipt.");
  const saved = await child.sql`
    insert into payment_claims (id, school_id, invoice_id, learner_id, reference_no, created_by)
    values (${crypto.randomUUID()}, ${child.schoolId}, ${input.invoiceId}, ${child.learnerId}, ${reference}, ${userId})
    on conflict (invoice_id) where status = 'pending' do nothing returning id
  `;
  if (!saved[0]) throw new Error("You already sent a reference. The office is checking it.");
  return { ok: true as const };
}

export async function myClaims(userId: string) {
  const child = await childOf(userId);
  const rows = await child.sql<Row>`select invoice_id, reference_no, status from payment_claims where learner_id = ${child.learnerId} and school_id = ${child.schoolId} order by created_at`;
  return rows.map((row) => ({ invoiceId: String(row.invoice_id), reference: String(row.reference_no), status: String(row.status) }));
}

export async function feeDesk(userId: string, schoolId: string) {
  const { sql } = await officeOf(userId, schoolId);
  const [claims, dues, paid] = await Promise.all([
    sql<Row>`
      select c.id, c.invoice_id, c.reference_no, f.title, f.amount_paise, l.name, l.class_label from payment_claims c
      join fee_invoices f on f.id = c.invoice_id join learners l on l.id = c.learner_id
      where c.school_id = ${schoolId} and c.status = ${"pending"} order by c.created_at limit 60
    `,
    sql<Row>`
      select l.id, l.name, l.class_label, l.section, l.guardian_phone, count(*)::int as n, sum(f.amount_paise)::bigint as total, min(f.due_on)::text as due
      from fee_invoices f join learners l on l.id = f.learner_id
      where f.school_id = ${schoolId} and f.status <> ${"paid"} group by l.id, l.name, l.class_label, l.section, l.guardian_phone order by min(f.due_on) nulls last, total desc limit 200
    `,
    sql<Row>`
      select f.id, f.title, f.amount_paise, f.receipt_no, f.paid_on::text as paid_on, l.name, l.class_label from fee_invoices f join learners l on l.id = f.learner_id
      where f.school_id = ${schoolId} and f.status = ${"paid"} order by f.paid_on desc nulls last, f.receipt_no limit 40
    `,
  ]);
  return {
    claims: claims.map((row) => ({ id: String(row.id), invoiceId: String(row.invoice_id), reference: String(row.reference_no), title: String(row.title), amountPaise: count(row.amount_paise), name: String(row.name), classLabel: String(row.class_label) })),
    dues: dues.map((row) => ({ learnerId: String(row.id), name: String(row.name), classLabel: `${row.class_label} ${row.section ?? ""}`.trim(), phone: String(row.guardian_phone ?? ""), invoices: count(row.n), totalPaise: count(row.total), dueOn: day(row.due) })),
    paid: paid.map((row) => ({ id: String(row.id), title: String(row.title), amountPaise: count(row.amount_paise), receiptNo: String(row.receipt_no ?? ""), paidOn: day(row.paid_on), name: String(row.name), classLabel: String(row.class_label) })),
  };
}

export async function refuseClaim(userId: string, input: { schoolId: string; claimId: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const row = (await sql<{ learner_id: string }>`
    update payment_claims set status = ${"refused"}, decided_at = now() where id = ${input.claimId} and school_id = ${input.schoolId} and status = ${"pending"} returning learner_id
  `)[0];
  if (row) await tellFamilies(sql, input.schoolId, { learnerId: row.learner_id }, "Fee", "The office could not find that payment. Check the reference number and send it again.");
  return { ok: true as const };
}

/* Students: record, photo, cards, new session */

const GOV_SQL = `select l.id, l.name, l.class_label, l.section, l.roll_no, l.gender, l.dob, l.guardian_name, l.mother_name, l.guardian_phone, l.address,
  g.admission_no, g.admission_date::text as admission_date, g.pen, g.apaar, g.social_category, g.minority, g.mother_tongue, g.bpl, g.special_needs, g.rte
  from learners l left join learner_gov g on g.learner_id = l.id where l.school_id = $1`;

function govRow(row: Row): GovRow {
  const at = (key: string) => String(row[key] ?? "");
  return {
    id: at("id"), name: at("name"), classLabel: at("class_label"), section: at("section"), rollNo: at("roll_no"), gender: at("gender"), dob: day(row.dob), father: at("guardian_name"), mother: at("mother_name"), phone: at("guardian_phone"), address: at("address"),
    admissionNo: at("admission_no"), admissionDate: day(row.admission_date), pen: at("pen"), apaar: at("apaar"), category: at("social_category"), minority: at("minority"), motherTongue: at("mother_tongue"),
    bpl: row.bpl === true, specialNeeds: row.special_needs === true, rte: row.rte === true,
  };
}

export async function govDesk(userId: string, schoolId: string) {
  const { sql, school } = await officeOf(userId, schoolId);
  const rows = (await sql.query<Row>(`${GOV_SQL} order by l.class_label, l.roll_no, l.name`, [schoolId])).map(govRow).sort((a, b) => classSort(a.classLabel, b.classLabel));
  const [history, [meals]] = await Promise.all([
    sql<Row>`select id, kind, row_count, ack_no, created_at::text as at from government_exports where school_id = ${schoolId} order by created_at desc limit 10`,
    sql.query<Row>(
      `select count(*) filter (where l.class_label = any(array['1','2','3','4','5']))::int as primary_n, count(*) filter (where l.class_label = any(array['6','7','8']))::int as upper_n
       from attendance_marks m join learners l on l.id = m.learner_id where m.school_id = $1 and m.day = ${TODAY} and m.status <> 'absent'`, [schoolId]),
  ]);
  return {
    udise: String(school.udise_code ?? ""), board: String(school.board_id ?? ""), rows,
    meals: { primary: count(meals?.primary_n), upper: count(meals?.upper_n) },
    history: history.map((row) => ({ id: String(row.id), kind: String(row.kind), rows: count(row.row_count), ack: String(row.ack_no ?? ""), at: day(row.at) })),
  };
}

export async function govFile(userId: string, input: { schoolId: string; kind: "students" | "enrolment" }) {
  const { sql } = await officeOf(userId, input.schoolId);
  const rows = (await sql.query<Row>(`${GOV_SQL} order by l.class_label, l.roll_no, l.name`, [input.schoolId])).map(govRow).sort((a, b) => classSort(a.classLabel, b.classLabel));
  let table: unknown[][];
  if (input.kind === "students") {
    table = [["Student name", "Gender", "Date of birth", "Class", "Section", "Roll no", "Father or guardian", "Mother", "Mobile", "Address", "Admission no", "Admission date", "PEN", "APAAR ID", "Social category", "Minority group", "Mother tongue", "BPL", "CWSN", "RTE", "Still missing"],
      ...rows.map((r) => [r.name, r.gender, r.dob, r.classLabel, r.section, r.rollNo, r.father, r.mother, r.phone, r.address, r.admissionNo, r.admissionDate, r.pen, r.apaar, r.category, r.minority, r.motherTongue, r.bpl ? "Yes" : "No", r.specialNeeds ? "Yes" : "No", r.rte ? "Yes" : "No", govMissing(r).join("; ")])];
  } else {
    const labels = [...new Set(rows.map((r) => r.classLabel))].sort(classSort);
    const sex = (r: GovRow) => (/^(f|girl|female|लड़की|महिला)/i.test(r.gender) ? "G" : /^(m|boy|male|लड़का|पुरुष)/i.test(r.gender) ? "B" : "?");
    const groups = [...SOCIAL, ""];
    table = [["Class", ...groups.flatMap((g) => [`${g || "Not filled"} boys`, `${g || "Not filled"} girls`]), "Gender not filled", "Total"],
      ...labels.map((label) => { const of = rows.filter((r) => r.classLabel === label); return [label, ...groups.flatMap((g) => ["B", "G"].map((s) => of.filter((r) => r.category === g && sex(r) === s).length)), of.filter((r) => sex(r) === "?").length, of.length]; })];
  }
  await sql`insert into government_exports (id, school_id, kind, prepared_by, status, row_count) values (${crypto.randomUUID()}, ${input.schoolId}, ${input.kind}, ${userId}, ${"prepared"}, ${rows.length})`;
  await log(sql, userId, input.schoolId, "government.prepare", `${input.kind} file, ${rows.length} rows`);
  return { csv: `\uFEFF${table.map((line) => line.map(csvCell).join(",")).join("\r\n")}`, rows: rows.length };
}

export async function saveAck(userId: string, input: { schoolId: string; exportId: string; ack: string }) {
  const { sql } = await officeOf(userId, input.schoolId);
  await sql`update government_exports set ack_no = ${text(input.ack, 60)}, status = ${"submitted"} where id = ${input.exportId} and school_id = ${input.schoolId}`;
  return { ok: true as const };
}

export async function saveStudent(userId: string, input: { schoolId: string; row: GovRow }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const r = input.row;
  const name = text(r.name, 80);
  if (name.length < 2) throw new Error("Write the student's name.");
  if (!CLASS_ORDER.includes(r.classLabel)) throw new Error("Choose a class from the list.");
  for (const [value, label] of [[r.dob, "date of birth"], [r.admissionDate, "admission date"]] as const) if (value && !isDay(value)) throw new Error(`Pick a real ${label}.`);
  const phone = r.phone.replace(/\D/g, "").slice(-10);
  if (r.phone && phone.length !== 10) throw new Error("The mobile number needs 10 digits.");
  if (r.pen && !/^\d{11}$/.test(r.pen)) throw new Error("PEN has 11 digits. Leave it empty if you do not have it.");
  if (r.apaar && !/^\d{12}$/.test(r.apaar)) throw new Error("APAAR ID has 12 digits. Leave it empty if you do not have it.");
  if (r.category && !SOCIAL.includes(r.category)) throw new Error("Choose a social category from the list.");
  if (r.minority && !MINORITY.includes(r.minority)) throw new Error("Choose a minority group from the list.");
  const saved = await sql`
    update learners set name = ${name}, class_label = ${r.classLabel}, section = ${text(r.section, 4) || "A"}, roll_no = ${text(r.rollNo, 10)}, gender = ${text(r.gender, 20)}, dob = ${r.dob},
      guardian_name = ${text(r.father, 80)}, mother_name = ${text(r.mother, 80)}, guardian_phone = ${phone}, address = ${text(r.address, 240)}
    where id = ${r.id} and school_id = ${input.schoolId} returning id
  `;
  if (!saved[0]) throw new Error("Student not found.");
  await sql`
    insert into learner_gov (learner_id, school_id, admission_no, admission_date, pen, apaar, social_category, minority, mother_tongue, bpl, special_needs, rte)
    values (${r.id}, ${input.schoolId}, ${text(r.admissionNo, 30)}, ${r.admissionDate || null}, ${r.pen}, ${r.apaar}, ${r.category}, ${r.minority}, ${text(r.motherTongue, 40)}, ${r.bpl}, ${r.specialNeeds}, ${r.rte})
    on conflict (learner_id) do update set admission_no = excluded.admission_no, admission_date = excluded.admission_date, pen = excluded.pen, apaar = excluded.apaar, social_category = excluded.social_category,
      minority = excluded.minority, mother_tongue = excluded.mother_tongue, bpl = excluded.bpl, special_needs = excluded.special_needs, rte = excluded.rte, updated_at = now()
  `;
  await log(sql, userId, input.schoolId, "student.edit", r.id);
  return { ok: true as const };
}

export function smallImage(value: string, max: number): string {
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) || value.length > max) throw new Error("Use a JPG or PNG photo.");
  return value;
}

export async function saveStudentPhoto(userId: string, input: { schoolId: string; learnerId: string; image: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const child = (await sql<{ class_label: string }>`select class_label from learners where id = ${input.learnerId} and school_id = ${input.schoolId}`)[0];
  if (!child || !sees(child.class_label)) throw new Error("Student not found.");
  await sql`
    insert into learner_photos (learner_id, school_id, image) values (${input.learnerId}, ${input.schoolId}, ${smallImage(input.image, 90_000)})
    on conflict (learner_id) do update set image = excluded.image, updated_at = now()
  `;
  return { ok: true as const };
}

export async function idCards(userId: string, input: { schoolId: string; classLabel: string }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId);
  if (!sees(input.classLabel)) throw new Error("This class is not yours.");
  const rows = await sql<Row>`
    select l.id, l.name, l.class_label, l.section, l.roll_no, l.guardian_name, l.guardian_phone, l.dob, p.image from learners l
    left join learner_photos p on p.learner_id = l.id where l.school_id = ${input.schoolId} and l.class_label = ${input.classLabel} order by l.section, l.roll_no, l.name limit 120
  `;
  return {
    school: String(school.app_display_name || school.name), district: String(school.district ?? ""), year: String(school.academic_year), phone: String(school.phone ?? ""),
    cards: rows.map((row) => ({
      id: String(row.id), name: String(row.name), classLabel: `${row.class_label} ${row.section ?? ""}`.trim(), rollNo: String(row.roll_no ?? ""), father: String(row.guardian_name ?? ""), phone: String(row.guardian_phone ?? ""), dob: day(row.dob),
      image: String(row.image ?? ""), code: attendanceCode(input.schoolId, String(row.id)),
    })),
  };
}

export async function promotePreview(userId: string, schoolId: string) {
  const { sql, school } = await officeOf(userId, schoolId);
  const [rows, [last]] = await Promise.all([
    sql<Row>`select class_label, count(*)::int as n from learners where school_id = ${schoolId} group by class_label`,
    sql<Row>`select id, title, created_at::text as at from promotion_log where school_id = ${schoolId} and undone = false and created_at > now() - interval '7 days' order by created_at desc limit 1`,
  ]);
  return {
    year: String(school.academic_year), next: nextYear(String(school.academic_year)),
    classes: rows.map((row) => ({ from: String(row.class_label), to: nextClass(String(row.class_label)) ?? "", n: count(row.n) })).sort((a, b) => classSort(a.from, b.from)),
    undo: last ? { id: String(last.id), title: String(last.title), at: day(last.at) } : null,
  };
}

/** Every class moves in one statement, so no class can mix with the one above it. Class 12 stays for its transfer certificates. */
export async function promoteSchool(userId: string, input: { schoolId: string; hold: string[] }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const from = CLASS_ORDER.filter((label) => nextClass(label));
  const old = await sql.query<Row>(`select id, class_label from learners where school_id = $1 and class_label = any($2::text[]) and not (id = any($3::text[]))`, [input.schoolId, from, input.hold]);
  if (!old.length) throw new Error("There is no student to move.");
  const year = String(school.academic_year);
  await sql`
    insert into promotion_log (id, school_id, title, moved_json, old_year, created_by)
    values (${crypto.randomUUID()}, ${input.schoolId}, ${`${year} to ${nextYear(year)}`}, ${JSON.stringify(old.map((row) => [row.id, row.class_label]))}, ${year}, ${userId})
  `;
  await sql.query(
    `update learners l set class_label = m.next from (select unnest($2::text[]) as id, unnest($3::text[]) as next) m where l.id = m.id and l.school_id = $1`,
    [input.schoolId, old.map((row) => String(row.id)), old.map((row) => nextClass(String(row.class_label))!)],
  );
  await sql`update schools set academic_year = ${nextYear(year)} where id = ${input.schoolId}`;
  await log(sql, userId, input.schoolId, "session.promote", `${old.length} students, ${year} to ${nextYear(year)}`);
  return { ok: true as const, moved: old.length };
}

export async function undoPromotion(userId: string, input: { schoolId: string; id: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const row = (await sql<Row>`
    update promotion_log set undone = true where id = ${input.id} and school_id = ${input.schoolId} and undone = false and created_at > now() - interval '7 days' returning moved_json, old_year
  `)[0];
  if (!row) throw new Error("This can be taken back only within 7 days.");
  const moved = JSON.parse(String(row.moved_json)) as [string, string][];
  await sql.query(`update learners l set class_label = m.old from (select unnest($2::text[]) as id, unnest($3::text[]) as old) m where l.id = m.id and l.school_id = $1`, [input.schoolId, moved.map(([id]) => id), moved.map(([, label]) => label)]);
  await sql`update schools set academic_year = ${String(row.old_year)} where id = ${input.schoolId}`;
  await log(sql, userId, input.schoolId, "session.undo", `${moved.length} students`);
  return { ok: true as const, moved: moved.length };
}

/* Batches, for coaching and extra classes */

export async function batchDesk(userId: string, schoolId: string) {
  const { sql, office } = await staffOf(userId, schoolId, { feature: "batches" });
  const [rows, members] = await Promise.all([
    sql<Row>`select * from batches where school_id = ${schoolId} order by name`,
    sql<Row>`
      select b.batch_id, l.id, l.name, l.class_label, l.section from batch_members b join batches t on t.id = b.batch_id join learners l on l.id = b.learner_id
      where t.school_id = ${schoolId} order by l.name
    `,
  ]);
  return {
    office,
    batches: rows.map((row) => ({
      id: String(row.id), name: String(row.name), subject: String(row.subject), timing: String(row.timing), teacher: String(row.teacher_name), feePaise: office ? count(row.fee_paise) : 0,
      members: members.filter((m) => m.batch_id === row.id).map((m) => ({ id: String(m.id), name: String(m.name), classLabel: `${m.class_label} ${m.section ?? ""}`.trim() })),
    })),
  };
}

export async function saveBatch(userId: string, input: { schoolId: string; name: string; subject: string; timing: string; teacher: string; rupees: number }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true, feature: "batches" });
  if (text(input.name, 60).length < 2) throw new Error("Name the batch.");
  await sql`
    insert into batches (id, school_id, name, subject, timing, teacher_name, fee_paise)
    values (${crypto.randomUUID()}, ${input.schoolId}, ${text(input.name, 60)}, ${text(input.subject, 60)}, ${text(input.timing, 40)}, ${text(input.teacher, 60)}, ${Math.max(0, Math.min(50_000_000, Math.round((input.rupees || 0) * 100)))})
  `;
  return { ok: true as const };
}

export async function setBatchMember(userId: string, input: { schoolId: string; batchId: string; learnerId: string; on: boolean }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true, feature: "batches" });
  const ok = await sql`select 1 as ok from batches b, learners l where b.id = ${input.batchId} and b.school_id = ${input.schoolId} and l.id = ${input.learnerId} and l.school_id = ${input.schoolId}`;
  if (!ok[0]) throw new Error("That batch or student is not in this school.");
  if (input.on) await sql`insert into batch_members (batch_id, learner_id) values (${input.batchId}, ${input.learnerId}) on conflict do nothing`;
  else await sql`delete from batch_members where batch_id = ${input.batchId} and learner_id = ${input.learnerId}`;
  return { ok: true as const };
}

export async function removeBatch(userId: string, input: { schoolId: string; batchId: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  await sql`delete from batches where id = ${input.batchId} and school_id = ${input.schoolId}`;
  return { ok: true as const };
}
