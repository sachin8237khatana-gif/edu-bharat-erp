import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

function clean(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

function logoValue(value: string): string {
  if (value.startsWith("https://") && value.length < 500) return value;
  if (value.startsWith("data:image/") && value.length < 180_000) return value;
  return "";
}

/** Browser-safe RPC wrappers. Server work, including password hashing, lives in platform-api.server.ts. */
export const openOwnerAccount = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const body = input as { email?: string; password?: string; name?: string };
    return {
      email: clean(body.email, 120).toLowerCase(),
      password: String(body.password ?? ""),
      name: clean(body.name, 80) || "Platform owner",
    };
  })
  .handler(async ({ data }) => {
    const { openOwnerAccount: run } = await import("./platform-api.server");
    return run(data);
  });

export const listLiveSchools = createServerFn({ method: "GET" }).handler(async () => {
  const { listLiveSchools: run } = await import("./platform-api.server");
  return run();
});

export const lookupOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ orgCode: String((input as { orgCode?: string })?.orgCode ?? "") }))
  .handler(async ({ data }) => {
    const { lookupOrg: run } = await import("./platform-api.server");
    return run(data.orgCode);
  });

export const submitSchoolRequest = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return {
      schoolName: clean(body.schoolName, 80),
      principalName: clean(body.principalName, 80),
      city: clean(body.city, 60),
      mobile: clean(body.mobile, 15),
      email: clean(body.email, 120).toLowerCase(),
      message: clean(body.message, 500),
      logoUrl: logoValue(String(body.logoUrl ?? "")),
    };
  })
  .handler(async ({ data }) => {
    const { submitSchoolRequest: run } = await import("./platform-api.server");
    return run(data);
  });

export const superAdminHome = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { superAdminHome: run } = await import("./platform-api.server");
    return run(context.userId);
  });

export const approveSchool = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return {
      requestId: clean(body.requestId, 80),
      board: body.board === "cbse" ? "cbse" : "rbse",
      color: clean(body.color, 20) || "#145A41",
      coverUrl: clean(body.coverUrl, 400),
      teacher: body.teacher !== false,
      parent: body.parent !== false,
      student: body.student !== false,
      driver: body.driver === true,
    };
  })
  .handler(async ({ context, data }) => {
    const { approveSchool: run } = await import("./platform-api.server");
    return run(context.userId, data);
  });

export const rejectSchool = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ requestId: clean((input as { requestId?: string })?.requestId, 80) }))
  .handler(async ({ context, data }) => {
    const { rejectSchool: run } = await import("./platform-api.server");
    return run(context.userId, data.requestId);
  });

export const addSchool = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return {
      name: clean(body.name, 80),
      principal: clean(body.principal, 80),
      email: clean(body.email, 120).toLowerCase(),
      mobile: clean(body.mobile, 15),
      city: clean(body.city, 60),
      board: body.board === "cbse" ? "cbse" : "rbse",
      color: clean(body.color, 20) || "#145A41",
      coverUrl: clean(body.coverUrl, 400),
      logoUrl: logoValue(String(body.logoUrl ?? "")),
    };
  })
  .handler(async ({ context, data }) => {
    const { addSchool: run } = await import("./platform-api.server");
    return run(context.userId, data);
  });

export const setSchoolLive = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; live?: boolean };
    return { schoolId: clean(body.schoolId, 80), live: Boolean(body.live) };
  })
  .handler(async ({ context, data }) => {
    const { setSchoolLive: run } = await import("./platform-api.server");
    return run(context.userId, data.schoolId, data.live);
  });

export const resolveTeacher = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const body = input as { orgCode?: string; teacherId?: string };
    return { orgCode: String(body.orgCode ?? ""), teacherId: clean(body.teacherId, 20).toUpperCase() };
  })
  .handler(async ({ data }) => {
    const { resolveTeacher: run } = await import("./platform-api.server");
    return run(data.orgCode, data.teacherId);
  });

export const resolveFamily = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const body = input as { orgCode?: string; phone?: string; code?: string; role?: string };
    const role = body.role === "student" ? "student" : "parent";
    return {
      orgCode: String(body.orgCode ?? ""),
      phone: String(body.phone ?? "").replace(/\D/g, "").slice(-10),
      code: clean(body.code, 40),
      role,
    } as const;
  })
  .handler(async ({ data }) => {
    const { resolveFamily: run } = await import("./platform-api.server");
    return run(data);
  });

export const markPasswordChanged = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { markPasswordChanged: run } = await import("./platform-api.server");
    return run(context.userId);
  });

export const seedPrinceSchool = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { seedPrinceSchool: run } = await import("./platform-api.server");
    return run(context.userId);
  });

export const submitAdmission = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    const orgCodes = Array.isArray(body.orgCodes) ? body.orgCodes.map((item) => clean(item, 16)).filter(Boolean).slice(0, 5) : [];
    return {
      orgCodes,
      studentName: clean(body.studentName, 80),
      dob: clean(body.dob, 10),
      gender: clean(body.gender, 20),
      fatherName: clean(body.fatherName, 80),
      motherName: clean(body.motherName, 80),
      phone: String(body.phone ?? "").replace(/\D/g, "").slice(-10),
      address: clean(body.address, 240),
      previousSchool: clean(body.previousSchool, 120),
      previousClass: clean(body.previousClass, 20),
      applyingClass: clean(body.applyingClass, 20),
      documentNote: clean(body.documentNote, 400),
    };
  })
  .handler(async ({ data }) => {
    const { submitAdmission: run } = await import("./platform-api.server");
    return run(data);
  });

export const trackAdmission = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const body = input as { number?: string; phone?: string };
    return { number: clean(body.number, 20), phone: String(body.phone ?? "").replace(/\D/g, "").slice(-10) };
  })
  .handler(async ({ data }) => {
    const { trackAdmission: run } = await import("./platform-api.server");
    return run(data.number, data.phone);
  });

export const officeAdmissions = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: clean((input as { schoolId?: string })?.schoolId, 80) }))
  .handler(async ({ context, data }) => {
    const { officeAdmissions: run } = await import("./platform-api.server");
    return run(context.userId, data.schoolId);
  });

export const saveAdmissionSettings = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as Record<string, unknown>;
    return {
      schoolId: clean(body.schoolId, 80),
      openOn: clean(body.openOn, 10),
      closeOn: clean(body.closeOn, 10),
      classes: clean(body.classes, 200),
      seats: Math.max(0, Math.min(5000, Number(body.seats) || 0)),
      feeRupees: Math.max(0, Math.min(1_000_000, Number(body.feeRupees) || 0)),
      instructions: clean(body.instructions, 500),
      documents: clean(body.documents, 300),
    };
  })
  .handler(async ({ context, data }) => {
    const { saveAdmissionSettings: run } = await import("./platform-api.server");
    return run(context.userId, data);
  });

export const decideAdmission = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; applicationId?: string; status?: string };
    return { schoolId: clean(body.schoolId, 80), applicationId: clean(body.applicationId, 80), status: clean(body.status, 20) };
  })
  .handler(async ({ context, data }) => {
    const { decideAdmission: run } = await import("./platform-api.server");
    return run(context.userId, data);
  });
