import { createFileRoute } from "@tanstack/react-router";

/** Meta calls this address: once to check it (GET), then with delivery reports and replies (POST). */
export const Route = createFileRoute("/api/whatsapp")({
  server: {
    handlers: {
      GET: async ({ request }) => (await import("@/lib/edubharat/whatsapp.server")).waHello(new URL(request.url)),
      POST: async ({ request }) => {
        const raw = await request.text();
        if (raw.length > 1_000_000) return new Response("Too large", { status: 413 });
        return (await import("@/lib/edubharat/whatsapp.server")).waHook(raw, request.headers.get("x-hub-signature-256") ?? "");
      },
    },
  },
});
