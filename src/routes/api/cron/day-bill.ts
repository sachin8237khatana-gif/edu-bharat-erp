import { createFileRoute } from "@tanstack/react-router";
import { closeAllDays } from "@/lib/edubharat/voice-api";

/** Vercel Cron calls this at 19:30 UTC, 1:00 AM in India (vercel.json). The Hobby plan can be up to an hour off. */
export const Route = createFileRoute("/api/cron/day-bill")({
  server: {
    handlers: {
      GET: async () => {
        const { status, ...body } = await closeAllDays();
        return Response.json(body, { status });
      },
    },
  },
});
