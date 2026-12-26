import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** The login door. All but the last two run before anyone is signed in; the limits on wrong tries are in entry.server.ts. */
const org = z.object({ orgCode: z.string().max(20) });
const word = z.string().trim().max(40).default("");
const role = z.enum(["parent", "student"]);

export const schoolDoor = createServerFn({ method: "POST" }).validator(org).handler(async ({ data }) => (await import("./entry.server")).schoolDoor(data.orgCode));
export const studentCheck = createServerFn({ method: "POST" }).validator(org.extend({ register: word, classLabel: word, dob: word })).handler(async ({ data }) => (await import("./entry.server")).studentCheck(data));
export const studentPassword = createServerFn({ method: "POST" }).validator(z.object({ ticket: z.string().max(80), password: z.string().max(72) })).handler(async ({ data }) => (await import("./entry.server")).studentPassword(data));
export const studentEmail = createServerFn({ method: "POST" }).validator(org.extend({ register: word, password: z.string().max(72) })).handler(async ({ data }) => (await import("./entry.server")).studentEmail(data));
export const codeSend = createServerFn({ method: "POST" }).validator(org.extend({ role, who: word, classLabel: word, lang: z.enum(["en", "hi"]).default("hi") })).handler(async ({ data }) => (await import("./entry.server")).codeSend(data));
export const codeCheck = createServerFn({ method: "POST" }).validator(org.extend({ role, id: word, code: z.string().max(12) })).handler(async ({ data }) => (await import("./entry.server")).codeCheck(data));
export const newPassword = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ password: z.string().max(72) })).handler(async ({ context, data }) => (await import("./entry.server")).newPassword(context.userId, data.password));
export const studentSlips = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ schoolId: z.string().max(80), classLabel: word })).handler(async ({ context, data }) => (await import("./entry.server")).studentSlips(context.userId, data));
