import "@tanstack/react-start/server-only";
import { randomBytes } from "node:crypto";
import type { Sql } from "@/lib/db";

export function tempPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = randomBytes(12);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

/** Creates an email-and-password account. The plain password is never stored. */
export async function createCredentialUser(
  sql: Sql,
  input: { name: string; email: string; password: string; role: string },
): Promise<{ userId: string; created: boolean }> {
  const email = input.email.trim().toLowerCase();
  const existing = await sql<{ id: string }>`select id from "user" where lower(email) = ${email}`;
  if (existing[0]) return { userId: existing[0].id, created: false };
  const { hashPassword } = await import("better-auth/crypto");
  const password = await hashPassword(input.password);
  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  await sql`
    insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
    values (${userId}, ${input.name}, ${email}, ${true}, ${now}, ${now})
  `;
  await sql`
    insert into "account" (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
    values (${crypto.randomUUID()}, ${userId}, ${"credential"}, ${userId}, ${password}, ${now}, ${now})
  `;
  await sql`
    insert into profiles (
      user_id, display_name, email, language, theme, active_role, is_platform_admin
    ) values (
      ${userId}, ${input.name}, ${email}, ${"en"}, ${"light"}, ${input.role}, ${false}
    )
    on conflict (user_id) do nothing
  `;
  return { userId, created: true };
}
