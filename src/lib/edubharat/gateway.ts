import type { Sql } from "@/lib/db";
import { AI_DAILY_CAP } from "./domain";
import { decryptSecret } from "./crypto";
import { attendanceCode, readAttendanceCode } from "./qr";

export { attendanceCode, readAttendanceCode };

export const SCHOOL_AI_CAP = 200;

type ChatPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type GatewayMessage = {
  role: "system" | "user" | "assistant";
  content: string | ChatPart[];
};

export type Route = {
  providerName: string;
  baseUrl: string;
  apiKey: string;
  model: string;
};

const DEFAULTS: Record<string, string> = {
  smart_teacher:
    "You are Edu Bharat AI Teacher for a school student in India. Class {{classLabel}}. Stream {{stream}}. Reply in {{lang}}. Stay age-appropriate. Do not invent board dates, cut-offs, or citations. If this is homework, give a hint and a worked explanation, not only the final answer.",
  vision_scan:
    "You read a school admission form or a handwritten village register. Return JSON only, no markdown: {\"rows\":[{\"name\":\"\",\"fatherName\":\"\",\"motherName\":\"\",\"dob\":\"\",\"gender\":\"\",\"classLabel\":\"\",\"address\":\"\",\"phone\":\"\",\"previousSchool\":\"\"}]}. One object per student row you can actually see. Use an empty string when a field is unreadable. Do not invent names.",
};

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? "");
}

async function promptFor(sql: Sql, schoolId: string | null, key: string, vars: Record<string, string>) {
  const rows = await sql<{ template_text: string; school_id: string | null }>`
    select template_text, school_id from ai_prompts
    where prompt_key = ${key} and is_active = true
      and (school_id = ${schoolId} or school_id is null)
    order by (school_id is null), version desc
    limit 1
  `;
  const template = rows[0]?.template_text || DEFAULTS[key] || DEFAULTS.smart_teacher;
  return fill(template, vars);
}

export async function routesFor(sql: Sql, schoolId: string | null, alias: string): Promise<Route[]> {
  const rows = await sql<{
    provider_name: string;
    key_ciphertext: string;
    base_url: string;
    model_name: string;
    priority: number;
  }>`
    select p.provider_name, p.key_ciphertext, p.base_url, m.model_name, m.priority
    from ai_models m
    join ai_providers p on p.id = m.provider_id
    where m.alias = ${alias} and m.is_active = true and p.is_active = true
      and (p.school_id = ${schoolId} or p.school_id is null)
    order by case when p.school_id = ${schoolId} then 0 else 1 end, m.priority, p.priority
  `;
  const routes: Route[] = [];
  for (const row of rows) {
    if (!row.key_ciphertext) continue;
    try {
      routes.push({
        providerName: row.provider_name,
        baseUrl: row.base_url.replace(/\/$/, ""),
        apiKey: decryptSecret(row.key_ciphertext),
        model: row.model_name,
      });
    } catch {
      // A saved key that cannot be decrypted is skipped, not sent to the browser.
    }
  }
  const seen = new Set(routes.map((route) => route.baseUrl));
  const extras: Route[] = [];
  if (process.env.GEMINI_API_KEY) {
    extras.push({
      providerName: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash",
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    extras.push({
      providerName: "openrouter",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL?.trim() || "google/gemini-2.0-flash-exp:free",
    });
  }
  if (process.env.XAI_API_KEY) {
    extras.push({
      providerName: "xai",
      baseUrl: "https://api.x.ai/v1",
      apiKey: process.env.XAI_API_KEY,
      model: "grok-4.5",
    });
  }
  for (const extra of extras) {
    if (seen.has(extra.baseUrl)) continue;
    routes.push(extra);
    seen.add(extra.baseUrl);
  }
  return routes;
}

export function openAiBody(route: Route, messages: GatewayMessage[], maxTokens: number) {
  return {
    url: `${route.baseUrl}/chat/completions`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${route.apiKey}`,
    },
    body: { model: route.model, temperature: 0.2, max_tokens: maxTokens, messages },
  };
}

export function anthropicBody(route: Route, messages: GatewayMessage[], maxTokens: number) {
  const system = messages.filter((message) => message.role === "system").map((message) => String(message.content)).join("\n");
  const rest = messages.filter((message) => message.role !== "system").map((message) => {
    if (typeof message.content === "string") return { role: message.role, content: message.content };
    const content = message.content.map((part) => {
      if (part.type === "text") return { type: "text", text: part.text };
      const url = part.image_url.url;
      const match = url.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
      if (!match) return { type: "text", text: "Image omitted" };
      return { type: "image", source: { type: "base64", media_type: match[1], data: match[2] } };
    });
    return { role: message.role, content };
  });
  return {
    url: `${route.baseUrl}/v1/messages`,
    headers: {
      "Content-Type": "application/json",
      "x-api-key": route.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: { model: route.model, max_tokens: maxTokens, system, messages: rest },
  };
}

export function readText(providerName: string, payload: unknown): { text: string; tokens: number } {
  const body = payload as {
    choices?: { message?: { content?: string } }[];
    content?: { text?: string }[];
    usage?: { total_tokens?: number; input_tokens?: number; output_tokens?: number };
  };
  if (providerName === "anthropic") {
    const text = body.content?.map((part) => part.text ?? "").join("\n").trim() ?? "";
    const tokens = (body.usage?.input_tokens ?? 0) + (body.usage?.output_tokens ?? 0);
    return { text, tokens };
  }
  return {
    text: body.choices?.[0]?.message?.content?.trim() ?? "",
    tokens: body.usage?.total_tokens ?? 0,
  };
}

export async function completeChat(
  sql: Sql,
  input: {
    userId: string;
    schoolId: string | null;
    alias: string;
    purpose: string;
    messages: GatewayMessage[];
    vars?: Record<string, string>;
    maxTokens?: number;
    /** Replaces the saved prompt for this one job. */
    system?: string;
    timeoutMs?: number;
  },
): Promise<{ ok: true; text: string; model: string } | { ok: false; error: string }> {
  const { aiLimits, offFeatures } = await import("./secrets.server");
  const limits = await aiLimits(sql, AI_DAILY_CAP, SCHOOL_AI_CAP);
  if (!limits.enabled) return { ok: false, error: "AI is switched off by Edu Bharat for now." };
  if (input.schoolId && (await offFeatures(sql, input.schoolId)).includes("ai")) return { ok: false, error: "AI is switched off for this school." };
  const usedUser = await sql<{ n: number }>`
    select count(*)::int as n from ai_usage_logs
    where user_id = ${input.userId} and created_at::date = current_date
  `;
  if (Number(usedUser[0]?.n ?? 0) >= limits.user) {
    return { ok: false, error: "Daily AI limit reached. It resets tomorrow." };
  }
  if (input.schoolId) {
    const usedSchool = await sql<{ n: number }>`
      select count(*)::int as n from ai_usage_logs
      where school_id = ${input.schoolId} and created_at::date = current_date
    `;
    if (Number(usedSchool[0]?.n ?? 0) >= limits.school) {
      return { ok: false, error: "This school has reached today's AI limit." };
    }
  }
  const system = input.system ?? await promptFor(sql, input.schoolId, input.alias, input.vars ?? {});
  const messages: GatewayMessage[] = [{ role: "system", content: system }, ...input.messages.filter((message) => message.role !== "system")];
  const routes = await routesFor(sql, input.schoolId, input.alias);
  if (!routes.length) return { ok: false, error: "AI is not available in this environment yet." };
  let lastError = "AI did not answer.";
  for (const route of routes.slice(0, 4)) {
    const spec = route.providerName === "anthropic" ? anthropicBody(route, messages, input.maxTokens ?? 700) : openAiBody(route, messages, input.maxTokens ?? 700);
    let response: Response;
    try {
      response = await fetch(spec.url, {
        method: "POST",
        signal: AbortSignal.timeout(input.timeoutMs ?? 20000),
        headers: spec.headers,
        body: JSON.stringify(spec.body),
      });
    } catch {
      lastError = `${route.providerName} could not be reached.`;
      continue;
    }
    if (!response.ok) {
      lastError = `${route.providerName} returned ${response.status}.`;
      continue;
    }
    const payload = await response.json();
    const { text, tokens } = readText(route.providerName, payload);
    if (!text) {
      lastError = `${route.providerName} returned no text.`;
      continue;
    }
    await sql`
      insert into ai_usage_logs (id, school_id, user_id, model_used, tokens, purpose)
      values (${crypto.randomUUID()}, ${input.schoolId}, ${input.userId}, ${route.model}, ${tokens}, ${input.purpose})
    `;
    await sql`insert into ai_logs (id, user_id) values (${crypto.randomUUID()}, ${input.userId})`;
    return { ok: true, text, model: route.model };
  }
  return { ok: false, error: lastError };
}
