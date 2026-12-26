import { createFileRoute } from "@tanstack/react-router";

/** The photo of a post the school has made public. */
export const Route = createFileRoute("/api/social/image/$id")({
  server: { handlers: { GET: async ({ params }) => (await import("@/lib/edubharat/social.server")).postImage(params.id) } },
});
