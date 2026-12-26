import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** Wrappers for the principal's numbers, one child's file, the family page and the reports. The rules live in insight.server.ts. */
const id = z.string().trim().max(80);
const school = z.object({ schoolId: id });
const lang = z.enum(["en", "hi"]);
const view = school.extend({ span: z.enum(["day", "month", "all"]), at: z.string().max(10), classLabel: id });

export const insight = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(view).handler(async ({ context, data }) => (await import("./insight.server")).insight(context.userId, data));
export const insightAdvice = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(view.extend({ lang })).handler(async ({ context, data }) => (await import("./insight.server")).insightAdvice(context.userId, data));
export const childFile = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ learnerId: id })).handler(async ({ context, data }) => (await import("./insight.server")).childFile(context.userId, data));
export const family = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./insight.server")).family(context.userId, data.schoolId));
export const reportTick = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./insight.server")).reportTick(context.userId, data.schoolId));
export const reportList = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./insight.server")).reportList(context.userId, data.schoolId));
export const reportAdvice = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id, lang })).handler(async ({ context, data }) => (await import("./insight.server")).reportAdvice(context.userId, data));
export const makeReport = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ kind: z.enum(["day", "month"]), period: z.string().max(10) })).handler(async ({ context, data }) => (await import("./insight.server")).makeReport(context.userId, data));
