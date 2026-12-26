import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { canStoreKeys, encryptSecret } from "./crypto";
import { digits, randomOrgCode, slugify } from "./org";
import { parseOrgCode } from "./org-code";

type Row = Record<string, unknown>;

const desks = ["student", "parent", "teacher", "office", "driver"] as const;

export async function assignOrg(sql: Awaited<ReturnType<typeof getSql>>, schoolId: string, name: string) {
  let orgCode = "";
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = randomOrgCode();
    const taken = await sql<{ id: string }>`select id from schools where org_code = ${candidate}`;
    if (!taken[0]) {
      orgCode = candidate;
      break;
    }
  }
  if (!orgCode) throw new Error("Could not assign an organization ID");
  let slug = slugify(name, schoolId);
  const clash = await sql<{ id: string }>`select id from schools where slug = ${slug} and id <> ${schoolId}`;
  if (clash[0]) slug = `${slug}-${schoolId.replace(/-/g, "").slice(0, 4)}`;
  await sql`
    update schools set org_code = ${orgCode}, slug = ${slug}, app_display_name = ${name}
    where id = ${schoolId}
  `;
  return { orgCode, slug };
}

async function isAdmin(sql: Awaited<ReturnType<typeof getSql>>, userId: string) {
  const rows = await sql<{ is_platform_admin: boolean }>`
    select is_platform_admin from profiles where user_id = ${userId}
  `;
  return Boolean(rows[0]?.is_platform_admin);
}

export const claimOrg = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { orgCode?: string; role?: string };
    const role = ["student", "parent", "teacher", "school", "platform", "driver"].includes(String(body?.role))
      ? String(body.role)
      : "";
    const lang = (input as { lang?: string })?.lang;
    return { orgCode: parseOrgCode(String(body?.orgCode ?? "")) || digits(String(body?.orgCode ?? ""), 6), role, lang: lang === "hi" || lang === "en" ? lang : null };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (!data.orgCode) {
      const admin = await isAdmin(sql, context.userId);
      if (admin) {
        await sql`update profiles set active_role = ${"platform"} where user_id = ${context.userId}`;
        return { ok: true as const, role: "platform" };
      }
      const [owned, membership] = await Promise.all([
        sql<{ id: string }>`select id from schools where owner_user_id = ${context.userId}`,
        sql<{ school_id: string; role: string }>`
          select school_id, role from memberships where user_id = ${context.userId}
        `,
      ]);
      const ids = new Set<string>([...owned.map((row) => row.id), ...membership.map((row) => row.school_id)]);
      if (ids.size > 1) throw new Error("Enter the 6-digit organization ID. This account is on more than one campus.");
      if (ids.size === 1) {
        const schoolId = [...ids][0];
        const roles = new Set(membership.filter((row) => row.school_id === schoolId).map((row) => row.role));
        if (owned.some((row) => row.id === schoolId)) roles.add("school");
        const role = ["school", "teacher", "parent", "student", "driver"].find((item) => roles.has(item)) ?? "school";
        await sql`
          update profiles set active_school_id = ${schoolId}, active_role = ${role} where user_id = ${context.userId}
        `;
        return { ok: true as const, role };
      }
      await sql`update profiles set active_role = ${"school"} where user_id = ${context.userId}`;
      return { ok: true as const, role: "school" };
    }
    const [school, owned, membership] = await Promise.all([
      sql<Row>`select id, is_live from schools where org_code = ${data.orgCode}`,
      sql`select id from schools where org_code = ${data.orgCode} and owner_user_id = ${context.userId}`,
      sql<{ role: string }>`select m.role from memberships m join schools s on s.id = m.school_id where s.org_code = ${data.orgCode} and m.user_id = ${context.userId}`,
    ]);
    if (!school[0] || school[0].is_live !== true) throw new Error("No live school found for this Organization ID.");
    const schoolId = String(school[0].id);
    const roles = new Set(membership.map((row) => row.role));
    if (owned[0]) roles.add("school");
    if (!roles.size) throw new Error("This account is not on that campus.");
    const order = ["school", "teacher", "parent", "student", "driver"];
    let role = order.find((item) => roles.has(item)) ?? "";
    if (data.role && (roles.has(data.role) || (data.role === "school" && owned[0]))) role = data.role;
    if (!role) throw new Error("This account is not on that campus.");
    await sql`
      update profiles set active_school_id = ${schoolId}, active_role = ${role}, language = coalesce(${data.lang}, language)
      where user_id = ${context.userId}
    `;
    return { ok: true as const, role };
  });

export const publicSchool = createServerFn({ method: "GET" })
  .validator((input: unknown) => ({ slug: String((input as { slug?: string })?.slug ?? "").slice(0, 80) }))
  .handler(async ({ data }) => {
    const sql = await getSql();
    const rows = await sql<Row>`
      select name, slug, org_code, app_display_name, primary_color, district, state_name, logo_url
      from schools where slug = ${data.slug}
    `;
    const row = rows[0];
    if (!row) throw new Error("School not found");
    const logo = String(row.logo_url ?? "");
    return {
      name: String(row.name),
      slug: String(row.slug),
      orgCode: String(row.org_code ?? ""),
      displayName: String(row.app_display_name || row.name),
      color: String(row.primary_color || "#145A41"),
      district: String(row.district),
      stateName: String(row.state_name),
      logoUrl: logo.startsWith("https://") ? logo : "",
    };
  });

export const requestPhoneOtp = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const body = input as { orgCode?: string; phone?: string };
    return { orgCode: digits(String(body?.orgCode ?? ""), 6), phone: digits(String(body?.phone ?? ""), 10) };
  })
  .handler(async ({ data }) => {
    if (data.orgCode.length !== 6) throw new Error("Enter the 6-digit organization ID.");
    if (data.phone.length < 10) throw new Error("Enter a 10-digit mobile number.");
    const sql = await getSql();
    const school = await sql<Row>`select id, whatsapp_enabled from schools where org_code = ${data.orgCode}`;
    if (!school[0]) throw new Error("That organization ID was not found.");
    const recent = await sql<{ n: number }>`
      select count(*)::int as n from phone_otp_codes
      where school_id = ${String(school[0].id)} and phone = ${data.phone}
        and created_at > now() - interval '15 minutes'
    `;
    if (Number(recent[0]?.n ?? 0) >= 3) throw new Error("Too many codes. Wait 15 minutes.");
    const provider = await sql<Row>`
      select id from platform_integrations
      where provider_type = ${"whatsapp"} and is_active = true
      limit 1
    `;
    if (!provider[0] || !school[0].whatsapp_enabled) {
      throw new Error("WhatsApp OTP is not connected yet. Ask the office for an invite code.");
    }
    throw new Error("WhatsApp is saved, but message delivery is not switched on in this build. Use an invite code.");
  });

export const saveWhatsapp = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { name?: string; token?: string; active?: boolean };
    return {
      name: String(body?.name ?? "WhatsApp").slice(0, 40),
      token: String(body?.token ?? "").trim().slice(0, 400),
      active: Boolean(body?.active),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (!(await isAdmin(sql, context.userId))) throw new Error("Only a platform admin can save this.");
    if (data.token && !canStoreKeys()) throw new Error("Set EDU_BHARAT_KEY_SECRET before saving a provider token.");
    const cipher = data.token ? encryptSecret(data.token) : "";
    const id = crypto.randomUUID();
    await sql`
      insert into platform_integrations (id, provider_type, provider_name, secret_cipher, is_active)
      values (${id}, ${"whatsapp"}, ${data.name}, ${cipher}, ${data.active})
    `;
    return { ok: true as const };
  });

export function isInstallDesk(value: string): value is (typeof desks)[number] {
  return (desks as readonly string[]).includes(value);
}
