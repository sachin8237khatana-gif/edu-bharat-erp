import "@tanstack/react-start/server-only";
import { createHmac } from "node:crypto";
import { getSql, type Sql } from "@/lib/db";
import { log, officeOf, superAdmin, text, type Row } from "./access.server";
import { decryptSecret, encryptSecret } from "./crypto";
import { completeChat } from "./gateway";
import { smallImage } from "./principal.server";
import { serviceKeys } from "./secrets.server";
import { cannotSend, channelName, LINK_KINDS, PLACE, profileLink, type LinkKind, type PostKind } from "./social";

const uid = () => crypto.randomUUID();
const GRAPH = "https://graph.facebook.com/v25.0";
const SCOPES = "pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish";
const RETURN = "/api/social/meta";
type Account = { kind: "facebook" | "instagram"; accountId: string; name: string; link: string; token: string };
class Refused extends Error { constructor(message: string, readonly code = 0) { super(message); } }

/* ---------- Talking to Meta and Telegram ---------- */

async function answer(url: string, init: RequestInit, place: string): Promise<Row> {
  let response: Response;
  try { response = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) }); } catch { throw new Refused(`${place} did not answer. Look there before you send it again.`); }
  const data = await response.json().catch(() => null) as Row | null;
  const error = data?.error as Row | undefined;
  if (!response.ok || !data || error) throw new Refused(text(error?.error_user_msg || error?.message || data?.description || `${place} said no (${response.status}).`, 220), Number(error?.code ?? data?.error_code ?? response.status));
  return data;
}

async function meta(sql: Sql, token: string, path: string, body?: Record<string, string>): Promise<Row> {
  const secret = (await serviceKeys(sql)).SOCIAL_APP_SECRET;
  const proof = createHmac("sha256", secret).update(token).digest("hex");
  const headers = { authorization: `Bearer ${token}` };
  if (!body) return answer(`${GRAPH}/${path}${path.includes("?") ? "&" : "?"}appsecret_proof=${proof}`, { headers }, "Meta");
  return answer(`${GRAPH}/${path}`, { method: "POST", headers, body: new URLSearchParams({ ...body, appsecret_proof: proof }) }, "Meta");
}

const telegram = (token: string, method: string, body: FormData | URLSearchParams) => answer(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", body }, "Telegram");

/* ---------- The owner's one-time setup ---------- */

export async function socialOwner(userId: string) {
  const sql = await superAdmin(userId);
  const keys = await serviceKeys(sql);
  const n = (await sql<{ schools: number; accounts: number }>`select count(distinct school_id)::int as schools, count(*)::int as accounts from school_social where secret <> ''`)[0]!;
  return { id: keys.SOCIAL_APP_ID, secret: Boolean(keys.SOCIAL_APP_SECRET), config: keys.SOCIAL_LOGIN_CONFIG, back: RETURN, schools: Number(n.schools), accounts: Number(n.accounts) };
}

export async function checkSocialApp(userId: string) {
  const sql = await superAdmin(userId);
  const keys = await serviceKeys(sql);
  if (!keys.SOCIAL_APP_ID || !keys.SOCIAL_APP_SECRET) throw new Error("Save the App ID and the App secret first.");
  await answer(`${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: keys.SOCIAL_APP_ID, client_secret: keys.SOCIAL_APP_SECRET, grant_type: "client_credentials" })}`, {}, "Meta");
  return { ok: true as const };
}

/* ---------- Connecting a school's own accounts ---------- */

export async function socialDesk(userId: string, schoolId: string, pick: string) {
  const { sql } = await officeOf(userId, schoolId);
  const keys = await serviceKeys(sql);
  const [accounts, posts, sends, waiting] = await Promise.all([
    sql<Row>`select id, kind, account_id, name, link, problem, secret <> '' as live from school_social where school_id = ${schoolId} order by created_at`,
    sql<Row>`select id, body, left(image, 1) <> '' as has_image, to_char(created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as at from social_posts where school_id = ${schoolId} order by created_at desc limit 20`,
    sql<Row>`select s.post_id, s.social_id, s.kind, s.name, s.status, s.link, s.detail from social_sends s join social_posts p on p.id = s.post_id where p.school_id = ${schoolId} order by p.created_at desc limit 160`,
    pick ? sql<Row>`select data from social_states where state = ${pick} and school_id = ${schoolId} and user_id = ${userId} and kind = 'found' and created_at > now() - interval '20 minutes'` : Promise.resolve([] as Row[]),
  ]);
  return {
    meta: Boolean(keys.SOCIAL_APP_ID && keys.SOCIAL_APP_SECRET),
    accounts: accounts.filter((row) => row.live).map((row) => ({ id: String(row.id), kind: String(row.kind) as PostKind, name: String(row.name), link: String(row.link), problem: String(row.problem) })),
    links: Object.fromEntries(accounts.filter((row) => !row.live).map((row) => [String(row.kind), String(row.link)])) as Partial<Record<LinkKind, string>>,
    found: waiting[0] ? readFound(waiting[0].data).map(({ kind, accountId, name }) => ({ kind, id: accountId, name })) : [],
    posts: posts.map((row) => ({ id: String(row.id), body: String(row.body), image: row.has_image ? `/api/social/image/${row.id}` : "", at: String(row.at), sends: sends.filter((send) => send.post_id === row.id).map((send) => ({ socialId: String(send.social_id), kind: String(send.kind) as PostKind, name: String(send.name), status: String(send.status), link: String(send.link), detail: String(send.detail) })) })),
  };
}

const readFound = (value: unknown): Account[] => { try { return JSON.parse(decryptSecret(String(value))) as Account[]; } catch { return []; } };

/** Sends the office to Meta's own page. The app never sees the Facebook password. */
export async function startMeta(userId: string, input: { schoolId: string; origin: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  if (school.is_demo === true) throw new Error("This is the demo school, so nothing is posted from here. In your own school this works.");
  const keys = await serviceKeys(sql);
  if (!keys.SOCIAL_APP_ID || !keys.SOCIAL_APP_SECRET) throw new Error("Edu Bharat has not joined Facebook and Instagram yet. Ask the platform owner.");
  await sql`delete from social_states where created_at < now() - interval '1 hour'`;
  const state = (uid() + uid()).replaceAll("-", "");
  await sql`insert into social_states (state, school_id, user_id, kind, data) values (${state}, ${input.schoolId}, ${userId}, ${"meta"}, ${input.origin})`;
  const query = new URLSearchParams({ client_id: keys.SOCIAL_APP_ID, redirect_uri: `${input.origin}${RETURN}`, state, response_type: "code", ...(keys.SOCIAL_LOGIN_CONFIG ? { config_id: keys.SOCIAL_LOGIN_CONFIG } : { scope: SCOPES }) });
  return { url: `https://www.facebook.com/v25.0/dialog/oauth?${query}` };
}

/** Meta sends the browser back here. The pass works once, for the same signed-in person who started. */
export async function metaBack(request: Request): Promise<string> {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const { getSessionUser } = await import("@/lib/auth/verify.server");
  const user = await getSessionUser(undefined).catch(() => null);
  const sql = await getSql();
  const row = /^[0-9a-f]{64}$/.test(state) && user ? (await sql<Row>`update social_states set kind = 'used' where state = ${state} and user_id = ${user.id} and kind = 'meta' and created_at > now() - interval '20 minutes' returning data`)[0] : undefined;
  if (!row) return "/app?section=social&social=again";
  if (!code) return "/app?section=social&social=no";
  try {
    const keys = await serviceKeys(sql);
    const back = `${String(row.data)}${RETURN}`;
    const first = await answer(`${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: keys.SOCIAL_APP_ID, client_secret: keys.SOCIAL_APP_SECRET, redirect_uri: back, code })}`, {}, "Meta");
    // A page's key made from a long-lived login does not run out by date.
    const long = await answer(`${GRAPH}/oauth/access_token?${new URLSearchParams({ grant_type: "fb_exchange_token", client_id: keys.SOCIAL_APP_ID, client_secret: keys.SOCIAL_APP_SECRET, fb_exchange_token: String(first.access_token) })}`, {}, "Meta");
    const pages = ((await meta(sql, String(long.access_token), "me/accounts?limit=100&fields=id,name,link,access_token,instagram_business_account%7Bid,username%7D")).data ?? []) as Row[];
    const found: Account[] = pages.flatMap((page) => {
      const token = String(page.access_token ?? "");
      if (!token) return [];
      const insta = page.instagram_business_account as Row | undefined;
      return [
        { kind: "facebook" as const, accountId: String(page.id), name: text(page.name, 80), link: /^https:\/\/www\.facebook\.com\//.test(String(page.link)) ? String(page.link) : `https://www.facebook.com/${page.id}`, token },
        ...(insta ? [{ kind: "instagram" as const, accountId: String(insta.id), name: `@${text(insta.username, 60)}`, link: `https://www.instagram.com/${text(insta.username, 60)}/`, token }] : []),
      ];
    });
    if (!found.length) return "/app?section=social&social=none";
    await sql`update social_states set kind = 'found', data = ${encryptSecret(JSON.stringify(found))}, created_at = now() where state = ${state}`;
    return `/app?section=social&social=${state}`;
  } catch (error) {
    console.error("[social]", error instanceof Refused ? error.message : "Meta login failed");
    return "/app?section=social&social=no";
  }
}

async function keep(sql: Sql, schoolId: string, userId: string, account: Omit<Account, "kind"> & { kind: PostKind }) {
  await sql`insert into school_social (id, school_id, kind, account_id, name, link, secret, created_by) values (${uid()}, ${schoolId}, ${account.kind}, ${account.accountId}, ${account.name}, ${account.link}, ${encryptSecret(account.token)}, ${userId})
    on conflict (school_id, kind, account_id) do update set name = excluded.name, link = excluded.link, secret = excluded.secret, problem = ''`;
}

/** One Facebook login can hold many pages. Only the ones the office ticks are joined to this school. */
export async function pickMeta(userId: string, input: { schoolId: string; state: string; ids: string[] }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const row = (await sql<Row>`delete from social_states where state = ${input.state} and school_id = ${input.schoolId} and user_id = ${userId} and kind = 'found' and created_at > now() - interval '20 minutes' returning data`)[0];
  if (!row) throw new Error("This took too long. Connect once more.");
  const chosen = readFound(row.data).filter((account) => input.ids.includes(account.accountId));
  if (!chosen.length) throw new Error("Choose at least one page.");
  for (const account of chosen) await keep(sql, input.schoolId, userId, account);
  await log(sql, userId, input.schoolId, "social.connect", chosen.map((account) => `${account.kind} ${account.name}`).join(", "));
  return { ok: true as const, n: chosen.length };
}

/** A school's own bot, so one school can never post in another school's channel. */
export async function joinTelegram(userId: string, input: { schoolId: string; token: string; channel: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  if (school.is_demo === true) throw new Error("This is the demo school, so nothing is posted from here. In your own school this works.");
  const token = input.token.trim();
  const channel = channelName(input.channel);
  if (!/^\d{6,12}:[A-Za-z0-9_-]{30,50}$/.test(token)) throw new Error("This is not a bot key. Copy the whole line that BotFather gave.");
  if (!channel) throw new Error("Write the public name of the channel, such as @myschool.");
  let chat: Row;
  try {
    const me = (await telegram(token, "getMe", new URLSearchParams())).result as Row;
    chat = (await telegram(token, "getChat", new URLSearchParams({ chat_id: channel }))).result as Row;
    const member = (await telegram(token, "getChatMember", new URLSearchParams({ chat_id: channel, user_id: String(me.id) }))).result as Row;
    if (chat.type !== "channel" || member.status !== "administrator" || member.can_post_messages !== true) throw new Refused("bot");
  } catch (error) {
    if (error instanceof Refused && error.code === 401) throw new Error("Telegram does not know this bot key. Copy it again from BotFather.");
    throw new Error("The bot is not an admin of this channel yet. In the channel, open Administrators, add your bot and let it post.");
  }
  await keep(sql, input.schoolId, userId, { kind: "telegram", accountId: String(chat.id), name: text(chat.title, 80) || channel, link: `https://t.me/${channel.slice(1)}`, token });
  await log(sql, userId, input.schoolId, "social.connect", `telegram ${channel}`);
  return { ok: true as const };
}

export async function leaveSocial(userId: string, input: { schoolId: string; id: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const row = (await sql<Row>`delete from school_social where id = ${input.id} and school_id = ${input.schoolId} returning kind, name`)[0];
  if (row) await log(sql, userId, input.schoolId, "social.remove", `${row.kind} ${row.name}`);
  return { ok: true as const };
}

export async function saveLinks(userId: string, input: { schoolId: string; links: Record<string, string> }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  for (const kind of LINK_KINDS) {
    const typed = input.links[kind] ?? "";
    const link = profileLink(kind, typed);
    if (typed.trim() && !link) throw new Error(`This is not a ${PLACE[kind]} address.`);
    await sql`delete from school_social where school_id = ${input.schoolId} and kind = ${kind}`;
    if (link) await sql`insert into school_social (id, school_id, kind, account_id, name, link, created_by) values (${uid()}, ${input.schoolId}, ${kind}, ${"link"}, ${PLACE[kind]}, ${link}, ${userId})`;
  }
  return { ok: true as const };
}

/* ---------- One post, every place ---------- */

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function sendOne(sql: Sql, account: Row, post: { id: string; body: string; image: string; origin: string }): Promise<string> {
  const token = decryptSecret(String(account.secret));
  const at = String(account.account_id);
  const picture = `${post.origin}/api/social/image/${post.id}`;
  if (account.kind === "facebook") {
    const made = post.image ? await meta(sql, token, `${at}/photos`, { url: picture, caption: post.body }) : await meta(sql, token, `${at}/feed`, { message: post.body });
    return `https://www.facebook.com/${String(made.post_id ?? made.id)}`;
  }
  if (account.kind === "instagram") {
    const box = String((await meta(sql, token, `${at}/media`, { image_url: picture, caption: post.body })).id);
    for (let turn = 0; turn < 12; turn += 1) {
      const state = String((await meta(sql, token, `${box}?fields=status_code`)).status_code);
      if (state === "FINISHED") break;
      if (state === "ERROR" || state === "EXPIRED") throw new Refused("Instagram could not take this photo. Try another one.");
      if (turn === 11) throw new Refused("Instagram is taking too long. Look there before you send it again.");
      await pause(2000);
    }
    const made = String((await meta(sql, token, `${at}/media_publish`, { creation_id: box })).id);
    // The post is out by now. A missing link must not make it look failed.
    return String((await meta(sql, token, `${made}?fields=permalink`).catch(() => ({} as Row))).permalink ?? account.link);
  }
  const form = new FormData();
  form.set("chat_id", at);
  if (post.image) {
    form.set("photo", new Blob([Buffer.from(post.image.split(",")[1] ?? "", "base64")], { type: "image/jpeg" }), "post.jpg");
    if (post.body) form.set("caption", post.body);
  } else form.set("text", post.body);
  const made = (await telegram(token, post.image ? "sendPhoto" : "sendMessage", form)).result as Row;
  return `${account.link}/${made.message_id}`;
}

async function deliver(sql: Sql, account: Row, post: { id: string; body: string; image: string; origin: string }) {
  try {
    const link = await sendOne(sql, account, post);
    await sql`update social_sends set status = 'sent', link = ${link.slice(0, 300)}, detail = '' where post_id = ${post.id} and social_id = ${String(account.id)}`;
    await sql`update school_social set problem = '' where id = ${String(account.id)}`;
    return true;
  } catch (error) {
    const lost = error instanceof Refused && (error.code === 190 || error.code === 401);
    const detail = lost ? "The login has ended. Connect this account again." : error instanceof Refused ? error.message : "This did not go. Try once more.";
    await sql`update social_sends set status = 'failed', detail = ${detail} where post_id = ${post.id} and social_id = ${String(account.id)}`;
    if (lost) await sql`update school_social set problem = ${detail} where id = ${String(account.id)}`;
    return false;
  }
}

export async function postEverywhere(userId: string, input: { schoolId: string; body: string; image: string; ids: string[]; origin: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  if (school.is_demo === true) throw new Error("This is the demo school, so nothing is posted from here. In your own school this works.");
  const body = input.body.trim().slice(0, 10_000);
  const image = input.image ? smallImage(input.image, 900_000) : "";
  if (image && !image.startsWith("data:image/jpeg")) throw new Error("Use a JPG photo.");
  const accounts = (await sql<Row>`select id, kind, account_id, name, link, secret from school_social where school_id = ${input.schoolId} and secret <> ''`).filter((row) => input.ids.includes(String(row.id)));
  if (!accounts.length) throw new Error("Choose where to post.");
  for (const account of accounts) { const why = cannotSend(account.kind as PostKind, body, Boolean(image)); if (why) throw new Error(why); }
  const n = (await sql<{ n: number }>`select count(*)::int as n from social_posts where school_id = ${input.schoolId} and created_at > now() - interval '1 day'`)[0]!.n;
  if (Number(n) >= 25) throw new Error("A school can post 25 times in a day.");
  const id = uid();
  await sql`insert into social_posts (id, school_id, body, image, created_by) values (${id}, ${input.schoolId}, ${body}, ${image}, ${userId})`;
  for (const account of accounts) await sql`insert into social_sends (post_id, social_id, kind, name, status) values (${id}, ${String(account.id)}, ${String(account.kind)}, ${String(account.name)}, ${"sending"})`;
  const went = await Promise.all(accounts.map((account) => deliver(sql, account, { id, body, image, origin: input.origin })));
  // Photos of old posts leave the database. The words and the links stay.
  await sql`update social_posts set image = '' where school_id = ${input.schoolId} and image <> '' and id not in (select id from social_posts where school_id = ${input.schoolId} order by created_at desc limit 30)`;
  await log(sql, userId, input.schoolId, "social.post", `${went.filter(Boolean).length} of ${went.length} places`);
  return { ok: true as const, sent: went.filter(Boolean).length, all: went.length };
}

export async function sendAgain(userId: string, input: { schoolId: string; postId: string; socialId: string; origin: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  if (school.is_demo === true) throw new Error("This is the demo school, so nothing is posted from here. In your own school this works.");
  const [[post], [account]] = await Promise.all([
    sql<Row>`select id, body, image from social_posts where id = ${input.postId} and school_id = ${input.schoolId}`,
    sql<Row>`select id, kind, account_id, name, link, secret from school_social where id = ${input.socialId} and school_id = ${input.schoolId} and secret <> ''`,
  ]);
  if (!post || !account) throw new Error("This account is not connected any more.");
  const why = cannotSend(account.kind as PostKind, String(post.body), Boolean(post.image));
  if (why) throw new Error(why);
  // Only a failed one can go again, and two taps make one post.
  const mine = await sql`update social_sends set status = 'sending', detail = '' where post_id = ${input.postId} and social_id = ${input.socialId} and status = 'failed' returning post_id`;
  if (!mine[0]) throw new Error("This one is already on its way.");
  const ok = await deliver(sql, account, { id: String(post.id), body: String(post.body), image: String(post.image), origin: input.origin });
  return { ok };
}

/** Open to everyone, because Facebook and Instagram fetch the photo from here. The address holds a random id. */
export async function postImage(id: string): Promise<Response> {
  const sql = await getSql();
  const image = String((await sql<Row>`select image from social_posts where id = ${id.replace(/\.jpg$/, "").slice(0, 60)}`)[0]?.image ?? "");
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(Buffer.from(image.split(",")[1] ?? "", "base64")), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" } });
}

export async function writeCaption(userId: string, input: { schoolId: string; about: string; lang: "en" | "hi" }) {
  const { sql, school } = await officeOf(userId, input.schoolId);
  const about = text(input.about, 600);
  if (about.length < 4) throw new Error("Write in a few words what the post is about.");
  const result = await completeChat(sql, {
    userId, schoolId: input.schoolId, alias: "smart_teacher", purpose: "social_caption", maxTokens: 500, timeoutMs: 25000,
    system: `You write one social media post for a school in India called "${String(school.app_display_name || school.name).slice(0, 80)}". Write in ${input.lang === "hi" ? "simple Hindi" : "simple English"}, 40 to 90 words, warm and plain. Use only what the office tells you. Do not make up results, dates, prices, awards or names. End with 3 to 5 fitting hashtags on their own line. Give only the post.`,
    messages: [{ role: "user", content: about }],
  });
  if (!result.ok) throw new Error(result.error);
  return { text: result.text.trim().slice(0, 2000) };
}

/** For the school's own open page. Only the addresses, never a key. */
export async function socialLinks(sql: Sql, schoolId: string) {
  return (await sql<Row>`select kind, name, link from school_social where school_id = ${schoolId} and link <> '' order by created_at limit 12`).map((row) => ({ kind: String(row.kind), name: String(row.name), link: String(row.link) }));
}
