import { createFileRoute } from "@tanstack/react-router";

/** Vercel Cron, three times a day in India: 9 am for fees, 4:45 pm for homework, 6:30 pm for what is left. The Hobby plan can be up to an hour off. */
export const Route = createFileRoute("/api/cron/whatsapp/$slot")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { status, ...body } = await (await import("@/lib/edubharat/whatsapp.server")).waCron(request.headers.get("authorization") ?? "");
        return Response.json(body, { status });
      },
    },
  },
});
