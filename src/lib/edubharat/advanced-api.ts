import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

function clean(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

export const campusHome = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: clean((input as { schoolId?: string })?.schoolId, 80) }))
  .handler(async ({ context, data }) => {
    const { campusHome: run } = await import("./advanced.server");
    return run(context.userId, data.schoolId);
  });

export const saveRecognition = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), recognitionNo: clean(body.recognitionNo, 40), affiliation: clean(body.affiliation, 80), expires: clean(body.expires, 10) };
  })
  .handler(async ({ context, data }) => {
    const { saveRecognition: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const addBusStop = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), routeId: clean(body.routeId, 80), name: clean(body.name, 80) };
  })
  .handler(async ({ context, data }) => {
    const { addBusStop: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const recordBoarding = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), learnerId: clean(body.learnerId, 80), routeId: clean(body.routeId, 80), kind: clean(body.kind, 10), stopName: clean(body.stopName, 80) };
  })
  .handler(async ({ context, data }) => {
    const { recordBoarding: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const loanBook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), bookId: clean(body.bookId, 80), learnerId: clean(body.learnerId, 80) };
  })
  .handler(async ({ context, data }) => {
    const { loanBook: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const returnBook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), loanId: clean(body.loanId, 80) };
  })
  .handler(async ({ context, data }) => {
    const { returnBook: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const addCalendarItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), title: clean(body.title, 120), day: clean(body.day, 10), kind: clean(body.kind, 20) };
  })
  .handler(async ({ context, data }) => {
    const { addCalendarItem: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const markStaffDay = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), staffId: clean(body.staffId, 80), status: clean(body.status, 10) };
  })
  .handler(async ({ context, data }) => {
    const { markStaffDay: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const addConcession = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), learnerId: clean(body.learnerId, 80), title: clean(body.title, 80), rupees: Math.max(0, Math.min(100000, Number(body.rupees) || 0)) };
  })
  .handler(async ({ context, data }) => {
    const { addConcession: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const savePickup = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), learnerId: clean(body.learnerId, 80), pickupName: clean(body.pickupName, 80), pickupPhone: clean(body.pickupPhone, 15), note: clean(body.note, 160) };
  })
  .handler(async ({ context, data }) => {
    const { savePickup: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const fileIncident = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), learnerId: clean(body.learnerId, 80), kind: clean(body.kind, 20), body: clean(body.body, 500) };
  })
  .handler(async ({ context, data }) => {
    const { fileIncident: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const closeIncident = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), incidentId: clean(body.incidentId, 80) };
  })
  .handler(async ({ context, data }) => {
    const { closeIncident: run } = await import("./advanced.server");
    return run(context.userId, data);
  });

export const familyCampus = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { familyCampus: run } = await import("./advanced.server");
    return run(context.userId);
  });

export const meritList = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return { schoolId: clean(body.schoolId, 80), classLabel: clean(body.classLabel, 20) };
  })
  .handler(async ({ context, data }) => {
    const { meritList: run } = await import("./advanced.server");
    return run(context.userId, data.schoolId, data.classLabel);
  });
