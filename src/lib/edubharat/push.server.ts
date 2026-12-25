import "@tanstack/react-start/server-only";
import { importPKCS8, SignJWT } from "jose";
import { getSql } from "@/lib/db";

let cachedToken = "";
let cachedUntil = 0;

function publicConfig() {
  return {
    apiKey: process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || "",
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN || "",
    projectId: process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || "",
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
    appId: process.env.FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID || "",
    vapidKey: process.env.FIREBASE_VAPID_KEY || process.env.VITE_FIREBASE_VAPID_KEY || "",
  };
}

export function pushSetup() {
  const config = publicConfig();
  const web = Boolean(config.apiKey && config.projectId && config.messagingSenderId && config.appId && config.vapidKey);
  const viaFunction = Boolean(process.env.FIREBASE_FUNCTION_URL && process.env.PUSH_FUNCTION_SECRET);
  const viaVercel = Boolean(process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY);
  return { ready: web && (viaFunction || viaVercel), sender: viaFunction ? "function" : viaVercel ? "vercel" : "none", config };
}

export async function savePushToken(userId: string, token: string) {
  if (token.length < 20 || token.length > 4096) throw new Error("That push token is not valid.");
  const sql = await getSql();
  await sql`
    insert into push_tokens (token, user_id)
    values (${token}, ${userId})
    on conflict (token) do update set user_id = ${userId}, updated_at = now()
  `;
  return { ok: true as const };
}

async function googleAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedUntil) return cachedToken;
  const email = process.env.FIREBASE_CLIENT_EMAIL || "";
  const pem = (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  if (!email || !pem) return "";
  const key = await importPKCS8(pem, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(email)
    .setSubject(email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt()
    .setExpirationTime("55m")
    .sign(key);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) return "";
  const json = (await response.json()) as { access_token?: string };
  cachedToken = json.access_token || "";
  cachedUntil = Date.now() + 45 * 60 * 1000;
  return cachedToken;
}

/** Sends a phone notification. In-app rows stay even when Firebase is not configured. */
export async function sendPush(userIds: string[], title: string, body: string) {
  try {
    await deliver(userIds, title, body);
  } catch {
    // The in-app notice is already saved. A push outage must not roll the school action back.
  }
}

async function deliver(userIds: string[], title: string, body: string) {
  const project = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || "";
  if (!project || userIds.length === 0) return;
  const sql = await getSql();
  const ids = [...new Set(userIds)].slice(0, 80);
  const rows = await sql.query<{ token: string }>(
    `select token from push_tokens where user_id in (${ids.map((_, index) => `$${index + 1}`).join(",")}) limit 80`,
    ids,
  );
  const tokens = rows.map((row) => row.token);
  if (!tokens.length) return;
  const functionUrl = process.env.FIREBASE_FUNCTION_URL || "";
  const functionSecret = process.env.PUSH_FUNCTION_SECRET || "";
  if (functionUrl && functionSecret) {
    const response = await fetch(functionUrl, {
      method: "POST",
      headers: { "content-type": "application/json", "x-push-secret": functionSecret },
      body: JSON.stringify({ tokens, title: title.slice(0, 80), body: body.slice(0, 160) }),
    });
    if (!response.ok) return;
    const json = (await response.json()) as { dead?: string[] };
    for (const token of json.dead || []) await sql`delete from push_tokens where token = ${token}`;
    return;
  }
  const access = await googleAccessToken();
  if (!access) return;
  await Promise.all(tokens.map(async (token) => {
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`, {
      method: "POST",
      headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
      body: JSON.stringify({ message: { token, notification: { title: title.slice(0, 80), body: body.slice(0, 160) } } }),
    });
    if (response.status === 404 || response.status === 410) {
      await sql`delete from push_tokens where token = ${token}`;
    }
  }));
}
