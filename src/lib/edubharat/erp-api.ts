import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** Browser-safe wrappers for the office desks and for logins. Who may do what is decided in the .server.ts file each handler loads. */

const id = z.string().trim().max(80);
const line = z.string().trim().max(300).default("");
const num = z.coerce.number().finite();
const date = z.string().max(10);
const school = z.object({ schoolId: id });
const family = z.enum(["parent", "student"]);

/* Logins. The first two run before anyone is signed in, so they return an address and never a session. */
const door = z.object({ orgCode: z.string().max(20), phone: z.string().max(20), role: family, password: z.string().max(72) });
export const familyStart = createServerFn({ method: "POST" }).validator(door.extend({ code: z.string().max(60) }))
  .handler(async ({ data }) => (await import("./logins.server")).familyStart(data));
export const familyEmail = createServerFn({ method: "POST" }).validator(door)
  .handler(async ({ data }) => (await import("./logins.server")).familyEmail(data));
export const resetStaff = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ staffId: id }))
  .handler(async ({ context, data }) => (await import("./logins.server")).resetStaff(context.userId, data));
export const resetOffice = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./logins.server")).resetOffice(context.userId, data.schoolId));
export const classCodes = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id, role: family }))
  .handler(async ({ context, data }) => (await import("./logins.server")).classCodes(context.userId, data));
export const staffLeft = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ staffId: id }))
  .handler(async ({ context, data }) => (await import("./logins.server")).staffLeft(context.userId, data));

/* Messages */
export const inbox = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./erp.server")).inbox(context.userId, data.schoolId));
export const thread = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ learnerId: id }))
  .handler(async ({ context, data }) => (await import("./erp.server")).thread(context.userId, data));
export const reply = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ learnerId: id, body: z.string().max(2000) }))
  .handler(async ({ context, data }) => (await import("./erp.server")).reply(context.userId, data));
export const familyThread = createServerFn({ method: "GET" }).middleware([authMiddleware])
  .handler(async ({ context }) => (await import("./erp.server")).familyThread(context.userId));
export const familyWrite = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ body: z.string().max(2000) }))
  .handler(async ({ context, data }) => (await import("./erp.server")).familyWrite(context.userId, data.body));

/* Timetable and marks */
export const timetable = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./erp.server")).timetable(context.userId, data.schoolId));
export const saveTimetable = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ classLabel: id, weekday: num, wholeWeek: z.boolean(), rows: z.array(z.object({ period: num, subject: line, staffId: id, from: z.string().max(5), to: z.string().max(5) })).max(12) }))
  .handler(async ({ context, data }) => (await import("./erp.server")).saveTimetable(context.userId, data));
export const autoTimetable = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ periods: num, start: z.string().max(5), minutes: num, breakAfter: num, breakMinutes: num, seed: z.number().int().min(1).max(2_000_000_000), save: z.boolean() }))
  .handler(async ({ context, data }) => (await import("./erp.server")).autoTimetable(context.userId, data));
export const saveMarks = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ examId: id, tell: z.boolean(), rows: z.array(z.object({ learnerId: id, marks: num })).max(500) }))
  .handler(async ({ context, data }) => (await import("./erp.server")).saveMarks(context.userId, data));
export const removeTest = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ examId: id }))
  .handler(async ({ context, data }) => (await import("./erp.server")).removeTest(context.userId, data));

/* Staff */
const month = z.string().max(7);
export const staffDesk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ month }))
  .handler(async ({ context, data }) => (await import("./erp.server")).staffDesk(context.userId, data));
export const saveStaff = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ staffId: id, name: line, role: line, subjects: line, classes: z.array(id).max(30), phone: line, joined: date, monthly: num }))
  .handler(async ({ context, data }) => (await import("./erp.server")).saveStaff(context.userId, data));
export const makeSlips = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(school.extend({ month, rows: z.array(z.object({ staffId: id, cut: num, note: line })).max(300) }))
  .handler(async ({ context, data }) => (await import("./erp.server")).makeSlips(context.userId, data));
export const paySlip = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ slipId: id, method: line }))
  .handler(async ({ context, data }) => (await import("./erp.server")).paySlip(context.userId, data));
const leave = school.extend({ from: date, to: date, reason: line });
export const giveLeave = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(leave.extend({ staffId: id }))
  .handler(async ({ context, data }) => (await import("./erp.server")).giveLeave(context.userId, data));
export const decideStaffLeave = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ leaveId: id, yes: z.boolean() }))
  .handler(async ({ context, data }) => (await import("./erp.server")).decideStaffLeave(context.userId, data));
export const myWork = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./erp.server")).myWork(context.userId, data.schoolId));
export const askMyLeave = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(leave)
  .handler(async ({ context, data }) => (await import("./erp.server")).askMyLeave(context.userId, data));

/* Library, hostel, stock, spending, visitors */
export const stores = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ month }))
  .handler(async ({ context, data }) => (await import("./erp.server")).stores(context.userId, data));
export const addSpend = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ category: line, rupees: num, note: line, on: date }))
  .handler(async ({ context, data }) => (await import("./erp.server")).addSpend(context.userId, data));
export const removeSpend = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id }))
  .handler(async ({ context, data }) => (await import("./erp.server")).removeSpend(context.userId, data));
export const saveRoom = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ no: line, beds: num }))
  .handler(async ({ context, data }) => (await import("./erp.server")).saveRoom(context.userId, data));
export const giveBed = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ learnerId: id, roomId: id }))
  .handler(async ({ context, data }) => (await import("./erp.server")).giveBed(context.userId, data));
export const addItem = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ name: line, qty: num, unit: line, reorderAt: num }))
  .handler(async ({ context, data }) => (await import("./erp.server")).addItem(context.userId, data));
export const moveStock = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ itemId: id, change: num, note: line }))
  .handler(async ({ context, data }) => (await import("./erp.server")).moveStock(context.userId, data));
export const visitor = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id: id.default(""), name: line, phone: line, purpose: line, meets: line }))
  .handler(async ({ context, data }) => (await import("./erp.server")).visitor(context.userId, data));

/* Fees */
export const partPay = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ invoiceId: id, rupees: num, method: line, reference: line }))
  .handler(async ({ context, data }) => (await import("./erp.server")).partPay(context.userId, data));
export const concession = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ invoiceId: id, rupees: num, reason: line }))
  .handler(async ({ context, data }) => (await import("./erp.server")).concession(context.userId, data));

/* Reports and backup */
export const monthRegister = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ classLabel: id, month }))
  .handler(async ({ context, data }) => (await import("./erp.server")).monthRegister(context.userId, data));
export const moneyReport = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ from: date, to: date }))
  .handler(async ({ context, data }) => (await import("./erp.server")).moneyReport(context.userId, data));
export const strength = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./erp.server")).strength(context.userId, data.schoolId));
export const backupTables = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school)
  .handler(async ({ context, data }) => (await import("./erp.server")).backupTables(context.userId, data.schoolId));
export const backupPart = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ table: id, offset: num }))
  .handler(async ({ context, data }) => (await import("./erp.server")).backupPart(context.userId, data));
