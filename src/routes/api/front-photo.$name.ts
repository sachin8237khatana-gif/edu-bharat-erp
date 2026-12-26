import { createFileRoute } from "@tanstack/react-router";

/** A photo the platform owner put on the first page. */
export const Route = createFileRoute("/api/front-photo/$name")({
  server: { handlers: { GET: async ({ params }) => (await import("@/lib/edubharat/front.server")).frontPhoto(params.name) } },
});
