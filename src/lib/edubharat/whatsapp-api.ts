import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** Browser-safe wrappers. Who may do what is decided in whatsapp.server.ts. */
const id = z.string().trim().max(80);
const lang = z.enum(["en", "hi"]).default("hi");
const school = z.object({ schoolId: id });

export const waOwner = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(async ({ context }) => (await import("./whatsapp.server")).waOwner(context.userId));
export const saveWaOwner = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ enabled: z.boolean(), limit: z.coerce.number().finite(), rupees: z.coerce.number().finite(), origin: z.string().url().max(200).transform((value) => new URL(value).origin) }))
  .handler(async ({ context, data }) => (await import("./whatsapp.server")).saveWaOwner(context.userId, data));
export const askTemplates = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(async ({ context }) => (await import("./whatsapp.server")).askTemplates(context.userId));
export const checkTemplates = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(async ({ context }) => (await import("./whatsapp.server")).checkTemplates(context.userId));
export const waTest = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ phone: z.string().max(20), lang })).handler(async ({ context, data }) => (await import("./whatsapp.server")).waTest(context.userId, data));

export const waSchool = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./whatsapp.server")).waSchool(context.userId, data.schoolId));
export const saveWaSchool = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ enabled: z.boolean(), lang, off: z.array(id).max(20), agreed: z.boolean() }))
  .handler(async ({ context, data }) => (await import("./whatsapp.server")).saveWaSchool(context.userId, data));
export const waAgain = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id })).handler(async ({ context, data }) => (await import("./whatsapp.server")).waAgain(context.userId, data));
export const waTick = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./whatsapp.server")).waTick(context.userId, data.schoolId));

export const waFamily = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ want: z.boolean().optional() })).handler(async ({ context, data }) => (await import("./whatsapp.server")).waFamily(context.userId, data.want));
