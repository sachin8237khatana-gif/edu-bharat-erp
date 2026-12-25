import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

function clean(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

export const askCampus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { question?: string; lang?: string };
    const question = clean(body.question, 800);
    if (question.length < 2) throw new Error("Ask a question first.");
    return { question, lang: body.lang === "hi" ? "hi" as const : "en" as const };
  })
  .handler(async ({ context, data }) => {
    const { askCampus: run } = await import("./intelligence.server");
    return run(context.userId, data.question, data.lang);
  });

export const governmentPack = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: clean((input as { schoolId?: string })?.schoolId, 80) }))
  .handler(async ({ context, data }) => {
    const { governmentPack: run } = await import("./intelligence.server");
    return run(context.userId, data.schoolId);
  });

export const saveUdiseCode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; udiseCode?: string };
    return { schoolId: clean(body.schoolId, 80), udiseCode: clean(body.udiseCode, 11) };
  })
  .handler(async ({ context, data }) => {
    const { saveUdiseCode: run } = await import("./intelligence.server");
    return run(context.userId, data.schoolId, data.udiseCode);
  });

export const recordGovernmentExport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: clean((input as { schoolId?: string })?.schoolId, 80) }))
  .handler(async ({ context, data }) => {
    const { recordGovernmentExport: run } = await import("./intelligence.server");
    return run(context.userId, data.schoolId);
  });

export const districtPulse = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { districtPulse: run } = await import("./intelligence.server");
    return run(context.userId);
  });
