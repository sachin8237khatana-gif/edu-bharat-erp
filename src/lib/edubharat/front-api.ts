import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

/** Wrappers for the first page and its owner's desk. The first two are open to a visitor; the rest check the platform owner in front.server.ts. */
const line = z.string().max(700).default("");
const price = z.object({ price: z.string().max(60), note: z.string().max(120) });

export const openFront = createServerFn({ method: "GET" }).handler(async () => (await import("./front.server")).openFront());
export const askDemo = createServerFn({ method: "POST" }).validator(z.object({ name: line, school: line, phone: line, city: line, students: line, message: line, website: line })).handler(async ({ data }) => (await import("./front.server")).askDemo(data));
export const frontDesk = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(async ({ context }) => (await import("./front.server")).frontDesk(context.userId));
export const saveFront = createServerFn({ method: "POST" }).middleware([authMiddleware])
  .validator(z.object({ whatsapp: line, phone: line, email: line, address: line, prices: z.object({ basic: price, standard: price, premium: price }), quotes: z.array(z.object({ words: line, name: line, role: line, school: line })).max(6) }))
  .handler(async ({ context, data }) => (await import("./front.server")).saveFront(context.userId, data));
export const markAsk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ id: z.string().max(80), done: z.boolean() })).handler(async ({ context, data }) => (await import("./front.server")).markAsk(context.userId, data));
export const saveFrontPhoto = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(z.object({ name: z.string().max(20), image: z.string().max(720_000) })).handler(async ({ context, data }) => (await import("./front.server")).saveFrontPhoto(context.userId, data));
