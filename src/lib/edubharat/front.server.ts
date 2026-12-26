import "@tanstack/react-start/server-only";
import { createHash } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";
import { getSql } from "@/lib/db";
import { log, superAdmin, text, type Row } from "./access.server";
import { mobile, readFront, type FrontSettings } from "./front";
import { setting } from "./secrets.server";

/** The two photos the owner can put on the first page. Without them the app's own classroom photos show. */
const PHOTOS = ["school", "teacher"] as const;

/** Open to everyone: the contact numbers, prices and schools' words that the owner has written. */
export async function openFront() {
  const sql = await getSql();
  const photos = await sql<{ name: string; at: string }>`select name, extract(epoch from updated_at)::bigint::text as at from platform_settings where name in ('front_photo_school', 'front_photo_teacher') and value <> ''`;
  const link = (name: string) => { const row = photos.find((item) => item.name === `front_photo_${name}`); return row ? `/api/front-photo/${name}?v=${row.at}` : ""; };
  return { ...readFront(await setting(sql, "front_page")), photos: { school: link("school"), teacher: link("teacher") } };
}

export async function askDemo(input: { name: string; school: string; phone: string; city: string; students: string; message: string; website: string }) {
  // A person never sees this box, so only a machine fills it. It is told the same thing and nothing is saved.
  if (input.website) return { ok: true as const };
  const [name, school, phone] = [text(input.name, 80), text(input.school, 120), mobile(input.phone)];
  if (name.length < 2 || school.length < 2) throw new Error("Write your name and the school's name.");
  if (!phone) throw new Error("Write a 10-digit mobile number.");
  const sql = await getSql();
  const from = (getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for") ?? "local").split(",")[0]!.trim();
  const visitor = createHash("sha256").update(`demo:${process.env.BETTER_AUTH_SECRET ?? ""}:${from}`).digest("hex").slice(0, 24);
  const seen = (await sql<{ same: number; near: number }>`select count(*) filter (where phone = ${phone})::int as same, count(*) filter (where visitor = ${visitor})::int as near from demo_requests where created_at > now() - interval '1 day'`)[0]!;
  // The same school pressing twice gets the same good answer, and the owner gets one request.
  if (Number(seen.same) > 0) return { ok: true as const };
  if (Number(seen.near) >= 8) throw new Error("Too many requests from this internet connection today. Call or write to us instead.");
  await sql`insert into demo_requests (id, name, school_name, phone, city, students, message, visitor) values (${crypto.randomUUID()}, ${name}, ${school}, ${phone}, ${text(input.city, 80)}, ${text(input.students, 20)}, ${text(input.message, 600)}, ${visitor})`;
  const owners = await sql<{ user_id: string }>`
    insert into notifications (id, user_id, title, body) select gen_random_uuid()::text, user_id, ${"A school asked for a demo"}, ${`${school}, ${phone}`.slice(0, 180)} from profiles where is_platform_admin = true returning user_id`;
  const { sendPush } = await import("./push.server");
  await sendPush(owners.map((row) => row.user_id), "A school asked for a demo", school.slice(0, 160)).catch(() => undefined);
  return { ok: true as const };
}

export async function frontDesk(userId: string) {
  const sql = await superAdmin(userId);
  const rows = await sql<Row>`select id, name, school_name, phone, city, students, message, status, created_at::text as at from demo_requests order by (status = 'done'), created_at desc limit 100`;
  return {
    front: await openFront(),
    asks: rows.map((row) => ({ id: String(row.id), name: String(row.name), school: String(row.school_name), phone: String(row.phone), city: String(row.city), students: String(row.students), message: String(row.message), done: row.status === "done", at: String(row.at).slice(0, 10) })),
  };
}

export async function saveFront(userId: string, input: FrontSettings) {
  const sql = await superAdmin(userId);
  if (input.whatsapp.trim() && !mobile(input.whatsapp)) throw new Error("Write a 10-digit mobile number.");
  const value = JSON.stringify(readFront(input));
  await sql`insert into platform_settings (name, value) values (${"front_page"}, ${value}) on conflict (name) do update set value = ${value}, updated_at = now()`;
  await log(sql, userId, null, "front.save", "First page");
  return { ok: true as const };
}

export async function markAsk(userId: string, input: { id: string; done: boolean }) {
  const sql = await superAdmin(userId);
  await sql`update demo_requests set status = ${input.done ? "done" : "new"} where id = ${input.id}`;
  return { ok: true as const };
}

export async function saveFrontPhoto(userId: string, input: { name: string; image: string }) {
  const sql = await superAdmin(userId);
  if (!PHOTOS.includes(input.name as (typeof PHOTOS)[number])) throw new Error("Choose a photo.");
  if (input.image && (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(input.image) || input.image.length > 700_000)) throw new Error("Use a JPG or PNG photo.");
  await sql`insert into platform_settings (name, value) values (${`front_photo_${input.name}`}, ${input.image}) on conflict (name) do update set value = excluded.value, updated_at = now()`;
  await log(sql, userId, null, "front.photo", input.image ? input.name : `${input.name} removed`);
  return { ok: true as const };
}

export async function frontPhoto(name: string): Promise<Response> {
  const image = PHOTOS.includes(name as (typeof PHOTOS)[number]) ? await setting(await getSql(), `front_photo_${name}`) : "";
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(Buffer.from(image.split(",")[1] ?? "", "base64")), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
