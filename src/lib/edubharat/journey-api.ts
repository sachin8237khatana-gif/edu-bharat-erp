import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** Wrappers for admissions, enquiries and certificates. Who may do what is decided in journey.server.ts. */
const id = z.string().trim().max(80);
const line = z.string().trim().max(400).default("");
const date = z.string().max(10).default("");
const num = z.coerce.number().finite();
const school = z.object({ schoolId: id });
const org = z.object({ orgCode: z.string().max(20) });
const slip = z.object({ number: z.string().max(20), phone: z.string().max(20) });
const kind = z.enum(["tc", "bonafide", "character", "fee"]);

export const admissionInfo = createServerFn({ method: "POST" }).validator(org).handler(async ({ data }) => (await import("./journey.server")).admissionInfo(data.orgCode));
export const submitAdmission = createServerFn({ method: "POST" })
  .validator(org.extend({ studentName: line, dob: date, gender: line, fatherName: line, motherName: line, phone: line, address: line, previousSchool: line, previousClass: line, applyingClass: line, documentNote: line, agreed: z.boolean(), papers: z.array(z.object({ kind: id, image: z.string().max(560_000) })).max(4).default([]) }))
  .handler(async ({ data }) => (await import("./journey.server")).submitAdmission(data));
export const trackAdmission = createServerFn({ method: "POST" }).validator(slip).handler(async ({ data }) => (await import("./journey.server")).trackAdmission(data.number, data.phone));
export const withdrawAdmission = createServerFn({ method: "POST" }).validator(slip).handler(async ({ data }) => (await import("./journey.server")).withdrawAdmission(data.number, data.phone));

export const admissionDesk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./journey.server")).admissionDesk(context.userId, data.schoolId));
export const admissionPaper = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id })).handler(async ({ context, data }) => (await import("./journey.server")).admissionPaper(context.userId, data));
export const saveAdmissionSettings = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ openOn: date, closeOn: date, classes: line, seats: num, feeRupees: num, instructions: z.string().max(500), documents: line }))
  .handler(async ({ context, data }) => (await import("./journey.server")).saveAdmissionSettings(context.userId, data));
export const decideAdmission = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id, status: id, section: line, reply: line })).handler(async ({ context, data }) => (await import("./journey.server")).decideAdmission(context.userId, data));
export const saveEnquiry = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ id: id.default(""), child: line, parent: line, phone: line, classLabel: line, source: line, note: line, status: id.default("new"), follow: date }))
  .handler(async ({ context, data }) => (await import("./journey.server")).saveEnquiry(context.userId, data));

export const certificateDesk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school).handler(async ({ context, data }) => (await import("./journey.server")).certificateDesk(context.userId, data.schoolId));
export const certificateDraft = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ learnerId: id, kind })).handler(async ({ context, data }) => (await import("./journey.server")).certificateDraft(context.userId, data));
export const giveCertificate = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ learnerId: id, kind, reason: line, conduct: line, result: line, purpose: line, leavingOn: date, anyway: z.boolean().default(false) }))
  .handler(async ({ context, data }) => (await import("./journey.server")).giveCertificate(context.userId, data));
export const bringBack = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(school.extend({ learnerId: id })).handler(async ({ context, data }) => (await import("./journey.server")).bringBack(context.userId, data));
