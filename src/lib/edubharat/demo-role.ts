import type { Sql } from "@/lib/db";

/** The one demo login owns the demo school and is also its teacher, parent, student and driver. This is the person it is being right now. */
export async function demoRole(sql: Sql, userId: string): Promise<"school" | "teacher" | "parent" | "student" | "driver"> {
  const role = String((await sql<{ active_role: string }>`select active_role from profiles where user_id = ${userId}`)[0]?.active_role ?? "");
  return role === "teacher" || role === "parent" || role === "student" || role === "driver" ? role : "school";
}
