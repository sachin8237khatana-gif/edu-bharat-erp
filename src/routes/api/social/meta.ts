import { createFileRoute } from "@tanstack/react-router";

/** Meta sends the office's browser back here after its own login page. */
export const Route = createFileRoute("/api/social/meta")({
  server: {
    handlers: {
      GET: async ({ request }) => new Response(null, { status: 303, headers: { location: await (await import("@/lib/edubharat/social.server")).metaBack(request), "cache-control": "no-store", "referrer-policy": "no-referrer" } }),
    },
  },
});
