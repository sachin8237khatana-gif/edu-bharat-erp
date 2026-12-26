import "@tanstack/react-start/server-only";
import { superAdmin, log, text, type Row } from "./access.server";
import { databasePlace, vercelCity } from "@/lib/db-region";
import { AI_DAILY_CAP } from "./domain";
import { canStoreKeys, decryptSecret, encryptSecret, keyHint } from "./crypto";
import { anthropicBody, openAiBody, readText, SCHOOL_AI_CAP, type Route } from "./gateway";
import { aiLimits, SERVICE_KEYS, serviceKeys, setting, type ServiceKey } from "./secrets.server";
import { FEATURES, type Feature } from "./power";

const NO_SECRET = "The host has no secret to lock a key with. Set EDU_BHARAT_KEY_SECRET on Vercel, then save again.";

export async function controlHome(userId: string) {
  const sql = await superAdmin(userId);
  const limits = await aiLimits(sql, AI_DAILY_CAP, SCHOOL_AI_CAP);
  const saved = await sql<Row>`select name, hint from platform_secrets`;
  const hints = new Map(saved.map((row) => [String(row.name), String(row.hint)]));
  const [providers, [today]] = await Promise.all([
    sql<Row>`
      select p.id, p.provider_name, p.key_hint, p.base_url, p.is_active, p.priority,
        (select m.model_name from ai_models m where m.provider_id = p.id order by (m.alias = ${"smart_teacher"}) desc, m.priority limit 1) as model
      from ai_providers p where p.school_id is null order by p.priority, p.created_at
    `,
    sql<Row>`
      select count(*)::int as calls, coalesce(sum(tokens), 0)::int as tokens from ai_usage_logs where created_at::date = current_date
    `,
  ]);
  return {
    canStore: canStoreKeys(),
    limits,
    ncertLinks: (await setting(sql, "ncert_links")) === "on",
    keys: SERVICE_KEYS.map((name) => ({ name, from: hints.has(name) ? "app" as const : process.env[name]?.trim() ? "host" as const : "none" as const, hint: hints.get(name) ?? "" })),
    hostAi: [["Gemini", "GEMINI_API_KEY"], ["OpenRouter", "OPENROUTER_API_KEY"], ["xAI", "XAI_API_KEY"]].filter(([, key]) => process.env[key!]).map(([name]) => name!),
    providers: providers.map((row) => ({
      id: String(row.id), name: String(row.provider_name), hint: String(row.key_hint), baseUrl: String(row.base_url),
      active: row.is_active === true, priority: Number(row.priority), model: String(row.model ?? ""),
    })),
    aiToday: { calls: Number(today?.calls ?? 0), tokens: Number(today?.tokens ?? 0) },
  };
}

export async function saveServiceKey(userId: string, name: string, value: string) {
  const sql = await superAdmin(userId);
  if (!SERVICE_KEYS.includes(name as ServiceKey)) throw new Error("That key is not one the app uses.");
  const plain = value.trim();
  if (!plain) {
    await sql`delete from platform_secrets where name = ${name}`;
    await log(sql, userId, null, "control.key", `${name} removed`);
    return { ok: true as const };
  }
  if (!canStoreKeys()) throw new Error(NO_SECRET);
  if (plain.length > 600 || /\s/.test(plain)) throw new Error("Paste the key alone, without spaces.");
  await sql`
    insert into platform_secrets (name, ciphertext, hint, updated_by) values (${name}, ${encryptSecret(plain)}, ${keyHint(plain)}, ${userId})
    on conflict (name) do update set ciphertext = excluded.ciphertext, hint = excluded.hint, updated_by = excluded.updated_by, updated_at = now()
  `;
  await log(sql, userId, null, "control.key", `${name} changed`);
  return { ok: true as const };
}

/** Asks the service who the key belongs to. It sends no message and places no call. */
export async function testService(userId: string, service: "fast2sms" | "whatsapp") {
  const sql = await superAdmin(userId);
  const keys = await serviceKeys(sql);
  try {
    if (service === "fast2sms") {
      if (!keys.FAST2SMS_API_KEY) return { ok: false, message: "No Fast2SMS key is saved." };
      const reply = await fetch("https://www.fast2sms.com/dev/wallet", { method: "POST", headers: { authorization: keys.FAST2SMS_API_KEY }, signal: AbortSignal.timeout(12000) });
      const body = (await reply.json().catch(() => null)) as { return?: boolean; wallet?: string | number } | null;
      return reply.ok && body?.return === true
        ? { ok: true, message: `Key works. Fast2SMS wallet: ₹${String(body.wallet ?? "0")}` }
        : { ok: false, message: `Fast2SMS refused this key (${reply.status}).` };
    }
    if (!keys.WHATSAPP_TOKEN || !keys.WHATSAPP_PHONE_ID) return { ok: false, message: "Save the WhatsApp token and phone number ID first." };
    const reply = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(keys.WHATSAPP_PHONE_ID)}?fields=display_phone_number,verified_name`, {
      headers: { authorization: `Bearer ${keys.WHATSAPP_TOKEN}` }, signal: AbortSignal.timeout(12000),
    });
    const body = (await reply.json().catch(() => null)) as { display_phone_number?: string; verified_name?: string } | null;
    return reply.ok && body?.display_phone_number
      ? { ok: true, message: `Key works. Messages go from ${body.display_phone_number}${body.verified_name ? `, ${body.verified_name}` : ""}.` }
      : { ok: false, message: `WhatsApp refused this key (${reply.status}).` };
  } catch {
    return { ok: false, message: "The service did not answer. Try again in a minute." };
  }
}

export async function saveLimits(userId: string, input: { enabled: boolean; user: number; school: number; ncertLinks: boolean }) {
  const sql = await superAdmin(userId);
  const rows: [string, string][] = [
    ["ai_enabled", input.enabled ? "on" : "off"],
    ["ai_user_cap", String(Math.max(1, Math.min(500, Math.round(input.user))))],
    ["ai_school_cap", String(Math.max(1, Math.min(20000, Math.round(input.school))))],
    ["ncert_links", input.ncertLinks ? "on" : "off"],
  ];
  for (const [name, value] of rows) {
    await sql`insert into platform_settings (name, value) values (${name}, ${value}) on conflict (name) do update set value = ${value}, updated_at = now()`;
  }
  await log(sql, userId, null, "control.limits", rows.map((row) => row.join("=")).join(" "));
  return { ok: true as const };
}

type ProviderInput = { id: string; name: string; baseUrl: string; apiKey: string; model: string; priority: number; active: boolean };

function baseOf(value: string) {
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error("The address must start with https://"); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("The address must start with https://");
  if (/^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(url.hostname) || !url.hostname.includes(".")) throw new Error("Use the AI company's own address.");
  return url.toString().replace(/\/$/, "").slice(0, 160);
}

export async function saveProvider(userId: string, input: ProviderInput) {
  const sql = await superAdmin(userId);
  const baseUrl = baseOf(input.baseUrl);
  const name = text(input.name, 40).toLowerCase() || "openai";
  const model = text(input.model, 100);
  if (!model) throw new Error("Choose or type a model name.");
  const priority = Math.max(1, Math.min(99, Math.round(input.priority) || 10));
  const key = input.apiKey.trim();
  let id = input.id;
  if (id) {
    const old = (await sql<Row>`select id, base_url from ai_providers where id = ${id} and school_id is null`)[0];
    if (!old) throw new Error("That AI company is no longer saved.");
    // A saved key never travels to a new address. Whoever changes the address must paste the key again.
    if (String(old.base_url) !== baseUrl && !key) throw new Error("The address changed. Paste the API key again.");
    await sql`update ai_providers set provider_name = ${name}, base_url = ${baseUrl}, priority = ${priority}, is_active = ${input.active} where id = ${id}`;
  }
  if (key || !id) {
    if (key.length < 8) throw new Error("Paste the API key.");
    if (!canStoreKeys()) throw new Error(NO_SECRET);
    if (id) await sql`update ai_providers set key_ciphertext = ${encryptSecret(key)}, key_hint = ${keyHint(key)} where id = ${id}`;
    else {
      id = crypto.randomUUID();
      await sql`
        insert into ai_providers (id, school_id, provider_name, key_ciphertext, key_hint, base_url, is_active, priority)
        values (${id}, ${null}, ${name}, ${encryptSecret(key)}, ${keyHint(key)}, ${baseUrl}, ${input.active}, ${priority})
      `;
    }
  }
  // One model answers both jobs: the AI teacher, and reading a photographed register.
  await sql`delete from ai_models where provider_id = ${id} and alias in (${"smart_teacher"}, ${"vision_scan"})`;
  for (const alias of ["smart_teacher", "vision_scan"]) {
    await sql`insert into ai_models (id, provider_id, model_name, alias, priority, is_active) values (${crypto.randomUUID()}, ${id}, ${model}, ${alias}, ${priority}, ${true})`;
  }
  await log(sql, userId, null, "control.ai", `${name} ${model} ${input.active ? "on" : "off"}${key ? ", key changed" : ""}`);
  return { ok: true as const, id };
}

export async function removeProvider(userId: string, id: string) {
  const sql = await superAdmin(userId);
  await sql`delete from ai_providers where id = ${id} and school_id is null`;
  await log(sql, userId, null, "control.ai", "provider removed");
  return { ok: true as const };
}

async function keyFor(userId: string, input: { id: string; baseUrl: string; apiKey: string }) {
  const sql = await superAdmin(userId);
  const baseUrl = baseOf(input.baseUrl);
  if (input.apiKey.trim()) return { baseUrl, key: input.apiKey.trim() };
  const row = (await sql<Row>`select key_ciphertext, base_url from ai_providers where id = ${input.id} and school_id is null`)[0];
  if (!row) throw new Error("Paste the API key first.");
  if (String(row.base_url) !== baseUrl) throw new Error("The address changed. Paste the API key again.");
  return { baseUrl, key: decryptSecret(String(row.key_ciphertext)) };
}

/** Asks the AI company which models this key can use, so nobody has to remember a model name. */
export async function listModels(userId: string, input: { id: string; name: string; baseUrl: string; apiKey: string }) {
  const { baseUrl, key } = await keyFor(userId, input);
  const claude = input.name.toLowerCase() === "anthropic";
  const reply = await fetch(claude ? `${baseUrl}/v1/models?limit=100` : `${baseUrl}/models`, {
    headers: claude ? { "x-api-key": key, "anthropic-version": "2023-06-01" } : { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  if (!reply) throw new Error("That address did not answer.");
  if (!reply.ok) throw new Error(`The AI company refused this key (${reply.status}).`);
  const body = (await reply.json().catch(() => null)) as { data?: { id?: string }[] } | null;
  return (body?.data ?? []).map((row) => String(row.id ?? "").replace(/^models\//, "")).filter(Boolean).sort().slice(0, 400);
}

export async function testProvider(userId: string, input: { id: string; name: string; baseUrl: string; apiKey: string; model: string }) {
  const { baseUrl, key } = await keyFor(userId, input);
  const route: Route = { providerName: input.name.toLowerCase(), baseUrl, apiKey: key, model: text(input.model, 100) };
  const ask = [{ role: "user" as const, content: "Reply with one short Hindi sentence that says you are ready to teach." }];
  const spec = route.providerName === "anthropic" ? anthropicBody(route, ask, 200) : openAiBody(route, ask, 200);
  const started = Date.now();
  try {
    const reply = await fetch(spec.url, { method: "POST", headers: spec.headers, body: JSON.stringify(spec.body), signal: AbortSignal.timeout(25000) });
    if (!reply.ok) return { ok: false, message: `Refused with ${reply.status}. ${reply.status === 401 || reply.status === 403 ? "The key is wrong or blocked." : reply.status === 404 ? "This model name is not on that account." : reply.status === 429 ? "The free limit or balance is over." : ""}`.trim() };
    const { text: said } = readText(route.providerName, await reply.json());
    return said ? { ok: true, message: `${((Date.now() - started) / 1000).toFixed(1)} s: ${said.slice(0, 160)}` } : { ok: false, message: "It answered with no text. Try another model." };
  } catch {
    return { ok: false, message: "No answer in 25 seconds." };
  }
}

export async function schoolControls(userId: string) {
  const sql = await superAdmin(userId);
  const [schools, off, plans] = await Promise.all([
    sql<Row>`
      select s.id, s.name, s.city, s.district, s.org_code, s.board_id, s.status, s.plan_id, s.student_cap, s.is_live, s.trial_ends_on::text as trial, s.academic_year,
        (select count(*)::int from learners l where l.school_id = s.id) as students,
        (select count(*)::int from staff t where t.school_id = s.id) as staff,
        (select count(*)::int from ai_usage_logs a where a.school_id = s.id and a.created_at > now() - interval '30 days') as ai_calls,
        (select max(m.day)::text from attendance_marks m where m.school_id = s.id) as last_day
      from schools s order by s.created_at desc limit 300
    `,
    sql<Row>`select school_id, feature from school_features where enabled = false`,
    sql<Row>`select id, name from plans order by price_inr`,
  ]);
  return {
    plans: plans.map((row) => ({ id: String(row.id), name: String(row.name) })),
    schools: schools.map((row) => ({
      id: String(row.id), name: String(row.name), city: String(row.city || row.district || ""), orgCode: String(row.org_code ?? ""), board: String(row.board_id), status: String(row.status),
      planId: String(row.plan_id), cap: Number(row.student_cap), live: row.is_live === true, trialEnds: String(row.trial ?? "").slice(0, 10), year: String(row.academic_year),
      students: Number(row.students), staff: Number(row.staff), aiCalls: Number(row.ai_calls), lastDay: String(row.last_day ?? "").slice(0, 10),
      off: off.filter((item) => item.school_id === row.id).map((item) => String(item.feature)),
    })),
  };
}

export async function saveSchoolControl(userId: string, input: { schoolId: string; board: string; status: string; planId: string; cap: number; trialEnds: string; off: string[] }) {
  const sql = await superAdmin(userId);
  const board = input.board.toLowerCase();
  if (!(await sql`select id from boards where id = ${board}`)[0]) throw new Error("Choose a board from the list.");
  if (!["active", "trial", "founding", "suspended"].includes(input.status)) throw new Error("Choose a status from the list.");
  if (!(await sql`select id from plans where id = ${input.planId}`)[0]) throw new Error("Choose a plan from the list.");
  if (input.status === "trial" && !/^\d{4}-\d{2}-\d{2}$/.test(input.trialEnds)) throw new Error("Pick the trial's last day.");
  const old = (await sql<Row>`select board_id from schools where id = ${input.schoolId}`)[0];
  if (!old) throw new Error("School not found.");
  await sql`
    update schools set board_id = ${board}, status = ${input.status}, plan_id = ${input.planId}, student_cap = ${Math.max(1, Math.min(20000, Math.round(input.cap) || 200))},
      trial_ends_on = ${input.trialEnds || null}
    where id = ${input.schoolId}
  `;
  // Lessons and books follow the school's board, so its children move with it.
  if (String(old.board_id) !== board) await sql`update learners set board_id = ${board} where school_id = ${input.schoolId}`;
  for (const feature of FEATURES) {
    const enabled = !input.off.includes(feature);
    await sql`
      insert into school_features (school_id, feature, enabled) values (${input.schoolId}, ${feature as Feature}, ${enabled})
      on conflict (school_id, feature) do update set enabled = ${enabled}
    `;
  }
  await log(sql, userId, input.schoolId, "control.school", `${board} ${input.status} off=${input.off.join(",") || "none"}`);
  return { ok: true as const };
}

export async function broadcast(userId: string, input: { title: string; body: string; audience: "office" | "all"; board: string }) {
  const sql = await superAdmin(userId);
  const title = text(input.title, 100);
  const body = text(input.body, 1000);
  if (title.length < 3 || body.length < 5) throw new Error("Write a title and the message.");
  const rows = await sql.query(
    `insert into notices (id, school_id, owner_user_id, title, body, audience, urgent)
     select gen_random_uuid()::text, s.id, s.owner_user_id, $1, $2, $3, false from schools s
     where s.status <> 'suspended' and ($4 = '' or lower(s.board_id) = $4) returning id`,
    [title, body, input.audience, input.board.toLowerCase()],
  );
  await log(sql, userId, null, "control.broadcast", `${rows.length} schools: ${title}`);
  return { ok: true as const, schools: rows.length };
}

/** How long one question to the database takes from here, and whether the server and the database are in the same place. */
export async function speedCheck(userId: string) {
  const sql = await superAdmin(userId);
  const times: number[] = [];
  for (let turn = 0; turn < 5; turn += 1) {
    const from = performance.now();
    await sql`select 1 as ok`;
    times.push(performance.now() - from);
  }
  const region = process.env.VERCEL_REGION ?? "";
  const place = databasePlace(process.env.DATABASE_URL);
  return { ms: Math.round(times.sort((a, b) => a - b)[2]!), server: region && vercelCity(region), database: place?.city ?? "", wanted: place && region && place.vercel !== region ? `${place.city} (${place.vercel})` : "" };
}
