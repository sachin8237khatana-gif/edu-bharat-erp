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

export const officeNotices = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: String((input as { schoolId?: string })?.schoolId ?? "").trim().slice(0, 80) }))
  .handler(async ({ context, data }) => {
    const { officeNotices: run } = await import("./voice.server");
    return run(context.userId, data.schoolId);
  });

export const readOfficeNotice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; noticeId?: string };
    return { schoolId: String(body.schoolId ?? "").trim().slice(0, 80), noticeId: String(body.noticeId ?? "").trim().slice(0, 80) };
  })
  .handler(async ({ context, data }) => {
    const { readOfficeNotice: run } = await import("./voice.server");
    return run(context.userId, data.schoolId, data.noticeId);
  });

/** No signed-in user here. The server checks CRON_SECRET on the request itself. */
export const closeAllDays = createServerFn({ method: "POST" }).handler(async () => {
  const { closeAllDays: run } = await import("./voice.server");
  return run();
});
