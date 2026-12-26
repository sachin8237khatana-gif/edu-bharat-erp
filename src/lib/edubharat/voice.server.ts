import "@tanstack/react-start/server-only";
import { timingSafeEqual } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";
import { getSql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { dayBillText, fast2smsAccepted } from "./books";
import { offFeatures, serviceKeys } from "./secrets.server";

type Row = Record<string, unknown>;

export type CallStatus = "sent" | "failed" | "no_phone" | "not_configured" | "skipped" | "pending" | "off" | "paused" | "school_off";

function tenDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return "";
}

async function roleAt(userId: string, schoolId: string) {
  const sql = await getSql();
  const owned = await sql`select id from schools where id = ${schoolId} and owner_user_id = ${userId}`;
  if (owned[0]) return "school";
  const member = await sql<{ role: string }>`select role from memberships where user_id = ${userId} and school_id = ${schoolId}`;
  return member[0]?.role ?? "";
}

async function placeCall(number: string, fileId: string): Promise<{ status: CallStatus; detail: string }> {
  const key = (await serviceKeys(await getSql())).FAST2SMS_API_KEY;
  if (!key || !fileId) return { status: "not_configured", detail: "Fast2SMS key or approved voice file is missing." };
  const response = await fetch("https://www.fast2sms.com/dev/voice/bulk", {
    method: "POST",
    headers: { authorization: key, "content-type": "application/json" },
    body: JSON.stringify({ file_id: /^\d+$/.test(fileId) ? Number(fileId) : fileId, numbers: number, campaign_name: "Edu Bharat absent" }),
  });
  const reply: unknown = await response.json().catch(() => null);
  if (!fast2smsAccepted(response.ok, reply)) return { status: "failed", detail: "Fast2SMS did not accept the call." };
  return { status: "sent", detail: "Recorded voice call accepted." };
}

async function voiceGate(): Promise<{ status: CallStatus; fileId: string } | { status: "ready"; fileId: string }> {
  const sql = await getSql();
  const [[row], keys] = await Promise.all([
    sql<{ enabled: boolean; paused_until: string | null; file_id: string }>`select enabled, paused_until::text as paused_until, file_id from voice_switch where id = ${"default"}`,
    serviceKeys(sql),
  ]);
  const enabled = row ? row.enabled === true : false;
  const pausedUntil = row?.paused_until ? String(row.paused_until).slice(0, 10) : "";
  const today = new Date().toISOString().slice(0, 10);
  if (!enabled) return { status: "off", fileId: "" };
  if (pausedUntil && pausedUntil >= today) return { status: "paused", fileId: "" };
  const fileId = (row?.file_id || process.env.FAST2SMS_VOICE_FILE_ID || "").trim();
  if (!keys.FAST2SMS_API_KEY || !fileId) return { status: "not_configured", fileId: "" };
  return { status: "ready", fileId };
}

async function schoolChoice(schoolId: string) {
  const sql = await getSql();
  const [[row], off, [school], { isDemo }] = await Promise.all([
    sql<{ calls_enabled: boolean; messages_enabled: boolean }>`select calls_enabled, messages_enabled from school_notify where school_id = ${schoolId}`,
    offFeatures(sql, schoolId),
    sql<Row>`select sample, is_demo, phone from schools where id = ${schoolId}`,
    import("./whatsapp.server"),
  ]);
  // A demo school's numbers are made up and may belong to strangers.
  if (!school || isDemo(school)) return { calls: false, messages: false };
  return { calls: row?.calls_enabled === true && !off.includes("calls"), messages: row?.messages_enabled === true && !off.includes("sms") };
}

async function ratePaise(kind: "call" | "message") {
  const sql = await getSql();
  const row = (await sql<{ call_paise: number; message_paise: number }>`
    select call_paise, message_paise from voice_switch where id = ${"default"}
  `)[0];
  const paise = kind === "call" ? Number(row?.call_paise ?? 0) : Number(row?.message_paise ?? 0);
  return Number.isFinite(paise) && paise > 0 ? paise : 0;
}

async function addUsage(schoolId: string, day: string, kind: "call" | "message") {
  const paise = await ratePaise(kind);
  const calls = kind === "call" ? 1 : 0;
  const messages = kind === "message" ? 1 : 0;
  const sql = await getSql();
  await sql`
    insert into school_usage_bills (id, school_id, day, calls, messages, amount_paise)
    values (${crypto.randomUUID()}, ${schoolId}, ${day}, ${calls}, ${messages}, ${paise})
    on conflict (school_id, day) do update set
      calls = school_usage_bills.calls + ${calls},
      messages = school_usage_bills.messages + ${messages},
      amount_paise = school_usage_bills.amount_paise + ${paise}
  `;
}

async function onLeave(schoolId: string, learnerId: string, day: string) {
  const sql = await getSql();
  const rows = await sql`
    select 1 as ok from leave_notes
    where school_id = ${schoolId} and learner_id = ${learnerId} and status = ${"approved"} and ${day}::date between from_day and to_day
  `;
  return Boolean(rows[0]);
}

/** Places one Hindi voice call when a child is marked absent. Attendance still saves if this cannot call. */
export async function callAbsentParent(schoolId: string, learnerId: string, day: string): Promise<CallStatus> {
  const sql = await getSql();
  const existing = await sql<{ status: string }>`
    select status from absence_calls where learner_id = ${learnerId} and day = ${day}
  `;
  if (existing[0]) return existing[0].status as CallStatus;
  const learner = (await sql<Row>`
    select l.name, l.class_label, l.guardian_phone, l.guardian_user_id, s.app_display_name, s.name as school_name, p.notify_attendance
    from learners l
    join schools s on s.id = l.school_id
    left join profiles p on p.user_id = l.guardian_user_id
    where l.id = ${learnerId} and l.school_id = ${schoolId}
  `)[0];
  if (!learner) return "skipped";
  if (learner.notify_attendance === false) {
    await sql`
      insert into absence_calls (id, school_id, learner_id, day, status, detail)
      values (${crypto.randomUUID()}, ${schoolId}, ${learnerId}, ${day}, ${"skipped"}, ${"Parent turned attendance alerts off."})
      on conflict (learner_id, day) do nothing
    `;
    return "skipped";
  }
  // The family already told the school. A call about a leave the school approved would only upset them.
  if (await onLeave(schoolId, learnerId, day)) return "skipped";
  const phone = tenDigits(String(learner.guardian_phone ?? ""));
  if (!phone) {
    await sql`
      insert into absence_calls (id, school_id, learner_id, day, status, detail)
      values (${crypto.randomUUID()}, ${schoolId}, ${learnerId}, ${day}, ${"no_phone"}, ${"No 10-digit parent phone on this child."})
      on conflict (learner_id, day) do nothing
    `;
    return "no_phone";
  }
  const gate = await voiceGate();
  if (gate.status !== "ready") return gate.status;
  const choice = await schoolChoice(schoolId);
  if (!choice.calls) return "school_off";
  const id = crypto.randomUUID();
  const locked = await sql`
    insert into absence_calls (id, school_id, learner_id, day, phone, status, detail)
    values (${id}, ${schoolId}, ${learnerId}, ${day}, ${phone}, ${"pending"}, ${""})
    on conflict (learner_id, day) do nothing
    returning status
  `;
  if (!locked[0]) {
    const again = await sql<{ status: string }>`select status from absence_calls where learner_id = ${learnerId} and day = ${day}`;
    return (again[0]?.status as CallStatus) || "skipped";
  }
  let result: { status: CallStatus; detail: string };
  try {
    result = await placeCall(phone, gate.fileId);
  } catch {
    result = { status: "failed", detail: "Fast2SMS could not be reached." };
  }
  await sql`update absence_calls set status = ${result.status}, detail = ${result.detail} where id = ${id}`;
  if (result.status === "sent") await addUsage(schoolId, day, "call");
  return result.status;
}

export async function listAbsenceCalls(userId: string, schoolId: string) {
  const role = await roleAt(userId, schoolId);
  if (role !== "school" && role !== "teacher") throw new Error("Open the school desk.");
  const sql = await getSql();
  const rows = await sql<Row>`
    select c.status, c.detail, c.phone, l.name, l.class_label
    from absence_calls c
    join learners l on l.id = c.learner_id
    where c.school_id = ${schoolId} and c.day = current_date
    order by l.class_label, l.name
    limit 40
  `;
  return rows.map((row) => ({
    name: String(row.name),
    classLabel: String(row.class_label),
    status: String(row.status),
    detail: String(row.detail),
    phoneTail: String(row.phone ?? "").slice(-4),
  }));
}

async function isAdmin(userId: string) {
  const sql = await getSql();
  const rows = await sql<{ is_platform_admin: boolean }>`select is_platform_admin from profiles where user_id = ${userId}`;
  return rows[0]?.is_platform_admin === true;
}

export async function readVoiceSwitch(userId: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can see the call switch.");
  const sql = await getSql();
  const row = (await sql<Row>`select enabled, paused_until::text as paused_until, file_id, call_paise, message_paise from voice_switch where id = ${"default"}`)[0];
  const keys = await serviceKeys(sql);
  return {
    enabled: row?.enabled === true,
    pausedUntil: row?.paused_until ? String(row.paused_until).slice(0, 10) : "",
    fileId: String(row?.file_id ?? ""),
    keySet: Boolean(keys.FAST2SMS_API_KEY),
    callPaise: Number(row?.call_paise ?? 0),
    messagePaise: Number(row?.message_paise ?? 0),
    smsReady: Boolean(keys.FAST2SMS_API_KEY && keys.FAST2SMS_SENDER_ID && keys.FAST2SMS_TEMPLATE_ID),
  };
}

function rupeesToPaise(value: string): number {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100) throw new Error("Rate must be from 0 to 100 rupees.");
  return Math.round(amount * 100);
}

export async function saveVoiceSwitch(userId: string, enabled: boolean, pausedUntil: string, fileId: string, callRupees: string, messageRupees: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can change the call switch.");
  if (pausedUntil && !/^\d{4}-\d{2}-\d{2}$/.test(pausedUntil)) throw new Error("Pick a real date.");
  const file = fileId.replace(/\D/g, "").slice(0, 12);
  const sql = await getSql();
  await sql`
    update voice_switch
    set enabled = ${enabled}, paused_until = ${pausedUntil || null}, file_id = ${file},
        call_paise = ${rupeesToPaise(callRupees)}, message_paise = ${rupeesToPaise(messageRupees)}
    where id = ${"default"}
  `;
  return { ok: true as const };
}

export async function textAbsentParent(schoolId: string, learnerId: string, day: string): Promise<CallStatus> {
  const sql = await getSql();
  const existing = await sql<{ status: string }>`select status from school_sms where learner_id = ${learnerId} and day = ${day}`;
  if (existing[0]) return existing[0].status as CallStatus;
  const choice = await schoolChoice(schoolId);
  if (!choice.messages) return "school_off";
  if (await onLeave(schoolId, learnerId, day)) return "skipped";
  const gate = await voiceGate();
  if (gate.status === "off" || gate.status === "paused") return gate.status;
  const learner = (await sql<Row>`
    select name, class_label, guardian_phone from learners where id = ${learnerId} and school_id = ${schoolId}
  `)[0];
  if (!learner) return "skipped";
  const phone = tenDigits(String(learner.guardian_phone ?? ""));
  if (!phone) return "no_phone";
  const keys = await serviceKeys(sql);
  const sender = keys.FAST2SMS_SENDER_ID;
  const template = keys.FAST2SMS_TEMPLATE_ID;
  const key = keys.FAST2SMS_API_KEY;
  if (!key || !sender || !template) return "not_configured";
  const id = crypto.randomUUID();
  const locked = await sql`
    insert into school_sms (id, school_id, learner_id, day, phone, status)
    values (${id}, ${schoolId}, ${learnerId}, ${day}, ${phone}, ${"pending"})
    on conflict (learner_id, day) do nothing
    returning status
  `;
  if (!locked[0]) return "skipped";
  let status: CallStatus = "failed";
  try {
    const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers: { authorization: key, "content-type": "application/json" },
      body: JSON.stringify({
        route: "dlt",
        sender_id: sender,
        message: template,
        variables_values: `${String(learner.name).slice(0, 30)}|${String(learner.class_label).slice(0, 20)}|`,
        numbers: phone,
      }),
    });
    status = fast2smsAccepted(response.ok, await response.json().catch(() => null)) ? "sent" : "failed";
  } catch {
    status = "failed";
  }
  await sql`update school_sms set status = ${status} where id = ${id}`;
  if (status === "sent") await addUsage(schoolId, day, "message");
  return status;
}

export async function schoolUsage(userId: string, schoolId: string) {
  const role = await roleAt(userId, schoolId);
  if (role !== "school" && role !== "teacher") throw new Error("Open the school desk.");
  const sql = await getSql();
  const choice = await schoolChoice(schoolId);
  const [[bill], [rate]] = await Promise.all([
    sql<Row>`
      select calls, messages, whatsapp, amount_paise from school_usage_bills where school_id = ${schoolId} and day = current_date
    `,
    sql<Row>`select call_paise, message_paise from voice_switch where id = ${"default"}`,
  ]);
  return {
    callsEnabled: choice.calls,
    messagesEnabled: choice.messages,
    calls: Number(bill?.calls ?? 0),
    messages: Number(bill?.messages ?? 0),
    whatsapp: Number(bill?.whatsapp ?? 0),
    amountPaise: Number(bill?.amount_paise ?? 0),
    callPaise: Number(rate?.call_paise ?? 0),
    messagePaise: Number(rate?.message_paise ?? 0),
  };
}

export async function saveSchoolNotify(userId: string, schoolId: string, calls: boolean, messages: boolean) {
  const role = await roleAt(userId, schoolId);
  if (role !== "school") throw new Error("Only the school office can turn calling on.");
  const sql = await getSql();
  await sql`
    insert into school_notify (school_id, calls_enabled, messages_enabled)
    values (${schoolId}, ${calls}, ${messages})
    on conflict (school_id) do update set calls_enabled = ${calls}, messages_enabled = ${messages}
  `;
  return { ok: true as const };
}

export async function platformBills(userId: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can see school bills.");
  const sql = await getSql();
  const rows = await sql<Row>`
    select s.name, b.calls, b.messages, b.whatsapp, b.amount_paise
    from school_usage_bills b
    join schools s on s.id = b.school_id
    where b.day = current_date
    order by b.amount_paise desc, s.name
    limit 40
  `;
  return rows.map((row) => ({
    name: String(row.name),
    calls: Number(row.calls ?? 0),
    messages: Number(row.messages ?? 0),
    whatsapp: Number(row.whatsapp ?? 0),
    amountPaise: Number(row.amount_paise ?? 0),
  }));
}

/**
 * Writes the end-of-day bill notice for each finished day in India, one row per school per day.
 * A day counts only if a call or SMS was tried. Amounts come from the bill, which holds accepted sends only.
 * Running it again changes nothing, unless a late send changed that day's bill.
 */
async function closeDays(schoolId: string | null) {
  const sql = await getSql();
  const rows = await sql.query(
    `with tries as (
       select school_id, day, count(*) filter (where status = 'failed')::int as failed
       from (
         select school_id, day, status from absence_calls where status in ('sent', 'failed')
         union all
         select school_id, day, status from school_sms where status in ('sent', 'failed')
         union all
         select school_id, (coalesce(accepted_at, updated_at) at time zone 'Asia/Kolkata')::date, case when status = 'failed' then 'failed' else 'sent' end
         from wa_messages where status in ('sent', 'delivered', 'read', 'failed') and created_at > now() - interval '12 days'
       ) sends
       where day < (now() at time zone 'Asia/Kolkata')::date
         and day >= (now() at time zone 'Asia/Kolkata')::date - 7
         and ($1::text is null or school_id = $1)
       group by school_id, day
     )
     insert into office_notices as n (id, school_id, day, calls, messages, whatsapp, failed, amount_paise)
     select gen_random_uuid()::text, t.school_id, t.day, coalesce(b.calls, 0), coalesce(b.messages, 0), coalesce(b.whatsapp, 0), t.failed, coalesce(b.amount_paise, 0)
     from tries t left join school_usage_bills b on b.school_id = t.school_id and b.day = t.day
     on conflict (school_id, day) do update set
       calls = excluded.calls, messages = excluded.messages, whatsapp = excluded.whatsapp, failed = excluded.failed,
       amount_paise = excluded.amount_paise, read_at = null
     where (n.calls, n.messages, n.whatsapp, n.failed, n.amount_paise)
       is distinct from (excluded.calls, excluded.messages, excluded.whatsapp, excluded.failed, excluded.amount_paise)
     returning n.id`,
    [schoolId],
  );
  return rows.length;
}

/** The nightly job. Only a caller that knows CRON_SECRET can run it. */
export async function closeAllDays() {
  const secret = env("CRON_SECRET");
  if (!secret) return { status: 503, error: "CRON_SECRET is not set." };
  const given = Buffer.from(getRequestHeader("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return { status: 401, error: "Unauthorized" };
  return { status: 200, written: await closeDays(null) };
}

/** The bill notice is office data. The open workspace must be the school desk, not only the membership. */
async function assertOffice(userId: string, schoolId: string) {
  const sql = await getSql();
  const rows = await sql`
    select p.user_id from profiles p where p.user_id = ${userId} and p.active_role = ${"school"} and (
      exists (select 1 from schools s where s.id = ${schoolId} and s.owner_user_id = ${userId})
      or exists (select 1 from memberships m where m.school_id = ${schoolId} and m.user_id = ${userId} and m.role = ${"school"})
    )
  `;
  if (!rows[0]) throw new Error("Only the school office can see this notice.");
}

export async function officeNotices(userId: string, schoolId: string) {
  await assertOffice(userId, schoolId);
  // If the nightly job did not run, the notice is written when the office opens the app.
  await closeDays(schoolId);
  const sql = await getSql();
  const rows = await sql<Row>`
    select id, day::text as day, calls, messages, whatsapp, failed, amount_paise, read_at
    from office_notices where school_id = ${schoolId} order by day desc limit 7
  `;
  return rows.map((row) => ({
    id: String(row.id),
    day: String(row.day).slice(0, 10),
    body: dayBillText({ calls: Number(row.calls), messages: Number(row.messages), whatsapp: Number(row.whatsapp), failed: Number(row.failed), amountPaise: Number(row.amount_paise) }),
    read: Boolean(row.read_at),
  }));
}

export async function readOfficeNotice(userId: string, schoolId: string, noticeId: string) {
  await assertOffice(userId, schoolId);
  const sql = await getSql();
  await sql`update office_notices set read_at = now() where id = ${noticeId} and school_id = ${schoolId}`;
  return { ok: true as const };
}
