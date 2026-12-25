import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";

type Row = Record<string, unknown>;

export type CallStatus = "sent" | "failed" | "no_phone" | "not_configured" | "skipped" | "pending";

function indiaE164(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return "";
}

function xml(value: string): string {
  return value
    .replaceAll("&", "&" + "amp;")
    .replaceAll("<", "&" + "lt;")
    .replaceAll(">", "&" + "gt;")
    .replaceAll('"', "&" + "quot;")
    .replaceAll("'", "&" + "apos;");
}

async function roleAt(userId: string, schoolId: string) {
  const sql = await getSql();
  const owned = await sql`select id from schools where id = ${schoolId} and owner_user_id = ${userId}`;
  if (owned[0]) return "school";
  const member = await sql<{ role: string }>`select role from memberships where user_id = ${userId} and school_id = ${schoolId}`;
  return member[0]?.role ?? "";
}

async function placeCall(to: string, message: string): Promise<{ status: CallStatus; detail: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID || "";
  const token = process.env.TWILIO_AUTH_TOKEN || "";
  const from = process.env.TWILIO_FROM_NUMBER || "";
  if (!sid || !token || !from) return { status: "not_configured", detail: "Twilio voice is not set on the server." };
  const twiml = `<Response><Say language="hi-IN" voice="Polly.Aditi">${xml(message)}</Say></Response>`;
  const body = new URLSearchParams({ To: to, From: from, Twiml: twiml });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
    method: "POST",
    headers: { authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) return { status: "failed", detail: "The phone network refused the call." };
  return { status: "sent", detail: "Hindi voice call started." };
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
  const phone = indiaE164(String(learner.guardian_phone ?? ""));
  if (!phone) {
    await sql`
      insert into absence_calls (id, school_id, learner_id, day, status, detail)
      values (${crypto.randomUUID()}, ${schoolId}, ${learnerId}, ${day}, ${"no_phone"}, ${"No 10-digit parent phone on this child."})
      on conflict (learner_id, day) do nothing
    `;
    return "no_phone";
  }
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
  const school = String(learner.app_display_name || learner.school_name || "School");
  const message = `Namaste. ${school} se suchna hai. ${String(learner.name)}, class ${String(learner.class_label)}, aaj school mein anupasthit hai. Yadi yeh galat hai to school se baat kijiye.`;
  let result: { status: CallStatus; detail: string };
  try {
    result = await placeCall(phone, message);
  } catch {
    result = { status: "failed", detail: "The phone network could not be reached." };
  }
  await sql`update absence_calls set status = ${result.status}, detail = ${result.detail} where id = ${id}`;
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
