import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { canStoreKeys, encryptSecret, keyHint } from "./crypto";
import { writesAllowed } from "./domain";
import { noteEvent } from "./events";
import { attendanceCode, completeChat, readAttendanceCode } from "./gateway";
import {
  DOC_CATEGORIES,
  MAX_DOC_BYTES,
  allowedMime,
  draftsFromScan,
  emptyDraft,
  extractJson,
  isDocCategory,
  maskSensitive,
  readBackup,
  type DocCategory,
  type StudentDraft,
} from "./office";

type Row = Record<string, unknown>;

function asNum(value: unknown): number {
  return Number(value ?? 0);
}

async function roleOf(sql: Sql, userId: string, schoolId: string) {
  const owned = await sql<{ id: string }>`select id from schools where id = ${schoolId} and owner_user_id = ${userId}`;
  if (owned[0]) return "owner" as const;
  const mem = await sql<{ role: string }>`select role from memberships where school_id = ${schoolId} and user_id = ${userId}`;
  for (const role of ["school", "teacher", "parent", "student"] as const) {
    if (mem.some((row) => row.role === role)) return role;
  }
  return null;
}

function assertDesk(role: string | null) {
  if (role !== "owner" && role !== "school") throw new Error("Only the school office can do that.");
}

async function schoolRow(sql: Sql, schoolId: string) {
  const rows = await sql<Row>`select * from schools where id = ${schoolId}`;
  if (!rows[0]) throw new Error("School not found");
  const today = await sql<{ today: string }>`select current_date::text as today`;
  const end = rows[0].trial_ends_on ? String(rows[0].trial_ends_on).slice(0, 10) : null;
  if (!writesAllowed(String(rows[0].status), end, String(today[0]?.today ?? "").slice(0, 10))) {
    throw new Error(
      String(rows[0].status) === "suspended"
        ? "This campus is suspended."
        : "This campus trial has ended. New records are paused until the plan is renewed.",
    );
  }
  return rows[0];
}

async function learnerInSchool(sql: Sql, learnerId: string, schoolId: string) {
  const rows = await sql<Row>`select * from learners where id = ${learnerId} and school_id = ${schoolId}`;
  if (!rows[0]) throw new Error("Student not found");
  return rows[0];
}

function linked(role: string, learner: Row, userId: string) {
  if (role === "owner" || role === "school" || role === "teacher") return true;
  if (role === "parent" && learner.guardian_user_id === userId) return true;
  if (role === "student" && learner.linked_user_id === userId) return true;
  return false;
}

async function admin(sql: Sql, userId: string) {
  const rows = await sql<{ is_platform_admin: boolean }>`select is_platform_admin from profiles where user_id = ${userId}`;
  return rows[0]?.is_platform_admin === true;
}

function draftOf(input: unknown): StudentDraft {
  const body = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const draft = emptyDraft();
  for (const key of Object.keys(draft) as (keyof StudentDraft)[]) {
    const value = body[key];
    if (typeof value === "string") draft[key] = value.trim().slice(0, 200);
  }
  return draft;
}

async function insertLearner(sql: Sql, school: Row, draft: StudentDraft) {
  const schoolId = String(school.id);
  const count = await sql<{ n: number }>`select count(*)::int as n from learners where school_id = ${schoolId}`;
  if (asNum(count[0]?.n) >= asNum(school.student_cap)) throw new Error("This plan's student limit is full");
  const id = crypto.randomUUID();
  const roll = draft.rollNo || String(asNum(count[0]?.n) + 1);
  await sql`
    insert into learners (
      id, school_id, owner_user_id, name, class_label, section, roll_no, guardian_name, guardian_phone,
      board_id, stream, consent_on, sample, dob, gender, address, mother_name, previous_school
    ) values (
      ${id}, ${schoolId}, ${String(school.owner_user_id)}, ${draft.name}, ${draft.classLabel || "1"},
      ${draft.section || "A"}, ${roll}, ${draft.fatherName || "Guardian"}, ${draft.phone || ""},
      ${String(school.board_id)}, ${null}, current_date, ${false}, ${draft.dob}, ${draft.gender},
      ${draft.address}, ${draft.motherName}, ${draft.previousSchool}
    )
  `;
  return id;
}

export const scanRegister = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; images?: string[] };
    const images = Array.isArray(body?.images) ? body.images.slice(0, 5) : [];
    if (!body?.schoolId || images.length === 0) throw new Error("Add a photo of the register first");
    for (const image of images) {
      if (typeof image !== "string" || !image.startsWith("data:image/") || image.length > 1_500_000) {
        throw new Error("Use a smaller photo");
      }
    }
    return { schoolId: body.schoolId.slice(0, 80), images };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const role = await roleOf(sql, context.userId, data.schoolId);
    if (role !== "owner" && role !== "school" && role !== "teacher") throw new Error("Only staff can scan a register.");
    await schoolRow(sql, data.schoolId);
    const batchId = crypto.randomUUID();
    const drafts: StudentDraft[] = [];
    for (const image of data.images) {
      const result = await completeChat(sql, {
        userId: context.userId,
        schoolId: data.schoolId,
        alias: "vision_scan",
        purpose: "register-scan",
        maxTokens: 900,
        messages: [{
          role: "user",
          content: [
            { type: "text", text: "Read every student row in this page." },
            { type: "image_url", image_url: { url: image } },
          ],
        }],
      });
      if (!result.ok) return { ok: false as const, error: result.error, drafts };
      try {
        drafts.push(...draftsFromScan(extractJson(result.text)));
      } catch {
        return { ok: false as const, error: "The photo was read, but no student rows could be listed. Try a closer photo.", drafts };
      }
    }
    await sql`
      insert into scan_batches (id, school_id, created_by, page_count)
      values (${batchId}, ${data.schoolId}, ${context.userId}, ${data.images.length})
    `;
    for (const [index, draft] of drafts.entries()) {
      await sql`
        insert into scan_rows (
          id, batch_id, school_id, page_no, name, father_name, mother_name, dob, gender,
          class_label, address, phone, previous_school, status
        ) values (
          ${crypto.randomUUID()}, ${batchId}, ${data.schoolId}, ${index + 1}, ${draft.name}, ${draft.fatherName},
          ${draft.motherName}, ${draft.dob}, ${draft.gender}, ${draft.classLabel}, ${draft.address},
          ${draft.phone}, ${draft.previousSchool}, ${"draft"}
        )
      `;
    }
    return { ok: true as const, batchId, drafts };
  });

export const confirmScan = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; batchId?: string; rows?: unknown[]; consent?: boolean };
    if (body?.consent !== true) throw new Error("Confirm that the paper register has a guardian signature or the office has consent.");
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 80).map(draftOf) : [];
    if (!body.schoolId || !body.batchId || rows.length === 0) throw new Error("Nothing to save");
    return { schoolId: body.schoolId.slice(0, 80), batchId: body.batchId.slice(0, 80), rows };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    assertDesk(await roleOf(sql, context.userId, data.schoolId));
    const school = await schoolRow(sql, data.schoolId);
    const batch = await sql`select id from scan_batches where id = ${data.batchId} and school_id = ${data.schoolId}`;
    if (!batch[0]) throw new Error("Scan was not found");
    const ids: string[] = [];
    for (const draft of data.rows) {
      if (!draft.name || !draft.classLabel) continue;
      ids.push(await insertLearner(sql, school, draft));
    }
    await sql`update scan_rows set status = ${"saved"} where batch_id = ${data.batchId}`;
    await noteEvent(sql, {
      schoolId: data.schoolId,
      actorUserId: context.userId,
      entityType: "scan",
      entityId: data.batchId,
      audience: "office",
      summary: `Register scan confirmed, ${ids.length} students saved`,
    });
    return { ok: true as const, saved: ids.length };
  });

export const importStudents = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; rows?: unknown[]; consent?: boolean };
    if (body?.consent !== true) throw new Error("Tick the consent box before the list is saved.");
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 300).map(draftOf) : [];
    if (!body.schoolId || rows.length === 0) throw new Error("Nothing to import");
    return { schoolId: body.schoolId.slice(0, 80), rows };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    assertDesk(await roleOf(sql, context.userId, data.schoolId));
    const school = await schoolRow(sql, data.schoolId);
    let saved = 0;
    const skipped: string[] = [];
    for (const draft of data.rows) {
      if (!draft.name || !draft.classLabel || !draft.fatherName) {
        skipped.push(draft.name || "Blank row");
        continue;
      }
      try {
        await insertLearner(sql, school, draft);
        saved += 1;
      } catch (error) {
        skipped.push(`${draft.name}: ${error instanceof Error ? error.message : "skipped"}`);
      }
    }
    return { ok: true as const, saved, skipped };
  });

export const importDeskData = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; kind?: string; rows?: unknown[]; consent?: boolean };
    if (body?.consent !== true) throw new Error("Tick the consent box before the list is saved.");
    if (body?.kind !== "staff" && body?.kind !== "fees" && body?.kind !== "marks") throw new Error("Choose staff, fees, or marks");
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 300) : [];
    if (!body.schoolId || rows.length === 0) throw new Error("Nothing to import");
    return { schoolId: body.schoolId.slice(0, 80), kind: body.kind, rows };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    assertDesk(await roleOf(sql, context.userId, data.schoolId));
    const school = await schoolRow(sql, data.schoolId);
    const learners = await sql<Row>`select id, name, roll_no, class_label from learners where school_id = ${data.schoolId}`;
    const match = (token: string) => {
      const key = token.trim().toLowerCase();
      return learners.find((row) => String(row.roll_no).toLowerCase() === key || String(row.name).toLowerCase() === key);
    };
    let saved = 0;
    const skipped: string[] = [];
    if (data.kind === "staff") {
      for (const raw of data.rows) {
        const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
        const name = String(row.name ?? "").trim().slice(0, 80);
        if (!name) {
          skipped.push("Blank staff row");
          continue;
        }
        await sql`
          insert into staff (id, school_id, owner_user_id, name, role_title, subjects, assigned_classes)
          values (
            ${crypto.randomUUID()}, ${data.schoolId}, ${String(school.owner_user_id)}, ${name},
            ${String(row.roleTitle ?? "Teacher").slice(0, 40)}, ${String(row.subjects ?? "General").slice(0, 80)}, ${"*"}
          )
        `;
        saved += 1;
      }
    }
    if (data.kind === "fees") {
      for (const raw of data.rows) {
        const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
        const learner = match(String(row.student ?? ""));
        const title = String(row.title ?? "").trim().slice(0, 80);
        const rupees = Number(row.rupees);
        if (!learner || !title || !Number.isFinite(rupees) || rupees <= 0) {
          skipped.push(String(row.student ?? "Fee row"));
          continue;
        }
        const existing = await sql`
          select id from fee_invoices
          where school_id = ${data.schoolId} and learner_id = ${String(learner.id)} and title = ${title} and status <> ${"paid"}
        `;
        if (existing[0]) {
          skipped.push(`${title}: already open`);
          continue;
        }
        await sql`
          insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status)
          values (
            ${crypto.randomUUID()}, ${data.schoolId}, ${String(school.owner_user_id)}, ${String(learner.id)},
            ${title}, ${Math.round(rupees * 100)}, ${"pending"}
          )
        `;
        saved += 1;
      }
    }
    if (data.kind === "marks") {
      for (const raw of data.rows) {
        const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
        const learner = match(String(row.student ?? ""));
        const exam = String(row.exam ?? "").trim().slice(0, 80);
        const subject = String(row.subject ?? "General").trim().slice(0, 40) || "General";
        const marks = Math.round(Number(row.marks));
        const maxMarks = Math.round(Number(row.maxMarks || 100));
        if (!learner || !exam || !Number.isFinite(marks) || marks < 0 || marks > maxMarks) {
          skipped.push(String(row.student ?? "Marks row"));
          continue;
        }
        const classLabel = String(row.classLabel || learner.class_label || "1").slice(0, 20);
        const found = await sql<{ id: string }>`
          select id from assessments
          where school_id = ${data.schoolId} and title = ${exam} and subject = ${subject} and class_label = ${classLabel}
          limit 1
        `;
        const assessmentId = found[0]?.id ?? crypto.randomUUID();
        if (!found[0]) {
          await sql`
            insert into assessments (id, school_id, owner_user_id, title, subject, class_label, kind, max_marks)
            values (
              ${assessmentId}, ${data.schoolId}, ${String(school.owner_user_id)}, ${exam}, ${subject}, ${classLabel}, ${"import"}, ${maxMarks}
            )
          `;
        }
        await sql`
          insert into assessment_scores (id, assessment_id, learner_id, school_id, owner_user_id, marks)
          values (
            ${crypto.randomUUID()}, ${assessmentId}, ${String(learner.id)}, ${data.schoolId}, ${String(school.owner_user_id)}, ${marks}
          )
          on conflict (assessment_id, learner_id) do update set marks = ${marks}
        `;
        saved += 1;
      }
    }
    return { ok: true as const, saved, skipped };
  });

export const saveUpi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; upiId?: string; upiName?: string };
    return {
      schoolId: String(body?.schoolId ?? "").slice(0, 80),
      upiId: String(body?.upiId ?? "").trim().toLowerCase().slice(0, 60),
      upiName: String(body?.upiName ?? "").trim().slice(0, 40),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    assertDesk(await roleOf(sql, context.userId, data.schoolId));
    await schoolRow(sql, data.schoolId);
    await sql`update schools set upi_id = ${data.upiId}, upi_name = ${data.upiName} where id = ${data.schoolId}`;
    return { ok: true as const };
  });

export const cardCode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; learnerId?: string };
    return { schoolId: String(body?.schoolId ?? "").slice(0, 80), learnerId: String(body?.learnerId ?? "").slice(0, 80) };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const role = await roleOf(sql, context.userId, data.schoolId);
    if (!role) throw new Error("You cannot open this card.");
    const learner = await learnerInSchool(sql, data.learnerId, data.schoolId);
    if (!linked(role, learner, context.userId)) throw new Error("This student record is not linked to you");
    return { ok: true as const, code: attendanceCode(data.schoolId, data.learnerId) };
  });

export const markQr = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; code?: string };
    return { schoolId: String(body?.schoolId ?? "").slice(0, 80), code: String(body?.code ?? "").slice(0, 200) };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const role = await roleOf(sql, context.userId, data.schoolId);
    if (role !== "owner" && role !== "school" && role !== "teacher") throw new Error("Only staff can mark attendance.");
    const school = await schoolRow(sql, data.schoolId);
    const parsed = readAttendanceCode(data.code);
    if (!parsed || parsed.schoolId !== data.schoolId) throw new Error("This QR is not for this school.");
    await learnerInSchool(sql, parsed.learnerId, data.schoolId);
    await sql`
      insert into attendance_marks (id, school_id, owner_user_id, learner_id, day, status)
      values (${crypto.randomUUID()}, ${data.schoolId}, ${String(school.owner_user_id)}, ${parsed.learnerId}, current_date, ${"present"})
      on conflict (learner_id, day) do update set status = ${"present"}
    `;
    await noteEvent(sql, {
      schoolId: data.schoolId,
      actorUserId: context.userId,
      entityType: "attendance",
      entityId: parsed.learnerId,
      learnerId: parsed.learnerId,
      audience: "family",
      summary: "Marked present from the student card",
    });
    return { ok: true as const, learnerId: parsed.learnerId };
  });

export const markBulk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; learnerIds?: string[]; status?: string };
    const status = body?.status === "absent" || body?.status === "late" ? body.status : "present";
    const learnerIds = Array.isArray(body?.learnerIds) ? body.learnerIds.slice(0, 200).map((id) => String(id).slice(0, 80)) : [];
    return { schoolId: String(body?.schoolId ?? "").slice(0, 80), learnerIds, status };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const role = await roleOf(sql, context.userId, data.schoolId);
    if (role !== "owner" && role !== "school" && role !== "teacher") throw new Error("Only staff can mark attendance.");
    const school = await schoolRow(sql, data.schoolId);
    for (const learnerId of data.learnerIds) {
      await learnerInSchool(sql, learnerId, data.schoolId);
      await sql`
        insert into attendance_marks (id, school_id, owner_user_id, learner_id, day, status)
        values (${crypto.randomUUID()}, ${data.schoolId}, ${String(school.owner_user_id)}, ${learnerId}, current_date, ${data.status})
        on conflict (learner_id, day) do update set status = ${data.status}
      `;
      if (data.status !== "present") {
        await noteEvent(sql, {
          schoolId: data.schoolId,
          actorUserId: context.userId,
          entityType: "attendance",
          entityId: learnerId,
          learnerId,
          audience: "family",
          summary: `Marked ${data.status}`,
        });
      }
    }
    if (data.status === "present" && data.learnerIds.length > 0) {
      await noteEvent(sql, {
        schoolId: data.schoolId,
        actorUserId: context.userId,
        entityType: "attendance",
        audience: "staff",
        summary: `${data.learnerIds.length} students marked present`,
      });
    }
    return { ok: true as const, saved: data.learnerIds.length };
  });

export const listDocuments = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ learnerId: String((input as { learnerId?: string })?.learnerId ?? "").slice(0, 80), schoolId: String((input as { schoolId?: string })?.schoolId ?? "").slice(0, 80) }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const role = await roleOf(sql, context.userId, data.schoolId);
    if (!role) throw new Error("You cannot open these papers.");
    const learner = await learnerInSchool(sql, data.learnerId, data.schoolId);
    if (!linked(role, learner, context.userId)) throw new Error("This student record is not linked to you");
    const rows = await sql<Row>`
      select id, category, file_name, mime_type, size_bytes, status, rejection_reason, created_at
      from student_documents
      where learner_id = ${data.learnerId} and school_id = ${data.schoolId}
      order by created_at desc
    `;
    return rows.map((row) => ({
      id: String(row.id),
      category: String(row.category),
      fileName: maskSensitive(String(row.file_name)),
      mimeType: String(row.mime_type),
      size: asNum(row.size_bytes),
      status: String(row.status),
      rejectionReason: String(row.rejection_reason ?? ""),
      createdAt: String(row.created_at),
    }));
  });

export const uploadDocument = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; learnerId?: string; category?: string; fileName?: string; mime?: string; dataUrl?: string };
    if (!isDocCategory(String(body?.category))) throw new Error("Choose a document type");
    const dataUrl = String(body?.dataUrl ?? "");
    const match = dataUrl.match(/^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i);
    if (!match || !allowedMime(match[1].toLowerCase())) throw new Error("Use a JPG, PNG, or PDF");
    const payload = match[2].replace(/\s/g, "");
    const size = Math.floor((payload.length * 3) / 4);
    if (size < 32 || size > MAX_DOC_BYTES) throw new Error("That file is empty or larger than 1.2 MB");
    return {
      schoolId: String(body.schoolId ?? "").slice(0, 80),
      learnerId: String(body.learnerId ?? "").slice(0, 80),
      category: body.category as DocCategory,
      fileName: maskSensitive(String(body.fileName ?? "paper").slice(0, 120)),
      mime: match[1].toLowerCase(),
      dataUrl,
      size,
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const role = await roleOf(sql, context.userId, data.schoolId);
    if (!role) throw new Error("You cannot add papers here.");
    await schoolRow(sql, data.schoolId);
    const learner = await learnerInSchool(sql, data.learnerId, data.schoolId);
    if (!linked(role, learner, context.userId)) throw new Error("This student record is not linked to you");
    const id = crypto.randomUUID();
    await sql`
      insert into student_documents (
        id, school_id, learner_id, uploaded_by, category, file_key, file_name, mime_type, size_bytes, status, file_data
      ) values (
        ${id}, ${data.schoolId}, ${data.learnerId}, ${context.userId}, ${data.category}, ${crypto.randomUUID()},
        ${data.fileName}, ${data.mime}, ${data.size}, ${"pending"}, ${data.dataUrl}
      )
    `;
    await sql`
      insert into document_access_logs (id, document_id, school_id, user_id, action)
      values (${crypto.randomUUID()}, ${id}, ${data.schoolId}, ${context.userId}, ${"upload"})
    `;
    await noteEvent(sql, {
      schoolId: data.schoolId,
      actorUserId: context.userId,
      entityType: "document",
      entityId: id,
      learnerId: data.learnerId,
      audience: "family",
      summary: `Paper uploaded: ${data.category}`,
    });
    return { ok: true as const, id };
  });

export const openDocument = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: String((input as { schoolId?: string }).schoolId ?? "").slice(0, 80), documentId: String((input as { documentId?: string }).documentId ?? "").slice(0, 80) }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const role = await roleOf(sql, context.userId, data.schoolId);
    if (!role) throw new Error("You cannot open this paper.");
    const rows = await sql<Row>`select * from student_documents where id = ${data.documentId} and school_id = ${data.schoolId}`;
    if (!rows[0]) throw new Error("Paper not found");
    const learner = await learnerInSchool(sql, String(rows[0].learner_id), data.schoolId);
    if (!linked(role, learner, context.userId)) throw new Error("This student record is not linked to you");
    await sql`
      insert into document_access_logs (id, document_id, school_id, user_id, action)
      values (${crypto.randomUUID()}, ${data.documentId}, ${data.schoolId}, ${context.userId}, ${"open"})
    `;
    return {
      fileName: maskSensitive(String(rows[0].file_name)),
      mime: String(rows[0].mime_type),
      dataUrl: String(rows[0].file_data),
    };
  });

export const reviewDocument = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; documentId?: string; status?: string; reason?: string };
    if (body?.status !== "verified" && body?.status !== "rejected") throw new Error("Choose verified or rejected");
    return {
      schoolId: String(body.schoolId ?? "").slice(0, 80),
      documentId: String(body.documentId ?? "").slice(0, 80),
      status: body.status,
      reason: String(body.reason ?? "").slice(0, 200),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    assertDesk(await roleOf(sql, context.userId, data.schoolId));
    await schoolRow(sql, data.schoolId);
    if (data.status === "rejected" && !data.reason.trim()) throw new Error("Write why it was rejected");
    await sql`
      update student_documents set status = ${data.status}, rejection_reason = ${data.reason}
      where id = ${data.documentId} and school_id = ${data.schoolId}
    `;
    await sql`
      insert into document_access_logs (id, document_id, school_id, user_id, action)
      values (${crypto.randomUUID()}, ${data.documentId}, ${data.schoolId}, ${context.userId}, ${data.status})
    `;
    return { ok: true as const };
  });

export const exportBackup = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: String((input as { schoolId?: string }).schoolId ?? "").slice(0, 80) }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    assertDesk(await roleOf(sql, context.userId, data.schoolId));
    const school = await schoolRow(sql, data.schoolId);
    const learners = await sql<Row>`select * from learners where school_id = ${data.schoolId}`;
    const attendance = await sql<Row>`select learner_id, day, status from attendance_marks where school_id = ${data.schoolId}`;
    const invoices = await sql<Row>`select learner_id, title, amount_paise, status from fee_invoices where school_id = ${data.schoolId}`;
    const byId = new Map(learners.map((row) => [String(row.id), String(row.roll_no)]));
    return {
      version: 1 as const,
      schoolName: String(school.name),
      learners: learners.map((row) => ({
        name: String(row.name),
        classLabel: String(row.class_label),
        section: String(row.section),
        rollNo: String(row.roll_no),
        fatherName: String(row.guardian_name),
        motherName: String(row.mother_name ?? ""),
        dob: String(row.dob ?? ""),
        gender: String(row.gender ?? ""),
        address: String(row.address ?? ""),
        phone: String(row.guardian_phone),
        previousSchool: String(row.previous_school ?? ""),
      })),
      attendance: attendance.map((row) => ({ rollNo: byId.get(String(row.learner_id)) ?? "", day: String(row.day).slice(0, 10), status: String(row.status) })),
      invoices: invoices.map((row) => ({
        rollNo: byId.get(String(row.learner_id)) ?? "",
        title: String(row.title),
        amountRupees: asNum(row.amount_paise) / 100,
        status: String(row.status),
      })),
    };
  });

export const restoreBackup = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; json?: string; consent?: boolean };
    if (body?.consent !== true) throw new Error("Confirm this backup is your own school register.");
    const json = String(body?.json ?? "");
    if (json.length > 2_000_000) throw new Error("That backup is too large");
    return { schoolId: String(body.schoolId ?? "").slice(0, 80), file: readBackup(json) };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    assertDesk(await roleOf(sql, context.userId, data.schoolId));
    const school = await schoolRow(sql, data.schoolId);
    let saved = 0;
    const byRoll = new Map<string, string>();
    const existing = await sql<Row>`select id, roll_no from learners where school_id = ${data.schoolId}`;
    for (const row of existing) byRoll.set(String(row.roll_no).toLowerCase(), String(row.id));
    for (const draft of data.file.learners.slice(0, 300)) {
      const row = draftOf(draft);
      if (!row.name) continue;
      const id = await insertLearner(sql, school, row);
      if (row.rollNo) byRoll.set(row.rollNo.toLowerCase(), id);
      saved += 1;
    }
    let attendance = 0;
    for (const mark of data.file.attendance.slice(0, 2000)) {
      const learnerId = byRoll.get(String(mark.rollNo ?? "").toLowerCase());
      const status = mark.status === "absent" || mark.status === "late" ? mark.status : mark.status === "present" ? "present" : "";
      if (!learnerId || !status || !/^\d{4}-\d{2}-\d{2}$/.test(String(mark.day ?? "").slice(0, 10))) continue;
      await sql`
        insert into attendance_marks (id, school_id, owner_user_id, learner_id, day, status)
        values (${crypto.randomUUID()}, ${data.schoolId}, ${String(school.owner_user_id)}, ${learnerId}, ${String(mark.day).slice(0, 10)}, ${status})
        on conflict (learner_id, day) do update set status = ${status}
      `;
      attendance += 1;
    }
    let invoices = 0;
    for (const bill of data.file.invoices.slice(0, 500)) {
      const learnerId = byRoll.get(String(bill.rollNo ?? "").toLowerCase());
      const title = String(bill.title ?? "").trim().slice(0, 80);
      const rupees = Number(bill.amountRupees);
      if (!learnerId || !title || !Number.isFinite(rupees) || rupees <= 0) continue;
      const open = await sql`
        select id from fee_invoices
        where school_id = ${data.schoolId} and learner_id = ${learnerId} and title = ${title}
      `;
      if (open[0]) continue;
      await sql`
        insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status)
        values (
          ${crypto.randomUUID()}, ${data.schoolId}, ${String(school.owner_user_id)}, ${learnerId},
          ${title}, ${Math.round(rupees * 100)}, ${bill.status === "paid" ? "paid" : "pending"}
        )
      `;
      invoices += 1;
    }
    return { ok: true as const, saved, attendance, invoices };
  });

export const saveAiProvider = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { providerName?: string; baseUrl?: string; apiKey?: string; model?: string; alias?: string; priority?: number };
    const baseUrl = String(body?.baseUrl ?? "").trim();
    if (!baseUrl.startsWith("https://")) throw new Error("The address must start with https://");
    return {
      providerName: String(body?.providerName ?? "openai").slice(0, 40),
      baseUrl: baseUrl.replace(/\/$/, "").slice(0, 160),
      apiKey: String(body?.apiKey ?? "").trim(),
      model: String(body?.model ?? "").trim().slice(0, 80),
      alias: String(body?.alias ?? "smart_teacher").trim().slice(0, 40),
      priority: Math.max(1, Math.min(99, Number(body?.priority) || 10)),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (!(await admin(sql, context.userId))) throw new Error("Only a platform admin can change AI settings");
    if (!canStoreKeys()) throw new Error("The host has not set EDU_BHARAT_KEY_SECRET, so a new API key cannot be saved.");
    if (data.apiKey.length < 8) throw new Error("Paste the provider key once. It is encrypted and not shown again.");
    const id = crypto.randomUUID();
    await sql`
      insert into ai_providers (id, school_id, provider_name, key_ciphertext, key_hint, base_url, is_active, priority)
      values (${id}, ${null}, ${data.providerName}, ${encryptSecret(data.apiKey)}, ${keyHint(data.apiKey)}, ${data.baseUrl}, ${true}, ${data.priority})
    `;
    if (data.model) {
      await sql`
        insert into ai_models (id, provider_id, model_name, alias, priority, is_active)
        values (${crypto.randomUUID()}, ${id}, ${data.model}, ${data.alias}, ${data.priority}, ${true})
      `;
    }
    return { ok: true as const, hint: keyHint(data.apiKey) };
  });

export const saveAiPrompt = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { promptKey?: string; template?: string };
    const template = String(body?.template ?? "").trim();
    if (template.length < 20 || template.length > 4000) throw new Error("Write a short prompt, under 4000 characters");
    return { promptKey: String(body?.promptKey ?? "smart_teacher").slice(0, 40), template };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (!(await admin(sql, context.userId))) throw new Error("Only a platform admin can change prompts");
    await sql`update ai_prompts set is_active = false where prompt_key = ${data.promptKey} and school_id is null`;
    await sql`
      insert into ai_prompts (id, school_id, prompt_key, template_text, version, is_active)
      values (${crypto.randomUUID()}, ${null}, ${data.promptKey}, ${data.template}, ${1}, ${true})
    `;
    return { ok: true as const };
  });

export const setSchoolState = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { schoolId?: string; status?: string; cap?: number };
    return {
      schoolId: String(body?.schoolId ?? "").slice(0, 80),
      status: body?.status === "suspended" ? "suspended" : "trial",
      cap: Math.max(1, Math.min(5000, Number(body?.cap) || 200)),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (!(await admin(sql, context.userId))) throw new Error("Only a platform admin can change a campus");
    await sql`
      update schools
      set student_cap = ${data.cap},
          status = case
            when ${data.status === "suspended"} then 'suspended'
            when status = 'suspended' then 'trial'
            else status
          end
      where id = ${data.schoolId}
    `;
    return { ok: true as const };
  });

export const aiDesk = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    if (!(await admin(sql, context.userId))) throw new Error("Only a platform admin can open AI settings");
    const providers = await sql<Row>`
      select id, provider_name, key_hint, base_url, is_active, priority from ai_providers order by priority
    `;
    const models = await sql<Row>`select provider_id, model_name, alias, priority, is_active from ai_models`;
    const usage = await sql<Row>`
      select school_id, model_used, count(*)::int as calls, coalesce(sum(tokens), 0)::int as tokens
      from ai_usage_logs group by school_id, model_used order by calls desc limit 30
    `;
    return {
      canStoreKeys: canStoreKeys(),
      providers: providers.map((row) => ({
        id: String(row.id),
        name: String(row.provider_name),
        hint: String(row.key_hint),
        baseUrl: String(row.base_url),
        active: row.is_active === true,
        priority: asNum(row.priority),
      })),
      models: models.map((row) => ({
        providerId: String(row.provider_id),
        model: String(row.model_name),
        alias: String(row.alias),
        priority: asNum(row.priority),
      })),
      usage: usage.map((row) => ({
        schoolId: row.school_id ? String(row.school_id) : "none",
        model: String(row.model_used),
        calls: asNum(row.calls),
        tokens: asNum(row.tokens),
      })),
    };
  });

export const scanHistory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ schoolId: String((input as { schoolId?: string }).schoolId ?? "").slice(0, 80) }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const role = await roleOf(sql, context.userId, data.schoolId);
    if (role !== "owner" && role !== "school" && role !== "teacher") throw new Error("Only staff can see scan history.");
    const rows = await sql<Row>`
      select b.created_at, b.page_count, r.name, r.status
      from scan_batches b
      left join scan_rows r on r.batch_id = b.id
      where b.school_id = ${data.schoolId}
      order by b.created_at desc
      limit 40
    `;
    return rows.map((row) => ({
      at: String(row.created_at),
      pages: asNum(row.page_count),
      name: maskSensitive(String(row.name ?? "")),
      status: String(row.status ?? ""),
    }));
  });
