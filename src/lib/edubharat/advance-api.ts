import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

function text(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

export const classReport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; classLabel?: string };
    return { schoolId: text(body.schoolId, 80), classLabel: text(body.classLabel, 8) };
  })
  .handler(async ({ context, data }) => {
    const { classReport: run } = await import("./advance.server");
    return run(context.userId, data.schoolId, data.classLabel);
  });

export const hallTicket = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; learnerId?: string };
    return { schoolId: text(body.schoolId, 80), learnerId: text(body.learnerId, 80) };
  })
  .handler(async ({ context, data }) => {
    const { hallTicket: run } = await import("./advance.server");
    return run(context.userId, data.schoolId, data.learnerId);
  });

export const cashBook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: text((input as { schoolId?: string })?.schoolId, 80) }))
  .handler(async ({ context, data }) => {
    const { cashBook: run } = await import("./advance.server");
    return run(context.userId, data.schoolId);
  });

export const salaryFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: text((input as { schoolId?: string })?.schoolId, 80) }))
  .handler(async ({ context, data }) => {
    const { salaryFile: run } = await import("./advance.server");
    return run(context.userId, data.schoolId);
  });

export const saveSubstitution = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; classLabel?: string; periodNo?: number; absentName?: string; substituteName?: string; subject?: string };
    return {
      schoolId: text(body.schoolId, 80),
      classLabel: text(body.classLabel, 8),
      periodNo: Number(body.periodNo) || 1,
      absentName: text(body.absentName, 80),
      substituteName: text(body.substituteName, 80),
      subject: text(body.subject, 40),
    };
  })
  .handler(async ({ context, data }) => {
    const { saveSubstitution: run } = await import("./advance.server");
    return run(context.userId, data);
  });

export const dutyBoard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; classLabel?: string };
    return { schoolId: text(body.schoolId, 80), classLabel: text(body.classLabel, 8) };
  })
  .handler(async ({ context, data }) => {
    const { dutyBoard: run } = await import("./advance.server");
    return run(context.userId, data.schoolId, data.classLabel);
  });

export const liveRoom = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; classLabel?: string };
    return { schoolId: text(body.schoolId, 80), classLabel: text(body.classLabel, 8) };
  })
  .handler(async ({ context, data }) => {
    const { liveRoom: run } = await import("./advance.server");
    return run(context.userId, data.schoolId, data.classLabel);
  });

export const postBillNotice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: text((input as { schoolId?: string })?.schoolId, 80) }))
  .handler(async ({ context, data }) => {
    const { postBillNotice: run } = await import("./advance.server");
    return run(context.userId, data.schoolId);
  });

export const sendWhatsApp = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; phone?: string; text?: string };
    return { schoolId: text(body.schoolId, 80), phone: text(body.phone, 20), text: text(body.text, 400) };
  })
  .handler(async ({ context, data }) => {
    const { sendWhatsApp: run } = await import("./advance.server");
    return run(context.userId, data.schoolId, data.phone, data.text);
  });
