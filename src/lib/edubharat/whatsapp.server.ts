import "@tanstack/react-start/server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getSql, type Sql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { childOf, count, day, log, officeOf, staffOf, superAdmin, text, type Row } from "./access.server";
import { writesAllowed } from "./domain";
import { PRINCE_DEMO } from "./prince";
import { offFeatures, serviceKeys, setting } from "./secrets.server";
import { indiaDay, indiaHour, tenDigits, WA, WA_KINDS, waDay, waMoves, waOpen, waRefusal, waTemplate, waText, waValue, waWish, type WaKind, type WaLang } from "./whatsapp";

const GRAPH = "https://graph.facebook.com/v25.0";
const LANGS = ["en", "hi"] as const;
const isKind = (value: unknown): value is WaKind => WA_KINDS.includes(value as WaKind);
const label = (row: Row) => `${row.class_label} ${row.section ?? ""}`.trim();
const rupees = (paise: unknown) => `Rs ${(count(paise) / 100).toLocaleString("en-IN")}`;

async function put(sql: Sql, name: string, value: string) {
  await sql`insert into platform_settings (name, value) values (${name}, ${value}) on conflict (name) do update set value = ${value}, updated_at = now()`;
}

/** A demo school has made-up numbers that may belong to real strangers. Nothing is ever sent from one. */
export const isDemo = (school: Row) => school.sample === true || String(school.phone ?? "") === PRINCE_DEMO.mobile;

/** Keeps the work alive on Vercel after the answer has gone to the phone. Elsewhere the process simply carries on. */
function afterwards(work: () => Promise<unknown>) {
  const running = work().catch((error) => console.error("[whatsapp]", error instanceof Error ? error.message : error));
  const host = (globalThis as Record<symbol, { get?: () => { waitUntil?: (work: Promise<unknown>) => void } | undefined } | undefined>)[Symbol.for("@vercel/request-context")];
  host?.get?.()?.waitUntil?.(running);
}

/* ---------- Putting messages in the line ---------- */

type Who = { learnerId?: string; classLabel?: string; learnerIds?: string[]; everyone?: boolean };
type Plan = { who: Who; values: (row: Row, lang: WaLang) => string[] | null; ref: string | ((row: Row) => string); key: (row: Row) => string; perPhone?: boolean; waitSeconds?: number };

/**
 * Finds the families, makes one line for each, and lets it go. It never throws: attendance, a fee or a notice
 * is saved whether or not WhatsApp works.
 */
export async function waTell(schoolId: string, kind: WaKind, plan: Plan): Promise<number> {
  try {
    const sql = await getSql();
    const made = await line(sql, schoolId, kind, plan);
    if (made) afterwards(async () => { if (plan.waitSeconds) await new Promise((done) => setTimeout(done, plan.waitSeconds! * 1000 + 2000)); await drain(sql); });
    return made;
  } catch (error) {
    console.error("[whatsapp]", kind, error instanceof Error ? error.message : error);
    return 0;
  }
}

async function line(sql: Sql, schoolId: string, kind: WaKind, plan: Plan): Promise<number> {
  const mine = (await sql<Row>`
    select w.lang, w.off_kinds, s.sample, s.phone, s.status, s.trial_ends_on::text as trial, coalesce(nullif(s.app_display_name, ''), s.name) as school
    from wa_schools w join schools s on s.id = w.school_id where w.school_id = ${schoolId} and w.enabled = true
  `)[0];
  const now = new Date();
  if (!mine || isDemo(mine) || String(mine.off_kinds).split(",").includes(kind === "corrected" ? "absent" : kind)) return 0;
  if (!writesAllowed(String(mine.status), mine.trial ? day(mine.trial) : null, indiaDay(now))) return 0;
  if ((await setting(sql, "wa_enabled")) !== "on" || (await offFeatures(sql, schoolId)).includes("whatsapp")) return 0;
  const approved = (await sql<{ lang: WaLang }>`select lang from wa_templates where kind = ${kind} and status = ${"APPROVED"}`).map((row) => row.lang);
  if (!approved.length) return 0;

  const { who } = plan;
  const people = await sql.query<Row>(
    `select l.id, l.name, l.class_label, l.section, l.guardian_phone, p.language as reads${WA[kind].flag ? `, p.${WA[kind].flag} as wants` : ""}
     from learners l left join profiles p on p.user_id = l.guardian_user_id
     where l.school_id = $1 and l.sample is not true and ($2::text is null or l.id = $2) and ($3::text is null or l.class_label = $3)
       and ($4::jsonb is null or l.id in (select jsonb_array_elements_text($4::jsonb)))`,
    [schoolId, who.learnerId ?? null, who.classLabel ?? null, who.learnerIds ? JSON.stringify(who.learnerIds) : null],
  );
  const stopped = new Set((await sql<{ phone: string }>`select phone from wa_optouts`).map((row) => row.phone));
  const seen = new Set<string>();
  const start = waOpen(new Date(now.getTime() + (plan.waitSeconds ?? 0) * 1000));
  const ends = new Date(start.getTime() + WA[kind].hours * 3_600_000);
  const rows = people.flatMap((row) => {
    const phone = tenDigits(row.guardian_phone);
    if (!phone || row.wants === false || stopped.has(phone) || (plan.perPhone && seen.has(phone))) return [];
    seen.add(phone);
    const wish = row.reads === "en" || row.reads === "hi" ? row.reads : (String(mine.lang) as WaLang);
    const lang = approved.includes(wish) ? wish : approved[0]!;
    const values = plan.values(row, lang);
    if (!values) return [];
    return [{ learner: String(row.id), lang, phone, params: [waValue(mine.school, 80), ...values], ref: typeof plan.ref === "string" ? plan.ref : plan.ref(row), dedupe: `${kind}:${plan.key({ ...row, phone })}` }];
  });
  if (!rows.length) return 0;
  const made = await sql.query(
    `insert into wa_messages (id, school_id, learner_id, kind, lang, phone, params, ref, dedupe, priority, next_at, expires_at)
     select gen_random_uuid()::text, $1, x.learner, $2, x.lang, x.phone, x.params, x.ref, x.dedupe, $3, $4::timestamptz, $5::timestamptz
     from jsonb_to_recordset($6::jsonb) as x(learner text, lang text, phone text, params jsonb, ref text, dedupe text)
     on conflict (school_id, dedupe) do nothing returning id`,
    [schoolId, kind, WA[kind].priority, start.toISOString(), ends.toISOString(), JSON.stringify(rows)],
  );
  return made.length;
}

/* ---------- One function for each event ---------- */

/** Absent waits two minutes, so a slip of the finger can be put right before a parent reads it. Past days send nothing. */
export async function waAttendance(schoolId: string, learnerIds: string[], on: string, status: string) {
  const today = indiaDay(new Date());
  if (on !== today || !learnerIds.length) return;
  if (status === "absent") {
    await waTell(schoolId, "absent", { who: { learnerIds }, ref: on, key: (row) => `${row.id}:${on}`, waitSeconds: 120, values: (row, lang) => [waValue(row.name), waValue(label(row)), waDay(on, lang)] });
    return;
  }
  try {
    const sql = await getSql();
    // Not sent yet: take it out of the line. Marking absent again later may then send it.
    await sql.query("delete from wa_messages where school_id = $1 and kind = 'absent' and ref = $2 and status = 'queued' and learner_id in (select jsonb_array_elements_text($3::jsonb))", [schoolId, on, JSON.stringify(learnerIds)]);
    const told = await sql.query<{ learner_id: string }>("select learner_id from wa_messages where school_id = $1 and kind = 'absent' and ref = $2 and accepted_at is not null and learner_id in (select jsonb_array_elements_text($3::jsonb))", [schoolId, on, JSON.stringify(learnerIds)]);
    if (told.length) await waTell(schoolId, "corrected", { who: { learnerIds: told.map((row) => row.learner_id) }, ref: on, key: (row) => `${row.id}:${on}`, values: (row, lang) => [waValue(row.name), waValue(label(row)), waDay(on, lang)] });
  } catch (error) {
    console.error("[whatsapp]", error instanceof Error ? error.message : error);
  }
}

export const waNotice = (schoolId: string, id: string, title: string, body: string) =>
  waTell(schoolId, "notice", { who: { everyone: true }, ref: id, perPhone: true, key: (row) => `${id}:${row.phone}`, values: () => [waValue(title, 80), waValue(body, 500)] });

export const waMessage = (schoolId: string, learnerId: string, id: string, body: string) =>
  waTell(schoolId, "message", { who: { learnerId }, ref: id, key: () => id, values: (row) => [waValue(row.name), waValue(body, 400)] });

export const waLeave = (schoolId: string, learnerId: string, id: string, from: string, to: string, yes: boolean) =>
  waTell(schoolId, "leave", { who: { learnerId }, ref: id, key: () => `${id}:${yes}`, values: (row, lang) => [waValue(row.name), waDay(from, lang), waDay(to, lang), lang === "hi" ? (yes ? "मंज़ूर" : "मंज़ूर नहीं") : yes ? "approved" : "not approved"] });

export const waLive = (schoolId: string, classLabel: string, id: string, subject: string, startsAt: string) =>
  waTell(schoolId, "live", {
    who: { classLabel }, ref: id, perPhone: true, key: (row) => `${id}:${row.phone}`,
    values: (_, lang) => {
      const [on, at] = startsAt.split("T") as [string, string];
      const hour = Number(at.slice(0, 2));
      return [waValue(classLabel), waValue(subject), `${waDay(on, lang)}, ${hour % 12 || 12}:${at.slice(3, 5)} ${hour < 12 ? "am" : "pm"}`];
    },
  });

/** The marks as they stand in the register, one message for each child who has a mark. */
export async function waMarks(schoolId: string, examId: string) {
  const sql = await getSql();
  const exam = (await sql<Row>`select title, subject, class_label, max_marks from assessments where id = ${examId} and school_id = ${schoolId}`)[0];
  if (!exam) return;
  const marks = new Map((await sql<Row>`select learner_id, marks from assessment_scores where assessment_id = ${examId} and school_id = ${schoolId}`).map((row) => [String(row.learner_id), count(row.marks)]));
  await waTell(schoolId, "marks", {
    // A corrected mark is a new message. The same mark is not sent twice.
    who: { classLabel: String(exam.class_label) }, ref: examId, key: (row) => `${examId}:${row.id}:${marks.get(String(row.id))}`,
    values: (row) => (marks.has(String(row.id)) ? [waValue(row.name), waValue(label(row)), waValue(`${exam.subject}, ${exam.title}`, 80), String(marks.get(String(row.id))), String(count(exam.max_marks))] : null),
  });
}

async function feeLines(sql: Sql, schoolId: string, rows: Row[], stage: string) {
  // One pass carries one fee for each child. A child with two fees is in the second pass too.
  let left = rows;
  while (left.length) {
    const now = new Map<string, Row>();
    const next: Row[] = [];
    for (const fee of left) {
      const child = String(fee.learner_id);
      if (now.has(child)) next.push(fee);
      else now.set(child, fee);
    }
    const feeOf = (row: Row) => now.get(String(row.id))!;
    await line(sql, schoolId, "fee", {
      who: { learnerIds: [...now.keys()] }, ref: (row) => String(feeOf(row).id), key: (row) => `${feeOf(row).id}:${stage}`,
      values: (row, lang) => {
        const fee = feeOf(row);
        return [waValue(row.name), waValue(label(row)), waValue(fee.title), rupees(fee.amount_paise), fee.due_on ? waDay(day(fee.due_on), lang) : lang === "hi" ? "दफ़्तर से पूछें" : "ask the office"];
      },
    });
    left = next;
  }
}

/** New fees just made: the same title for a class or a batch, or one child's fee. */
export async function waNewFees(schoolId: string, title: string, learnerIds: string[]) {
  try {
    const sql = await getSql();
    const rows = await sql.query<Row>(
      "select id, learner_id, title, amount_paise, due_on::text as due_on from fee_invoices where school_id = $1 and title = $2 and status <> 'paid' and learner_id in (select jsonb_array_elements_text($3::jsonb))",
      [schoolId, title, JSON.stringify(learnerIds)],
    );
    afterwards(async () => { await feeLines(sql, schoolId, rows, "new"); await drain(sql); });
  } catch (error) {
    console.error("[whatsapp]", error instanceof Error ? error.message : error);
  }
}

async function siteAddress(sql: Sql): Promise<string> {
  const saved = await setting(sql, "wa_origin");
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return saved || (host ? `https://${host}` : "");
}

export async function waReceipt(schoolId: string, invoiceId: string) {
  try {
    const sql = await getSql();
    const fee = (await sql<Row>`select id, learner_id, title, amount_paise, receipt_no from fee_invoices where id = ${invoiceId} and school_id = ${schoolId} and status = ${"paid"}`)[0];
    const origin = await siteAddress(sql);
    if (!fee || !origin) return 0;
    const token = (crypto.randomUUID() + crypto.randomUUID()).replaceAll("-", "").slice(0, 40);
    await sql`insert into receipt_links (token, school_id, invoice_id) values (${token}, ${schoolId}, ${invoiceId}) on conflict (invoice_id) do nothing`;
    const link = (await sql<{ token: string }>`select token from receipt_links where invoice_id = ${invoiceId}`)[0]!.token;
    return await waTell(schoolId, "receipt", { who: { learnerId: String(fee.learner_id) }, ref: invoiceId, key: () => invoiceId, values: (row) => [waValue(row.name), waValue(fee.title), rupees(fee.amount_paise), waValue(fee.receipt_no), `${origin}/receipt/${link}`] });
  } catch (error) {
    console.error("[whatsapp]", error instanceof Error ? error.message : error);
    return 0;
  }
}

/* ---------- Work that belongs to a time of day ---------- */

async function dailyJobs(sql: Sql, now: Date) {
  const hour = indiaHour(now);
  const today = indiaDay(now);
  const jobs = [hour >= 9 && hour < 21 ? "fees" : "", hour >= 16.5 && hour < 21 ? "homework" : ""].filter(Boolean);
  for (const job of jobs) {
    const schools = await sql.query<{ school_id: string }>(
      `insert into wa_runs (school_id, job, day) select school_id, $1, $2::date from wa_schools where enabled = true on conflict do nothing returning school_id`, [job, today],
    );
    for (const { school_id: schoolId } of schools) {
      if (job === "fees") {
        const due = await sql.query<Row>(
          `select id, learner_id, title, amount_paise, due_on::text as due_on, (due_on - $2::date)::int as left_days from fee_invoices
           where school_id = $1 and status <> 'paid' and due_on in ($2::date + 3, $2::date, $2::date - 7) limit 3000`, [schoolId, today],
        );
        for (const left of [3, 0, -7]) await feeLines(sql, schoolId, due.filter((row) => count(row.left_days) === left), `day${left}`);
      } else {
        const given = await sql.query<Row>(
          `select class_label, subject, title, due_on::text as due_on from homework where school_id = $1 and (created_at at time zone 'Asia/Kolkata')::date = $2::date order by created_at limit 300`, [schoolId, today],
        );
        for (const classLabel of new Set(given.map((row) => String(row.class_label)))) {
          const work = given.filter((row) => row.class_label === classLabel);
          await line(sql, schoolId, "homework", {
            who: { classLabel }, ref: today, key: (row) => `${row.id}:${today}`,
            values: (row, lang) => [waValue(row.name), waValue(label(row)), waValue(work.map((item) => `${item.subject}, ${item.title} (${lang === "hi" ? `${waDay(day(item.due_on), lang)} तक` : `by ${waDay(day(item.due_on), lang)}`})`).join("; "), 420)],
          });
        }
      }
    }
  }
}

/* ---------- Sending ---------- */

type Answer = { ok: true; wamid: string } | { ok: false; next: "later" | "stop" | "drop"; reason: string };

async function send(keys: Awaited<ReturnType<typeof serviceKeys>>, phone: string, message: object): Promise<Answer> {
  let reply: Response;
  try {
    reply = await fetch(`${GRAPH}/${encodeURIComponent(keys.WHATSAPP_PHONE_ID)}/messages`, {
      method: "POST", headers: { authorization: `Bearer ${keys.WHATSAPP_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: `91${phone}`, ...message }), signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    // A time-out may still have reached Meta. Sending again could give the parent the same message twice.
    return error instanceof Error && error.name === "TimeoutError" ? { ok: false, next: "drop", reason: "WhatsApp did not answer in time." } : { ok: false, next: "later", reason: "WhatsApp could not be reached." };
  }
  const body = (await reply.json().catch(() => null)) as { messages?: { id?: string }[]; error?: { code?: number; message?: string; error_data?: { details?: string } } } | null;
  const wamid = body?.messages?.[0]?.id;
  if (reply.ok && wamid) return { ok: true, wamid };
  return { ok: false, next: waRefusal(reply.status, Number(body?.error?.code ?? 0)), reason: text(body?.error?.error_data?.details || body?.error?.message || `WhatsApp said no (${reply.status}).`, 200) };
}

/** Takes out what is no longer true: too old, the child came, the fee is paid, the parent said stop, or the school switched it off. */
async function tidy(sql: Sql) {
  await sql`
    update wa_messages m set updated_at = now(),
      status = case when m.expires_at < now() then 'expired' else 'cancelled' end,
      detail = case
        when m.expires_at < now() then 'It waited too long, so it was not sent.'
        when o.phone is not null then 'This parent has stopped WhatsApp messages.'
        when m.kind = 'fee' then 'The fee was paid before this was sent.'
        when m.kind = 'absent' then 'The absent mark was changed, or the leave is approved.'
        else 'The school switched this off.' end
    from wa_messages q
      left join wa_optouts o on o.phone = q.phone
      left join wa_schools w on w.school_id = q.school_id
    where q.id = m.id and m.status = 'queued' and (
      q.expires_at < now() or o.phone is not null or w.enabled is not true
      or (q.kind = 'fee' and not exists (select 1 from fee_invoices f where f.id = q.ref and f.status <> 'paid'))
      or (q.kind = 'absent' and (
        not exists (select 1 from attendance_marks a where a.learner_id = q.learner_id and a.day = q.ref::date and a.status = 'absent')
        or exists (select 1 from leave_notes n where n.learner_id = q.learner_id and n.status = 'approved' and q.ref::date between n.from_day and n.to_day)))
    )
  `;
  // A server that stopped in the middle. Nobody knows if Meta got it, so it is shown to the office and not sent again.
  await sql`update wa_messages set status = 'failed', detail = 'The app stopped while sending. It may or may not have gone.', updated_at = now() where status = 'sending' and updated_at < now() - interval '10 minutes'`;
}

async function bill(sql: Sql, schoolId: string, on: string, paise: number, step: 1 | -1) {
  await sql`
    insert into school_usage_bills (id, school_id, day, whatsapp, amount_paise) values (${crypto.randomUUID()}, ${schoolId}, ${on}, ${step}, ${paise * step})
    on conflict (school_id, day) do update set whatsapp = greatest(0, school_usage_bills.whatsapp + ${step}), amount_paise = greatest(0, school_usage_bills.amount_paise + ${paise * step})
  `;
}

/** The app is held when Meta refuses every message, so the line is not burnt. It tries again by itself after half an hour. */
async function held(sql: Sql): Promise<string> {
  const row = (await sql<{ value: string; fresh: boolean }>`select value, updated_at > now() - interval '30 minutes' as fresh from platform_settings where name = ${"wa_problem"}`)[0];
  return row?.value && row.fresh ? row.value : "";
}

/** Sends what is waiting, ten at a time, for up to 50 seconds. Two of these can run together: a row is taken by only one. */
export async function drain(sql: Sql): Promise<number> {
  const now = new Date();
  await tidy(sql);
  if (waOpen(now) !== now || (await setting(sql, "wa_enabled")) !== "on" || (await held(sql))) return 0;
  const keys = await serviceKeys(sql);
  if (!keys.WHATSAPP_TOKEN || !keys.WHATSAPP_PHONE_ID) return 0;
  const limit = Number(await setting(sql, "wa_limit")) || 250;
  const paise = count((await sql<Row>`select whatsapp_paise from voice_switch where id = ${"default"}`)[0]?.whatsapp_paise);
  const today = new Set((await sql<{ phone: string }>`select distinct phone from wa_messages where accepted_at > now() - interval '24 hours'`).map((row) => row.phone));
  const stopAt = Date.now() + 50_000;
  let sent = 0;
  let problem = "";
  while (Date.now() < stopAt) {
    const rows = await sql<Row>`
      update wa_messages set status = ${"sending"}, tries = tries + 1, updated_at = now() where id in (
        select id from wa_messages where status = ${"queued"} and next_at <= now() order by priority, next_at limit 30 for update skip locked
      ) returning id, school_id, kind, lang, phone, params, tries
    `;
    if (!rows.length) break;
    const again = (id: unknown, minutes: number, detail: string, free: boolean) => sql.query(
      "update wa_messages set status = 'queued', tries = tries - $2, next_at = now() + make_interval(mins => $3), detail = $4, updated_at = now() where id = $1", [String(id), free ? 1 : 0, minutes, detail],
    );
    for (let at = 0; at < rows.length; at += 10) {
      await Promise.all(rows.slice(at, at + 10).map(async (row) => {
        const phone = String(row.phone);
        if (problem) return void (await again(row.id, 30, problem, true));
        if (!today.has(phone)) {
          if (today.size >= limit) return void (await again(row.id, 60, "Meta's limit for today is reached. It waits for a free place.", true));
          today.add(phone);
        }
        const kind = row.kind as WaKind;
        const answer = await send(keys, phone, {
          type: "template",
          template: { name: WA[kind].name, language: { code: String(row.lang) }, components: [{ type: "body", parameters: (row.params as string[]).map((value) => ({ type: "text", text: value })) }] },
        });
        if (answer.ok) {
          await sql`update wa_messages set status = ${"sent"}, wamid = ${answer.wamid}, detail = ${""}, paise = ${paise}, accepted_at = now(), updated_at = now() where id = ${String(row.id)}`;
          await bill(sql, String(row.school_id), indiaDay(new Date()), paise, 1);
          sent += 1;
        } else if (answer.next === "stop") {
          problem = answer.reason;
          await again(row.id, 30, answer.reason, true);
        } else if (answer.next === "later" && count(row.tries) < 4) await again(row.id, 5 * 3 ** count(row.tries), answer.reason, false);
        else await sql`update wa_messages set status = ${"failed"}, detail = ${answer.reason}, updated_at = now() where id = ${String(row.id)}`;
      }));
    }
    if (problem) {
      await put(sql, "wa_problem", problem);
      break;
    }
  }
  if (sent && !problem) await put(sql, "wa_problem", "");
  return sent;
}

/** Any school phone that is open wakes the line, at most once a minute for the whole platform. The daily jobs hang on it too. */
export async function waTick(userId: string, schoolId: string) {
  const { sql } = await staffOf(userId, schoolId);
  const mine = await sql<{ name: string }>`
    insert into platform_settings (name, value) values (${"wa_tick"}, ${"1"}) on conflict (name) do update set updated_at = now()
    where platform_settings.updated_at < now() - interval '60 seconds' returning name
  `;
  if (mine[0]) afterwards(async () => { await dailyJobs(sql, new Date()); await drain(sql); });
  return { ok: true as const };
}

function sameSecret(given: string, wanted: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(wanted);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Vercel's own clock, three times a day, for a day when nobody opens the app. */
export async function waCron(authorization: string) {
  const secret = env("CRON_SECRET");
  if (!secret) return { status: 503, error: "CRON_SECRET is not set." };
  if (!sameSecret(authorization, `Bearer ${secret}`)) return { status: 401, error: "Unauthorized" };
  const sql = await getSql();
  await dailyJobs(sql, new Date());
  return { status: 200, sent: await drain(sql) };
}

/* ---------- What Meta tells us ---------- */

export async function waHello(url: URL) {
  const wanted = await setting(await getSql(), "wa_verify");
  const given = url.searchParams.get("hub.verify_token") ?? "";
  if (url.searchParams.get("hub.mode") !== "subscribe" || !wanted || !sameSecret(given, wanted)) return new Response("Forbidden", { status: 403 });
  await put(await getSql(), "wa_hook_at", new Date().toISOString());
  return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200, headers: { "content-type": "text/plain" } });
}

type Hook = { entry?: { changes?: { field?: string; value?: {
  metadata?: { phone_number_id?: string };
  statuses?: { id?: string; status?: string; errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[] }[];
  messages?: { from?: string; type?: string; text?: { body?: string } }[];
  message_template_name?: string; message_template_language?: string; event?: string; reason?: string;
} }[] }[] };

/** Every call is checked with the app secret. Without it anyone could mark messages read or stop a parent's messages. */
export async function waHook(raw: string, signature: string) {
  const sql = await getSql();
  const keys = await serviceKeys(sql);
  if (!keys.WHATSAPP_APP_SECRET) return new Response("Not set up", { status: 503 });
  if (!sameSecret(signature, `sha256=${createHmac("sha256", keys.WHATSAPP_APP_SECRET).update(raw, "utf8").digest("hex")}`)) return new Response("Forbidden", { status: 403 });
  let body: Hook;
  try { body = JSON.parse(raw) as Hook; } catch { return new Response("Bad request", { status: 400 }); }
  for (const change of (body.entry ?? []).flatMap((row) => row.changes ?? [])) {
    const value = change.value ?? {};
    if (change.field === "message_template_status_update") {
      const status = text(value.event, 20).toUpperCase();
      await sql`update wa_templates set status = ${status}, reason = ${text(value.reason, 160)}, checked_at = now() where name = ${text(value.message_template_name, 80)} and lang = ${text(value.message_template_language, 8)}`;
      continue;
    }
    if (change.field !== "messages" || (value.metadata?.phone_number_id && value.metadata.phone_number_id !== keys.WHATSAPP_PHONE_ID)) continue;
    for (const report of value.statuses ?? []) await reported(sql, String(report.id ?? ""), String(report.status ?? ""), report.errors?.[0]);
    for (const note of value.messages ?? []) await answered(sql, keys, tenDigits(note.from), note.type === "text" ? text(note.text?.body, 400) : "");
  }
  await put(sql, "wa_hook_at", new Date().toISOString());
  return new Response("ok", { status: 200 });
}

async function reported(sql: Sql, wamid: string, status: string, error?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }) {
  const row = wamid ? (await sql<Row>`select id, school_id, status, paise, ((accepted_at at time zone 'Asia/Kolkata')::date)::text as on_day from wa_messages where wamid = ${wamid}`)[0] : undefined;
  if (!row || !waMoves(String(row.status), status)) return;
  const moved = await sql`
    update wa_messages set status = ${status}, detail = ${status === "failed" ? text(error?.error_data?.details || error?.title || error?.message || "WhatsApp could not deliver it.", 200) : ""}, updated_at = now()
    where id = ${String(row.id)} and status = ${String(row.status)} returning id
  `;
  if (!moved[0] || status !== "failed") return;
  // Meta charges for what it delivers. What did not reach the parent comes off the school's bill.
  await bill(sql, String(row.school_id), String(row.on_day), count(row.paise), -1);
  if (waRefusal(400, Number(error?.code ?? 0)) === "stop") await put(sql, "wa_problem", text(error?.error_data?.details || error?.title, 200));
}

async function answered(sql: Sql, keys: Awaited<ReturnType<typeof serviceKeys>>, phone: string, message: string) {
  if (!phone) return;
  const wish = waWish(message);
  const say = (body: string) => send(keys, phone, { type: "text", text: { body } });
  if (wish === "stop") {
    await sql`insert into wa_optouts (phone, source) values (${phone}, ${"reply"}) on conflict (phone) do nothing`;
    await say("ठीक है। अब इस नंबर पर स्कूल के WhatsApp संदेश नहीं आएँगे। फिर से चाहिए तो START लिखें।\n\nDone. School messages will not come to this number on WhatsApp. To get them again, reply START.");
    return;
  }
  if (wish === "start") {
    await sql`delete from wa_optouts where phone = ${phone}`;
    await say("ठीक है। स्कूल के संदेश फिर से आएँगे। बंद करने के लिए STOP लिखें।\n\nDone. School messages will come again. To stop them, reply STOP.");
    return;
  }
  // One short answer a day, only to a number this app has written to.
  const known = await sql`select 1 as ok from wa_messages where phone = ${phone} limit 1`;
  if (!known[0]) return;
  const first = await sql`
    insert into platform_settings (name, value) values (${`wa_said_${phone}`}, ${"1"}) on conflict (name) do update set updated_at = now()
    where platform_settings.updated_at < now() - interval '24 hours' returning name
  `;
  if (first[0]) await say("यह नंबर सिर्फ़ संदेश भेजता है, यहाँ लिखा हुआ स्कूल तक नहीं पहुँचता। कृपया स्कूल के ऐप में लिखें या दफ़्तर में फ़ोन करें।\n\nThis number only sends updates. The school does not see replies here. Please write in the school app or call the office.");
}

/* ---------- The platform owner's setup ---------- */

async function graph<T>(sql: Sql, path: string, init: { method?: string; body?: object } = {}): Promise<T> {
  const keys = await serviceKeys(sql);
  if (!keys.WHATSAPP_TOKEN) throw new Error("Save the WhatsApp access token first.");
  const reply = await fetch(path.startsWith("https://") ? path : `${GRAPH}/${path}`, {
    method: init.method ?? "GET", headers: { authorization: `Bearer ${keys.WHATSAPP_TOKEN}`, "content-type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined, signal: AbortSignal.timeout(20000),
  }).catch(() => null);
  if (!reply) throw new Error("WhatsApp could not be reached. Try again in a minute.");
  const body = (await reply.json().catch(() => null)) as (T & { error?: { message?: string; error_user_msg?: string } }) | null;
  if (!reply.ok || !body) throw new Error(`Meta said: ${text(body?.error?.error_user_msg || body?.error?.message || reply.status, 200)}`);
  return body;
}

async function businessId(sql: Sql) {
  const id = (await serviceKeys(sql)).WHATSAPP_BUSINESS_ID;
  if (!/^\d{6,25}$/.test(id)) throw new Error("Save the WhatsApp Business Account ID first. It has only digits.");
  return id;
}

export async function waOwner(userId: string) {
  const sql = await superAdmin(userId);
  let verify = await setting(sql, "wa_verify");
  if (!verify) {
    await sql`insert into platform_settings (name, value) values (${"wa_verify"}, ${crypto.randomUUID().replaceAll("-", "")}) on conflict (name) do nothing`;
    verify = await setting(sql, "wa_verify");
  }
  const known = new Map((await sql<Row>`select * from wa_templates`).map((row) => [`${row.kind}:${row.lang}`, row]));
  const today = (await sql<Row>`
    select count(*) filter (where accepted_at > now() - interval '24 hours')::int as sent, count(distinct phone) filter (where accepted_at > now() - interval '24 hours')::int as phones,
      count(*) filter (where status = ${"queued"})::int as waiting, count(*) filter (where status = ${"failed"} and updated_at > now() - interval '24 hours')::int as failed from wa_messages
  `)[0]!;
  const schools = await sql<Row>`
    select s.id, coalesce(nullif(s.app_display_name, ''), s.name) as name, w.enabled,
      (select count(*) from wa_messages m where m.school_id = s.id and m.accepted_at > now() - interval '30 days' and m.status <> 'failed')::int as sent
    from wa_schools w join schools s on s.id = w.school_id order by w.enabled desc, name limit 200
  `;
  return {
    enabled: (await setting(sql, "wa_enabled")) === "on", limit: Number(await setting(sql, "wa_limit")) || 250,
    paise: count((await sql<Row>`select whatsapp_paise from voice_switch where id = ${"default"}`)[0]?.whatsapp_paise),
    verify, hookAt: await setting(sql, "wa_hook_at"), problem: await held(sql), cron: Boolean(env("CRON_SECRET")), origin: await siteAddress(sql),
    templates: WA_KINDS.flatMap((kind) => LANGS.map((lang) => {
      const row = known.get(`${kind}:${lang}`);
      return { kind, lang, status: row && row.name === WA[kind].name ? String(row.status) : "NONE", category: String(row?.category ?? ""), reason: String(row?.reason ?? "") };
    })),
    today: { sent: count(today.sent), phones: count(today.phones), waiting: count(today.waiting), failed: count(today.failed) },
    schools: schools.map((row) => ({ id: String(row.id), name: String(row.name), enabled: row.enabled === true, sent: count(row.sent) })),
  };
}

export async function saveWaOwner(userId: string, input: { enabled: boolean; limit: number; rupees: number; origin: string }) {
  const sql = await superAdmin(userId);
  if (!Number.isFinite(input.rupees) || input.rupees < 0 || input.rupees > 100) throw new Error("Rate must be from 0 to 100 rupees.");
  if (input.enabled) {
    const keys = await serviceKeys(sql);
    if (!keys.WHATSAPP_TOKEN || !keys.WHATSAPP_PHONE_ID) throw new Error("Save the WhatsApp token and phone number ID first.");
    const ready = await sql`select 1 as ok from wa_templates where status = ${"APPROVED"} limit 1`;
    if (!ready[0]) throw new Error("Meta has not approved any message yet. Check the messages, then switch on.");
  }
  await put(sql, "wa_enabled", input.enabled ? "on" : "off");
  await put(sql, "wa_limit", String(Math.max(1, Math.min(1_000_000, Math.round(input.limit) || 250))));
  if (input.origin.startsWith("https://")) await put(sql, "wa_origin", input.origin);
  await put(sql, "wa_problem", "");
  await sql`update voice_switch set whatsapp_paise = ${Math.round(input.rupees * 100)} where id = ${"default"}`;
  await log(sql, userId, null, "whatsapp.owner", input.enabled ? "on" : "off");
  if (input.enabled) afterwards(() => drain(sql));
  return { ok: true as const };
}

/** Reads every wording's state from Meta. Also run by the owner's button after sending them. */
export async function readTemplates(sql: Sql) {
  const id = await businessId(sql);
  let next: string | undefined = `${id}/message_templates?fields=name,language,status,category,rejected_reason&limit=200`;
  const found: { name: string; language: string; status: string; category: string; rejected_reason?: string }[] = [];
  for (let page = 0; next && page < 10; page += 1) {
    const got: { data?: typeof found; paging?: { next?: string } } = await graph(sql, next);
    found.push(...(got.data ?? []));
    next = got.paging?.next?.startsWith("https://graph.facebook.com/") ? got.paging.next : undefined;
  }
  for (const kind of WA_KINDS) for (const lang of LANGS) {
    const row = found.find((item) => item.name === WA[kind].name && item.language === lang);
    if (!row) { await sql`delete from wa_templates where kind = ${kind} and lang = ${lang}`; continue; }
    const reason = row.rejected_reason && row.rejected_reason !== "NONE" ? text(row.rejected_reason, 160) : "";
    await sql`
      insert into wa_templates (kind, lang, name, status, category, reason) values (${kind}, ${lang}, ${row.name}, ${text(row.status, 20).toUpperCase()}, ${text(row.category, 20).toUpperCase()}, ${reason})
      on conflict (kind, lang) do update set name = excluded.name, status = excluded.status, category = excluded.category, reason = excluded.reason, checked_at = now()
    `;
  }
}

export async function checkTemplates(userId: string) {
  const sql = await superAdmin(userId);
  await readTemplates(sql);
  return { ok: true as const };
}

/** Asks Meta for every wording it does not have yet. A wording that is there already is left alone. */
export async function askTemplates(userId: string) {
  const sql = await superAdmin(userId);
  const id = await businessId(sql);
  await readTemplates(sql);
  const have = new Set((await sql<Row>`select kind, lang from wa_templates`).map((row) => `${row.kind}:${row.lang}`));
  let asked = 0;
  let refused = "";
  for (const kind of WA_KINDS) for (const lang of LANGS) {
    if (have.has(`${kind}:${lang}`)) continue;
    try {
      const made = await graph<{ status?: string; category?: string }>(sql, `${id}/message_templates`, { method: "POST", body: waTemplate(kind, lang) });
      await sql`
        insert into wa_templates (kind, lang, name, status, category) values (${kind}, ${lang}, ${WA[kind].name}, ${text(made.status, 20).toUpperCase() || "PENDING"}, ${text(made.category, 20).toUpperCase()})
        on conflict (kind, lang) do update set name = excluded.name, status = excluded.status, category = excluded.category, reason = '', checked_at = now()
      `;
      asked += 1;
    } catch (error) {
      refused = error instanceof Error ? error.message : "";
      if (!asked) throw error;
    }
  }
  // The app must be listening to this account for delivery reports to arrive.
  await graph(sql, `${id}/subscribed_apps`, { method: "POST" }).catch(() => undefined);
  await log(sql, userId, null, "whatsapp.templates", `${asked} asked`);
  return { asked, refused };
}

/** One real message, made of sample words, to a number the owner types. */
export async function waTest(userId: string, input: { phone: string; lang: WaLang }) {
  const sql = await superAdmin(userId);
  const phone = tenDigits(input.phone);
  if (!phone) throw new Error("Enter a 10-digit mobile number.");
  const keys = await serviceKeys(sql);
  if (!keys.WHATSAPP_TOKEN || !keys.WHATSAPP_PHONE_ID) throw new Error("Save the WhatsApp token and phone number ID first.");
  const rows = await sql<Row>`select kind, lang from wa_templates where status = ${"APPROVED"} order by (lang = ${input.lang}) desc, (kind = ${"notice"}) desc limit 1`;
  const row = rows[0];
  const answer = row && isKind(row.kind)
    ? await send(keys, phone, { type: "template", template: { name: WA[row.kind].name, language: { code: String(row.lang) }, components: [{ type: "body", parameters: WA[row.kind][row.lang as WaLang].sample.map((value) => ({ type: "text", text: waValue(value, 200) })) }] } })
    // Every new account has Meta's own hello message, so the number can be tried before approval.
    : await send(keys, phone, { type: "template", template: { name: "hello_world", language: { code: "en_US" } } });
  if (!answer.ok) throw new Error(`Meta said: ${answer.reason}`);
  await put(sql, "wa_problem", "");
  await log(sql, userId, null, "whatsapp.test", phone.slice(-4));
  return { ok: true as const, tail: phone.slice(-4) };
}

/* ---------- The school office ---------- */

export async function waSchool(userId: string, schoolId: string) {
  const { sql, school } = await officeOf(userId, schoolId);
  const mine = (await sql<Row>`select enabled, lang, off_kinds, consent_at from wa_schools where school_id = ${schoolId}`)[0];
  const approved = new Set((await sql<Row>`select distinct kind from wa_templates where status = ${"APPROVED"}`).map((row) => String(row.kind)));
  const today = indiaDay(new Date());
  const tally = (await sql.query<Row>(
    `select count(*) filter (where status in ('sent','delivered','read'))::int as sent, count(*) filter (where status in ('delivered','read'))::int as reached, count(*) filter (where status = 'read')::int as read,
       count(*) filter (where status = 'failed')::int as failed, (select count(*) from wa_messages where school_id = $1 and status in ('queued','sending'))::int as waiting
     from wa_messages where school_id = $1 and (created_at at time zone 'Asia/Kolkata')::date = $2::date`, [schoolId, today],
  ))[0]!;
  const phones = await sql<Row>`select name, class_label, guardian_phone from learners where school_id = ${schoolId} order by class_label, name`;
  const stopped = new Set((await sql<{ phone: string }>`select phone from wa_optouts`).map((row) => row.phone));
  const list = await sql<Row>`
    select m.id, m.kind, m.lang, m.params, m.status, m.detail, m.phone, m.created_at::text as at, l.name from wa_messages m left join learners l on l.id = m.learner_id
    where m.school_id = ${schoolId} order by m.created_at desc, m.id limit 80
  `;
  const missing = phones.filter((row) => !tenDigits(row.guardian_phone));
  return {
    demo: isDemo(school), platform: (await setting(sql, "wa_enabled")) === "on" && !(await offFeatures(sql, schoolId)).includes("whatsapp"), held: Boolean(await held(sql)),
    enabled: mine?.enabled === true, lang: (mine?.lang === "en" ? "en" : "hi") as WaLang, off: String(mine?.off_kinds ?? "").split(",").filter(Boolean), agreed: Boolean(mine?.consent_at),
    paise: count((await sql<Row>`select whatsapp_paise from voice_switch where id = ${"default"}`)[0]?.whatsapp_paise),
    ready: WA_KINDS.filter((kind) => approved.has(kind)) as string[],
    today: { sent: count(tally.sent), reached: count(tally.reached), read: count(tally.read), failed: count(tally.failed), waiting: count(tally.waiting) },
    children: phones.length, missing: missing.slice(0, 30).map((row) => ({ name: String(row.name), classLabel: String(row.class_label) })), missingCount: missing.length,
    stopped: phones.filter((row) => stopped.has(tenDigits(row.guardian_phone))).length,
    list: list.filter((row) => isKind(row.kind)).map((row) => ({
      id: String(row.id), kind: row.kind as WaKind, name: String(row.name ?? ""), tail: String(row.phone).slice(-4), status: String(row.status), detail: row.status === "queued" && !String(row.detail).startsWith("Meta's limit") ? "" : String(row.detail), at: String(row.at),
      body: waText(row.kind as WaKind, row.lang as WaLang, row.params as string[]),
    })),
  };
}

export async function saveWaSchool(userId: string, input: { schoolId: string; enabled: boolean; lang: WaLang; off: string[]; agreed: boolean }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true, feature: "whatsapp" });
  if (input.enabled && isDemo(school)) throw new Error("This is a demo school. Its phone numbers are made up, so WhatsApp stays off here.");
  if (input.enabled && !input.agreed) throw new Error("Confirm that the parents have agreed to WhatsApp messages.");
  const off = input.off.filter(isKind).join(",");
  await sql`
    insert into wa_schools (school_id, enabled, lang, off_kinds, consent_by, consent_at) values (${input.schoolId}, ${input.enabled}, ${input.lang}, ${off}, ${input.agreed ? userId : ""}, ${input.agreed ? new Date().toISOString() : null})
    on conflict (school_id) do update set enabled = excluded.enabled, lang = excluded.lang, off_kinds = excluded.off_kinds, updated_at = now(),
      consent_by = case when wa_schools.consent_at is null then excluded.consent_by else wa_schools.consent_by end, consent_at = coalesce(wa_schools.consent_at, excluded.consent_at)
  `;
  await log(sql, userId, input.schoolId, "whatsapp.school", input.enabled ? "on" : "off");
  return { ok: true as const };
}

/** Puts one failed message back in the line. A stopped or sent one cannot be sent again. */
export async function waAgain(userId: string, input: { schoolId: string; id: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true, feature: "whatsapp" });
  const row = await sql`
    update wa_messages set status = ${"queued"}, tries = 0, detail = ${""}, wamid = null, next_at = now(), expires_at = greatest(expires_at, now() + interval '2 hours'), updated_at = now()
    where id = ${input.id} and school_id = ${input.schoolId} and status = ${"failed"} returning id
  `;
  if (!row[0]) throw new Error("Only a message that failed can be sent again.");
  await drain(sql);
  return { ok: true as const };
}

/* ---------- The parent's own switch ---------- */

export async function waFamily(userId: string, want?: boolean) {
  const child = await childOf(userId);
  if (child.role !== "parent") throw new Error("Open the parent login.");
  const phone = tenDigits(child.learner.guardian_phone);
  if (want === false && phone) await child.sql`insert into wa_optouts (phone, source) values (${phone}, ${"app"}) on conflict (phone) do nothing`;
  if (want === true && phone) await child.sql`delete from wa_optouts where phone = ${phone}`;
  const school = await child.sql`select 1 as ok from wa_schools where school_id = ${child.schoolId} and enabled = true`;
  const stopped = phone ? await child.sql`select 1 as ok from wa_optouts where phone = ${phone}` : [];
  return { school: Boolean(school[0]), tail: phone.slice(-4), on: Boolean(phone) && !stopped[0] };
}

/** The older box under “Results and duty”: the office writes to a number. Only a parent of this school can be written to. */
export async function waToNumber(userId: string, input: { schoolId: string; phone: string; body: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true, feature: "whatsapp" });
  const phone = tenDigits(input.phone);
  if (!phone) return { status: "no_phone" as const };
  const keys = await serviceKeys(sql);
  const on = await sql`select 1 as ok from wa_schools where school_id = ${input.schoolId} and enabled = true`;
  if (!keys.WHATSAPP_TOKEN || !keys.WHATSAPP_PHONE_ID || !on[0]) return { status: "not_configured" as const };
  const child = (await sql<Row>`select id, guardian_phone from learners where school_id = ${input.schoolId} and right(regexp_replace(guardian_phone, '[^0-9]', '', 'g'), 10) = ${phone} limit 1`)[0];
  if (!child) throw new Error("This mobile is not written for any child of this school.");
  const id = crypto.randomUUID();
  const made = await line(sql, input.schoolId, "message", { who: { learnerId: String(child.id) }, ref: id, key: () => id, values: (row) => [waValue(row.name), waValue(input.body, 400)] });
  if (!made) return { status: "failed" as const };
  await drain(sql);
  const now = (await sql<Row>`select status from wa_messages where ref = ${id}`)[0]?.status;
  return { status: now === "sent" ? ("sent" as const) : now === "queued" ? ("waiting" as const) : ("failed" as const) };
}

/** One paid receipt, now. True when the new line can carry it. */
export async function waReceiptNow(sql: Sql, schoolId: string, invoiceId: string): Promise<"" | "sent" | "waiting"> {
  const before = (await sql<Row>`select id, status from wa_messages where school_id = ${schoolId} and dedupe = ${`receipt:${invoiceId}`}`)[0];
  if (before && ["sent", "delivered", "read"].includes(String(before.status))) throw new Error("WhatsApp already took this receipt.");
  if (before) await sql`delete from wa_messages where id = ${String(before.id)}`;
  if (!(await waReceipt(schoolId, invoiceId))) return "";
  await drain(sql);
  const now = (await sql<Row>`select status, detail from wa_messages where school_id = ${schoolId} and dedupe = ${`receipt:${invoiceId}`}`)[0];
  if (now?.status === "failed") throw new Error(`WhatsApp did not accept it. ${now.detail}`);
  return now?.status === "queued" || now?.status === "sending" ? "waiting" : "sent";
}
