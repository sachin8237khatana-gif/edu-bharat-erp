import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

function clean(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

export const dailyHome = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: clean((input as { schoolId?: string })?.schoolId, 80) }))
  .handler(async ({ context, data }) => {
    const { dailyHome: run } = await import("./daily.server");
    return run(context.userId, data.schoolId);
  });

export const makePickupCode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { makePickupCode: run } = await import("./daily.server");
    return run(context.userId);
  });

export const verifyPickupCode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; code?: string };
    return { schoolId: clean(body.schoolId, 80), code: clean(body.code, 4) };
  })
  .handler(async ({ context, data }) => {
    const { verifyPickupCode: run } = await import("./daily.server");
    return run(context.userId, data.schoolId, data.code);
  });

export const addPtmSlot = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; day?: string; label?: string };
    return { schoolId: clean(body.schoolId, 80), day: clean(body.day, 10), label: clean(body.label, 40) };
  })
  .handler(async ({ context, data }) => {
    const { addPtmSlot: run } = await import("./daily.server");
    return run(context.userId, data.schoolId, data.day, data.label);
  });

export const bookPtm = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ slotId: clean((input as { slotId?: string })?.slotId, 80) }))
  .handler(async ({ context, data }) => {
    const { bookPtm: run } = await import("./daily.server");
    return run(context.userId, data.slotId);
  });

export const openSlots = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { openSlots: run } = await import("./daily.server");
    return run(context.userId);
  });

export const practicePlan = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { practicePlan: run } = await import("./daily.server");
    return run(context.userId);
  });

export const fileTicket = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ body: clean((input as { body?: string })?.body, 500) }))
  .handler(async ({ context, data }) => {
    const { fileTicket: run } = await import("./daily.server");
    return run(context.userId, data.body);
  });

export const listTickets = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { listTickets: run } = await import("./daily.server");
    return run(context.userId);
  });

export const closeTicket = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ ticketId: clean((input as { ticketId?: string })?.ticketId, 80) }))
  .handler(async ({ context, data }) => {
    const { closeTicket: run } = await import("./daily.server");
    return run(context.userId, data.ticketId);
  });
