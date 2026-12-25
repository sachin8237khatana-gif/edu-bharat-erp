import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

export const listAbsenceCalls = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: String((input as { schoolId?: string })?.schoolId ?? "").trim().slice(0, 80) }))
  .handler(async ({ context, data }) => {
    const { listAbsenceCalls: run } = await import("./voice.server");
    return run(context.userId, data.schoolId);
  });
