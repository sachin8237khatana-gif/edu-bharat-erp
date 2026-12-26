import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** Browser-safe wrappers. Every rule about who may do what lives in the .server.ts file each handler loads. */

const id = z.string().trim().max(80);
const line = z.string().trim().max(300).default("");
const num = z.coerce.number().finite();
const lang = z.enum(["en", "hi"]).default("en");
const school = z.object({ schoolId: id });
const origin = z.string().url().max(200).transform((value) => new URL(value).origin);

/* Super admin */
export const speedCheck = createServerFn({ method: "GET" }).middleware([authMiddleware])
  .handler(async ({ context }) => (await import("./control.server")).speedCheck(context.userId));
export const controlHome = createServerFn({ method: "GET" }).middleware([authMiddleware])
  .handler(async ({ context }) => (await import("./control.server")).controlHome(context.userId));
export const saveServiceKey = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ name: id, value: z.string().max(800) }))
  .handler(async ({ context, data }) => (await import("./control.server")).saveServiceKey(context.userId, data.name, data.value));
export const testService = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ service: z.enum(["fast2sms", "whatsapp"]) }))
  .handler(async ({ context, data }) => (await import("./control.server")).testService(context.userId, data.service));
export const saveLimits = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ enabled: z.boolean(), user: num, school: num, ncertLinks: z.boolean() }))
  .handler(async ({ context, data }) => (await import("./control.server")).saveLimits(context.userId, data));
const provider = z.object({ id: id.default(""), name: line, baseUrl: line, apiKey: z.string().max(800).default(""), model: line });
export const saveProvider = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(provider.extend({ priority: num, active: z.boolean() }))
  .handler(async ({ context, data }) => (await import("./control.server")).saveProvider(context.userId, data));
export const removeProvider = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ id }))
  .handler(async ({ context, data }) => (await import("./control.server")).removeProvider(context.userId, data.id));
export const listModels = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(provider)
  .handler(async ({ context, data }) => (await import("./control.server")).listModels(context.userId, data));
export const testProvider = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(provider)
  .handler(async ({ context, data }) => (await import("./control.server")).testProvider(context.userId, data));
export const schoolControls = createServerFn({ method: "GET" }).middleware([authMiddleware])
  .handler(async ({ context }) => (await import("./control.server")).schoolControls(context.userId));
export const saveSchoolControl = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ board: id, status: id, planId: id, cap: num, trialEnds: z.string().max(10), off: z.array(id).max(20) }))
  .handler(async ({ context, data }) => (await import("./control.server")).saveSchoolControl(context.userId, data));
export const broadcast = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(z.object({ title: line, body: z.string().max(1200), audience: z.enum(["office", "all"]), board: id.default("") }))
  .handler(async ({ context, data }) => (await import("./control.server")).broadcast(context.userId, data));

/* Principal */
export const principalHome = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./principal.server")).principalHome(context.userId, data.schoolId));
const span = school.extend({ days: num, classLabel: id.default("") });
export const absenceReport = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(span)
  .handler(async ({ context, data }) => (await import("./principal.server")).absenceReport(context.userId, data));
export const absenceNote = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(span.extend({ lang }))
  .handler(async ({ context, data }) => (await import("./principal.server")).absenceNote(context.userId, data));
export const bulkFee = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id.default(""), batchId: id.default(""), title: line, rupees: num, dueOn: z.string().max(10), parts: num.default(1) }))
  .handler(async ({ context, data }) => (await import("./principal.server")).bulkFee(context.userId, data));
export const feeDesk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./principal.server")).feeDesk(context.userId, data.schoolId));
const receipt = school.extend({ invoiceId: id, origin });
export const receiptShare = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(receipt)
  .handler(async ({ context, data }) => (await import("./principal.server")).receiptShare(context.userId, data));
export const sendReceipt = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(receipt)
  .handler(async ({ context, data }) => (await import("./principal.server")).sendReceipt(context.userId, data));
export const openReceipt = createServerFn({ method: "GET" }).validator(z.object({ token: z.string().max(60) }))
  .handler(async ({ data }) => (await import("./principal.server")).openReceipt(data.token));
export const myReceipt = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ invoiceId: id }))
  .handler(async ({ context, data }) => (await import("./principal.server")).myReceipt(context.userId, data.invoiceId));
export const claimPayment = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ invoiceId: id, reference: line }))
  .handler(async ({ context, data }) => (await import("./principal.server")).claimPayment(context.userId, data));
export const myClaims = createServerFn({ method: "GET" }).middleware([authMiddleware])
  .handler(async ({ context }) => (await import("./principal.server")).myClaims(context.userId));
export const refuseClaim = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ claimId: id }))
  .handler(async ({ context, data }) => (await import("./principal.server")).refuseClaim(context.userId, data));
export const govDesk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./principal.server")).govDesk(context.userId, data.schoolId));
export const govFile = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ kind: z.enum(["students", "enrolment"]) }))
  .handler(async ({ context, data }) => (await import("./principal.server")).govFile(context.userId, data));
export const saveAck = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ exportId: id, ack: line }))
  .handler(async ({ context, data }) => (await import("./principal.server")).saveAck(context.userId, data));
const govRow = z.object({
  id, name: line, classLabel: id, section: line, rollNo: line, gender: line, dob: line, father: line, mother: line, phone: line, address: line, admissionNo: line, admissionDate: line, pen: line, apaar: line,
  category: line, minority: line, motherTongue: line, bpl: z.boolean(), specialNeeds: z.boolean(), rte: z.boolean(),
});
export const saveStudent = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ row: govRow }))
  .handler(async ({ context, data }) => (await import("./principal.server")).saveStudent(context.userId, data));
export const saveStudentPhoto = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ learnerId: id, image: z.string().max(100_000) }))
  .handler(async ({ context, data }) => (await import("./principal.server")).saveStudentPhoto(context.userId, data));
export const idCards = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id }))
  .handler(async ({ context, data }) => (await import("./principal.server")).idCards(context.userId, data));
export const promotePreview = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./principal.server")).promotePreview(context.userId, data.schoolId));
export const promoteSchool = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ hold: z.array(id).max(500) }))
  .handler(async ({ context, data }) => (await import("./principal.server")).promoteSchool(context.userId, data));
export const undoPromotion = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id }))
  .handler(async ({ context, data }) => (await import("./principal.server")).undoPromotion(context.userId, data));
export const batchDesk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./principal.server")).batchDesk(context.userId, data.schoolId));
export const saveBatch = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ name: line, subject: line, timing: line, teacher: line, rupees: num }))
  .handler(async ({ context, data }) => (await import("./principal.server")).saveBatch(context.userId, data));
export const setBatchMember = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ batchId: id, learnerId: id, on: z.boolean() }))
  .handler(async ({ context, data }) => (await import("./principal.server")).setBatchMember(context.userId, data));
export const removeBatch = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ batchId: id }))
  .handler(async ({ context, data }) => (await import("./principal.server")).removeBatch(context.userId, data));

/* Class desk */
export const liveList = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./classroom.server")).liveList(context.userId, data.schoolId));
export const planLive = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ classLabel: id, subject: line, title: line, teacher: line, startsAt: z.string().max(20), minutes: num, link: z.string().max(500).default("") }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).planLive(context.userId, data));
export const setLive = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id, status: z.enum(["live", "ended", "removed"]), recording: z.string().max(500).default("") }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).setLive(context.userId, data));
export const joinLive = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ id }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).joinLive(context.userId, data.id));
export const leaveList = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./classroom.server")).leaveList(context.userId, data.schoolId));
export const askLeave = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ from: z.string().max(10), to: z.string().max(10), reason: line }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).askLeave(context.userId, data));
export const decideLeave = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id, ok: z.boolean() }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).decideLeave(context.userId, data));
export const examList = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./classroom.server")).examList(context.userId, data.schoolId));
export const addExamDay = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id, exam: line, subject: line, day: z.string().max(10), time: z.string().max(5), max: num }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).addExamDay(context.userId, data));
export const removeExamDay = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).removeExamDay(context.userId, data));
export const reportCard = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ learnerId: id }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).reportCard(context.userId, data));
export const paperList = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./classroom.server")).paperList(context.userId, data.schoolId));
export const draftPaper = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ classLabel: id, subject: line, topics: z.string().max(700), marks: num, minutes: num, lang, level: id, answers: z.boolean() }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).draftPaper(context.userId, data));
export const savePaper = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id: id.default(""), classLabel: id, subject: line, title: line, body: z.string().max(31_000) }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).savePaper(context.userId, data));
export const removePaper = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).removePaper(context.userId, data));
export const photoList = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./classroom.server")).photoList(context.userId, data.schoolId));
export const openPhoto = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).openPhoto(context.userId, data));
export const coverPhoto = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./classroom.server")).coverPhoto(context.userId, data.schoolId));
export const addPhoto = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ kind: z.enum(["gallery", "cover"]), title: line, thumb: z.string().max(70_000).default(""), image: z.string().max(500_000) }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).addPhoto(context.userId, data));
export const removePhoto = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id: id.default(""), cover: z.boolean().default(false) }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).removePhoto(context.userId, data));
export const kidStars = createServerFn({ method: "GET" }).middleware([authMiddleware])
  .handler(async ({ context }) => (await import("./classroom.server")).kidStars(context.userId));
export const saveStars = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ item: id, stars: num }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).saveStars(context.userId, data));
export const classStars = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id }))
  .handler(async ({ context, data }) => (await import("./classroom.server")).classStars(context.userId, data));
export const bookLinks = createServerFn({ method: "GET" }).handler(async () => (await import("./classroom.server")).bookLinks());
