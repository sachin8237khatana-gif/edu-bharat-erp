import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** Wrappers for a school's social accounts. Keys stay in social.server.ts and are never sent to the browser. */
const id = z.string().trim().max(80);
const school = z.object({ schoolId: id });
const origin = z.string().url().max(200).transform((value) => new URL(value).origin);

export const socialOwner = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(async ({ context }) => (await import("./social.server")).socialOwner(context.userId));
export const checkSocialApp = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(async ({ context }) => (await import("./social.server")).checkSocialApp(context.userId));
export const socialDesk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ pick: z.string().max(64) })).handler(async ({ context, data }) => (await import("./social.server")).socialDesk(context.userId, data.schoolId, data.pick));
export const startMeta = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ origin })).handler(async ({ context, data }) => (await import("./social.server")).startMeta(context.userId, data));
export const pickMeta = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ state: z.string().max(64), ids: z.array(id).max(200) })).handler(async ({ context, data }) => (await import("./social.server")).pickMeta(context.userId, data));
export const joinTelegram = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ token: z.string().max(120), channel: z.string().max(120) })).handler(async ({ context, data }) => (await import("./social.server")).joinTelegram(context.userId, data));
export const leaveSocial = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id })).handler(async ({ context, data }) => (await import("./social.server")).leaveSocial(context.userId, data));
export const saveLinks = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ links: z.record(z.string().max(20), z.string().max(300)) })).handler(async ({ context, data }) => (await import("./social.server")).saveLinks(context.userId, data));
export const postEverywhere = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ body: z.string().max(12_000), image: z.string().max(950_000), ids: z.array(id).max(30), origin })).handler(async ({ context, data }) => (await import("./social.server")).postEverywhere(context.userId, data));
export const sendAgain = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ postId: id, socialId: id, origin })).handler(async ({ context, data }) => (await import("./social.server")).sendAgain(context.userId, data));
export const writeCaption = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ about: z.string().max(800), lang: z.enum(["en", "hi"]) })).handler(async ({ context, data }) => (await import("./social.server")).writeCaption(context.userId, data));
