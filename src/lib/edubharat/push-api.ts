import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

export const pushSetup = createServerFn({ method: "GET" }).handler(async () => {
  const { pushSetup: run } = await import("./push.server");
  return run();
});

export const savePushToken = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const token = String((input as { token?: string })?.token ?? "").trim();
    if (token.length < 20 || token.length > 4096) throw new Error("That push token is not valid.");
    return { token };
  })
  .handler(async ({ context, data }) => {
    const { savePushToken: run } = await import("./push.server");
    return run(context.userId, data.token);
  });
