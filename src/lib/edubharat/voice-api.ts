import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

export const listAbsenceCalls = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: String((input as { schoolId?: string })?.schoolId ?? "").trim().slice(0, 80) }))
  .handler(async ({ context, data }) => {
    const { listAbsenceCalls: run } = await import("./voice.server");
    return run(context.userId, data.schoolId);
  });

export const readVoiceSwitch = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { readVoiceSwitch: run } = await import("./voice.server");
    return run(context.userId);
  });

export const saveVoiceSwitch = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { enabled?: boolean; pausedUntil?: string; fileId?: string; callRupees?: string; messageRupees?: string };
    return {
      enabled: Boolean(body.enabled),
      pausedUntil: String(body.pausedUntil ?? "").trim().slice(0, 10),
      fileId: String(body.fileId ?? "").trim().slice(0, 12),
      callRupees: String(body.callRupees ?? "0").trim().slice(0, 8),
      messageRupees: String(body.messageRupees ?? "0").trim().slice(0, 8),
    };
  })
  .handler(async ({ context, data }) => {
    const { saveVoiceSwitch: run } = await import("./voice.server");
    return run(context.userId, data.enabled, data.pausedUntil, data.fileId, data.callRupees, data.messageRupees);
  });

export const schoolUsage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: String((input as { schoolId?: string })?.schoolId ?? "").trim().slice(0, 80) }))
  .handler(async ({ context, data }) => {
    const { schoolUsage: run } = await import("./voice.server");
    return run(context.userId, data.schoolId);
  });

export const saveSchoolNotify = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; calls?: boolean; messages?: boolean };
    return { schoolId: String(body.schoolId ?? "").trim().slice(0, 80), calls: Boolean(body.calls), messages: Boolean(body.messages) };
  })
  .handler(async ({ context, data }) => {
    const { saveSchoolNotify: run } = await import("./voice.server");
    return run(context.userId, data.schoolId, data.calls, data.messages);
  });

export const platformBills = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { platformBills: run } = await import("./voice.server");
    return run(context.userId);
  });