import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { DEMO_STEPS } from "./demo";

export const demoSchool = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(async ({ context }) => (await import("./demo.server")).demoSchool(context.userId));
export const demoStep = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ step: z.enum(DEMO_STEPS) })).handler(async ({ context, data }) => (await import("./demo.server")).demoStep(context.userId, data.step));
export const removeDemo = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(async ({ context }) => (await import("./demo.server")).removeDemo(context.userId));
