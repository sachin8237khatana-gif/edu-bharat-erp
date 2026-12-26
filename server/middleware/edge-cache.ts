/**
 * These pages are the same for everyone: the person's own data is asked for afterwards, from the browser. So Vercel may
 * hand out a stored copy from the city nearest to the phone, and the page starts to open before the server has woken up.
 * A new deploy starts with an empty store. The address with its whole query is the key, so ?org= pages stay apart.
 */
const SHARED = new Set(["/", "/login", "/app", "/super-admin", "/register", "/admit", "/privacy"]);

interface PageEvent {
  url: URL;
  req: { method: string };
}

export default async function edgeCache(event: PageEvent, next: () => unknown | Promise<unknown>): Promise<unknown> {
  const result = await next();
  if (event.req.method !== "GET" || !SHARED.has(event.url.pathname) || event.url.searchParams.has("install")) return result;
  if (!(result instanceof Response) || result.status !== 200 || result.headers.has("set-cookie") || !result.headers.get("content-type")?.startsWith("text/html")) return result;
  const headers = new Headers(result.headers);
  headers.set("cache-control", "public, max-age=0, must-revalidate");
  headers.set("vercel-cdn-cache-control", "max-age=600, stale-while-revalidate=86400");
  return new Response(result.body, { status: 200, statusText: result.statusText, headers });
}
