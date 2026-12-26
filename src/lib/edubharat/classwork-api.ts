import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** Wrappers for subjects, results, scans, slides in a live class, the syllabus and doubts. Who may do what is decided in the .server.ts files. */
const id = z.string().trim().max(80);
const line = z.string().trim().max(200).default("");
const num = z.coerce.number().finite();
const school = z.object({ schoolId: id });
const mark = z.enum(["present", "absent", "late", ""]);
const cell = z.object({ examId: id, learnerId: id, marks: z.number().int().nullable() });

export const subjectList = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./classwork.server")).subjectList(context.userId, data.schoolId));
export const changeSubject = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id, name: line, on: z.boolean() })).handler(async ({ context, data }) => (await import("./classwork.server")).changeSubject(context.userId, data));
export const makeExam = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id, title: line, kind: id, max: num, subjects: z.array(line).max(20) })).handler(async ({ context, data }) => (await import("./classwork.server")).makeExam(context.userId, data));
export const saveResults = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ tell: z.boolean(), cells: z.array(cell).max(4000) })).handler(async ({ context, data }) => (await import("./classwork.server")).saveResults(context.userId, data));

export const readPage = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ kind: z.enum(["students", "attendance", "marks"]), classLabel: id, section: id.default(""), month: z.string().max(7), image: z.string().max(2_700_000) }))
  .handler(async ({ context, data }) => (await import("./scan.server")).readPage(context.userId, data));
export const saveChildren = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ classLabel: id, section: id, consent: z.boolean(), rows: z.array(z.object({ admissionNo: line, rollNo: line, name: line, father: line, mother: line, dob: line, gender: line, phone: line, address: line, admittedOn: line })).max(80) }))
  .handler(async ({ context, data }) => (await import("./scan.server")).saveChildren(context.userId, data));
export const saveSheet = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id, month: z.string().max(7), days: z.array(num).max(31), replace: z.boolean(), rows: z.array(z.object({ learnerId: id, marks: z.array(mark).max(31) })).max(120) }))
  .handler(async ({ context, data }) => (await import("./scan.server")).saveSheet(context.userId, data));
export const saveMarkSheet = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ classLabel: id, title: line, kind: id, subjects: z.array(z.object({ name: line, max: num })).max(14), rows: z.array(z.object({ learnerId: id, marks: z.array(z.number().int().min(0).nullable()).max(14) })).max(120) }))
  .handler(async ({ context, data }) => (await import("./scan.server")).saveMarkSheet(context.userId, data));

export const liveSlides = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id, deckId: id, on: z.boolean(), no: num })).handler(async ({ context, data }) => (await import("./classwork.server")).liveSlides(context.userId, data));
export const followSlides = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ id, have: z.string().max(160) })).handler(async ({ context, data }) => (await import("./classwork.server")).followSlides(context.userId, data));

export const syllabus = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./classwork.server")).syllabus(context.userId, data.schoolId));
export const addSyllabus = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id, subject: line, lines: z.array(z.string().max(300)).max(80) })).handler(async ({ context, data }) => (await import("./classwork.server")).addSyllabus(context.userId, data));
export const markSyllabus = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id, done: z.boolean().default(false), remove: z.boolean().default(false) })).handler(async ({ context, data }) => (await import("./classwork.server")).markSyllabus(context.userId, data));

export const askDoubt = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ subject: line, body: z.string().max(1200), image: z.string().max(420_000).default("") })).handler(async ({ context, data }) => (await import("./classwork.server")).askDoubt(context.userId, data));
export const myDoubts = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({})).handler(async ({ context }) => (await import("./classwork.server")).myDoubts(context.userId));
export const doubtDesk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./classwork.server")).doubtDesk(context.userId, data.schoolId));
export const answerDoubt = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id, answer: z.string().max(3200) })).handler(async ({ context, data }) => (await import("./classwork.server")).answerDoubt(context.userId, data));
export const draftAnswer = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id, lang: z.enum(["en", "hi"]) })).handler(async ({ context, data }) => (await import("./classwork.server")).draftAnswer(context.userId, data));
export const classScores = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id })).handler(async ({ context, data }) => (await import("./classwork.server")).classScores(context.userId, data));
export const exportRows = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ kind: z.enum(["attendance", "marks"]) })).handler(async ({ context, data }) => (await import("./classwork.server")).exportRows(context.userId, data));
