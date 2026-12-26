import "@tanstack/react-start/server-only";
import type { Sql } from "@/lib/db";
import { decryptSecret } from "./crypto";

/** Keys the super admin can change from the app. A key saved in the app wins over the one set on the host. */
export const SERVICE_KEYS = [
  "FAST2SMS_API_KEY",
  "FAST2SMS_SENDER_ID",
  "FAST2SMS_TEMPLATE_ID",
  "WHATSAPP_TOKEN",
  "WHATSAPP_PHONE_ID",
  "WHATSAPP_BUSINESS_ID",
  "WHATSAPP_APP_SECRET",
  "WHATSAPP_RECEIPT_TEMPLATE",
  "WHATSAPP_TEMPLATE_LANG",
  "SOCIAL_APP_ID",
  "SOCIAL_APP_SECRET",
  "SOCIAL_LOGIN_CONFIG",
] as const;
export type ServiceKey = (typeof SERVICE_KEYS)[number];

export async function serviceKeys(sql: Sql): Promise<Record<ServiceKey, string>> {
  const rows = await sql<{ name: string; ciphertext: string }>`select name, ciphertext from platform_secrets`;
  const saved = new Map(rows.map((row) => [row.name, row.ciphertext]));
  const out = {} as Record<ServiceKey, string>;
  for (const name of SERVICE_KEYS) {
    out[name] = process.env[name]?.trim() || "";
    const packed = saved.get(name);
    if (!packed) continue;
    try {
      out[name] = decryptSecret(packed);
    } catch {
      // The host secret changed, so this key cannot be read. The host's own value stays in use.
    }
  }
  return out;
}

export async function setting(sql: Sql, name: string): Promise<string> {
  return (await sql<{ value: string }>`select value from platform_settings where name = ${name}`)[0]?.value ?? "";
}

export type AiLimits = { enabled: boolean; user: number; school: number };

export async function aiLimits(sql: Sql, userDefault: number, schoolDefault: number): Promise<AiLimits> {
  const rows = await sql<{ name: string; value: string }>`
    select name, value from platform_settings where name in (${"ai_enabled"}, ${"ai_user_cap"}, ${"ai_school_cap"})
  `;
  const read = (name: string) => rows.find((row) => row.name === name)?.value;
  return {
    enabled: read("ai_enabled") !== "off",
    user: Number(read("ai_user_cap")) || userDefault,
    school: Number(read("ai_school_cap")) || schoolDefault,
  };
}

/** Features a super admin can switch off for one school. A feature with no row is on. */
export async function offFeatures(sql: Sql, schoolId: string): Promise<string[]> {
  const rows = await sql<{ feature: string }>`select feature from school_features where school_id = ${schoolId} and enabled = false`;
  return rows.map((row) => row.feature);
}
