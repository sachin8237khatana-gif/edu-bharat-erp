import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** Browser-safe wrappers for boards, slides, OMR sheets and the school's web page. The rules are in studio.server.ts. */

const id = z.string().trim().max(80);
const line = z.string().trim().max(300).default("");
const num = z.coerce.number().finite();
const school = z.object({ schoolId: id });
const kind = z.enum(["board", "deck"]);

export const lessonShelf = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./studio.server")).lessonShelf(context.userId, data.schoolId));
export const openLesson = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ kind, id, since: z.string().max(60).default("") }))
  .handler(async ({ context, data }) => (await import("./studio.server")).openLesson(context.userId, data));
export const saveLesson = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ kind, id: id.default(""), classLabel: id, subject: line, title: line, theme: line, shared: z.boolean(), live: z.boolean().default(false), body: z.string().max(3_400_000) }))
  .handler(async ({ context, data }) => (await import("./studio.server")).saveLesson(context.userId, data));
export const removeLesson = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ kind, id }))
  .handler(async ({ context, data }) => (await import("./studio.server")).removeLesson(context.userId, data));
export const draftSlides = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id, subject: line, topic: line, lang: z.enum(["en", "hi"]), slides: num }))
  .handler(async ({ context, data }) => (await import("./studio.server")).draftSlides(context.userId, data));

export const omrList = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./studio.server")).omrList(context.userId, data.schoolId));
export const saveOmrTest = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ id: id.default(""), title: line, subject: line, classLabel: id.default(""), questions: num.default(0), right: num.default(1), minus: num.default(0), key: z.string().max(80) }))
  .handler(async ({ context, data }) => (await import("./studio.server")).saveOmrTest(context.userId, data));
export const openOmr = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id }))
  .handler(async ({ context, data }) => (await import("./studio.server")).openOmr(context.userId, data));
export const saveOmrAnswers = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ id, rows: z.array(z.object({ no: num, answers: z.string().max(80), checked: z.boolean().default(false) })).min(1).max(200) }))
  .handler(async ({ context, data }) => (await import("./studio.server")).saveOmrAnswers(context.userId, data));
export const omrToMarks = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id, tell: z.boolean() }))
  .handler(async ({ context, data }) => (await import("./studio.server")).omrToMarks(context.userId, data));
export const removeOmr = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id }))
  .handler(async ({ context, data }) => (await import("./studio.server")).removeOmr(context.userId, data));

export const siteDesk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./studio.server")).siteDesk(context.userId, data.schoolId));
export const saveSite = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ published: z.boolean(), consent: z.boolean(), body: z.string().max(20_000) }))
  .handler(async ({ context, data }) => (await import("./studio.server")).saveSite(context.userId, data));
/* These two are for anyone. They return only a page the office has published. */
export const openSite = createServerFn({ method: "GET" }).validator(z.object({ org: z.string().max(20) }))
  .handler(async ({ data }) => (await import("./studio.server")).openSite(data.org));
export const sitePhoto = createServerFn({ method: "GET" }).validator(z.object({ org: z.string().max(20), id }))
  .handler(async ({ data }) => (await import("./studio.server")).sitePhoto(data));
