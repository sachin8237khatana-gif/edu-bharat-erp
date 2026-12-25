import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";

type Row = Record<string, unknown>;

export type CallStatus = "sent" | "failed" | "no_phone" | "not_configured" | "skipped" | "pending" | "off" | "paused";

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
  const key = process.env.FAST2SMS_API_KEY || "";
  if (!key || !fileId) return { status: "not_configured", detail: "Fast2SMS key or approved voice file is missing." };
  const response = await fetch("https://www.fast2sms.com/dev/voice/bulk", {
    method: "POST",
    headers: { authorization: key, "content-type": "application/json" },
    body: JSON.stringify({ file_id: /^\d+$/.test(fileId) ? Number(fileId) : fileId, numbers: number, campaign_name: "Edu Bharat absent" }),
  });
  if (!response.ok) return { status: "failed", detail: "Fast2SMS did not accept the call." };
  return { status: "sent", detail: "Recorded voice call accepted." };
}

async function voiceGate(): Promise<{ status: CallStatus; fileId: string } | { status: "ready"; fileId: string }> {
  const sql = await getSql();
  const row = (await sql<{ enabled: boolean; paused_until: string | null; file_id: string }>`
    select enabled, paused_until::text as paused_until, file_id from voice_switch where id = ${"default"}
  `)[0];
  const enabled = row ? row.enabled === true : false;
  const pausedUntil = row?.paused_until ? String(row.paused_until).slice(0, 10) : "";
  const today = new Date().toISOString().slice(0, 10);
  if (!enabled) return { status: "off", fileId: "" };
  if (pausedUntil && pausedUntil >= today) return { status: "paused", fileId: "" };
  const fileId = (row?.file_id || process.env.FAST2SMS_VOICE_FILE_ID || "").trim();
  if (!process.env.FAST2SMS_API_KEY || !fileId) return { status: "not_configured", fileId: "" };
  return { status: "ready", fileId };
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
  const row = (await sql<Row>`select enabled, paused_until::text as paused_until, file_id from voice_switch where id = ${"default"}`)[0];
  return {
    enabled: row?.enabled === true,
    pausedUntil: row?.paused_until ? String(row.paused_until).slice(0, 10) : "",
    fileId: String(row?.file_id ?? ""),
    keySet: Boolean(process.env.FAST2SMS_API_KEY),
  };
}

export async function saveVoiceSwitch(userId: string, enabled: boolean, pausedUntil: string, fileId: string) {
  if (!(await isAdmin(userId))) throw new Error("Only the platform owner can change the call switch.");
  if (pausedUntil && !/^\d{4}-\d{2}-\d{2}$/.test(pausedUntil)) throw new Error("Pick a real date.");
  const file = fileId.replace(/\D/g, "").slice(0, 12);
  const sql = await getSql();
  await sql`
    update voice_switch
    set enabled = ${enabled}, paused_until = ${pausedUntil || null}, file_id = ${file}
    where id = ${"default"}
  `;
  return { ok: true as const };
}
