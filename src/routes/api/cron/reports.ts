import { createFileRoute } from "@tanstack/react-router";

/** Vercel Cron, every evening at 7:30 in India: the day's report, and last month's when a month has ended. The Hobby plan can be up to an hour off. */
export const Route = createFileRoute("/api/cron/reports")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { status, ...body } = await (await import("@/lib/edubharat/insight.server")).reportCron(request.headers.get("authorization") ?? "");
        return Response.json(body, { status });
      },
    },
  },
});
