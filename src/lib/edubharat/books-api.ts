import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

function text(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

export const startPdf = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { bookId?: string; chapterId?: string; size?: number };
    return { bookId: text(body.bookId, 80), chapterId: text(body.chapterId, 80), size: Number(body.size) };
  })
  .handler(async ({ context, data }) => {
    const { startPdf: run } = await import("./books.server");
    return run(context.userId, data);
  });

export const finishPdf = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { fileId?: string; pageCount?: number; starts?: number[] };
    return { fileId: text(body.fileId, 80), pageCount: Number(body.pageCount), starts: (Array.isArray(body.starts) ? body.starts : []).slice(0, 100).map(Number) };
  })
  .handler(async ({ context, data }) => {
    const { finishPdf: run } = await import("./books.server");
    return run(context.userId, data);
  });

export const openChapter = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ chapterId: text((input as { chapterId?: string })?.chapterId, 80) }))
  .handler(async ({ context, data }) => {
    const { openChapter: run } = await import("./books.server");
    return run(context.userId, data.chapterId);
  });

/** GET, so the phone can keep a slice it already downloaded. */
export const chapterBytes = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { chapterId?: string; fileId?: string; begin?: number; end?: number };
    return { chapterId: text(body.chapterId, 80), fileId: text(body.fileId, 80), begin: Number(body.begin), end: Number(body.end) };
  })
  .handler(async ({ context, data }) => {
    const { chapterBytes: run } = await import("./books.server");
    return run(context.userId, data);
  });

export const editBook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { bookId?: string; title?: string; subject?: string };
    return { bookId: text(body.bookId, 80), title: text(body.title, 140), subject: text(body.subject, 60) };
  })
  .handler(async ({ context, data }) => {
    const { editBook: run } = await import("./books.server");
    return run(context.userId, data);
  });

export const editChapter = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { chapterId?: string; title?: string; from?: number; to?: number };
    return { chapterId: text(body.chapterId, 80), title: text(body.title, 80), from: Number(body.from), to: Number(body.to) };
  })
  .handler(async ({ context, data }) => {
    const { editChapter: run } = await import("./books.server");
    return run(context.userId, data);
  });

export const removeChapter = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ chapterId: text((input as { chapterId?: string })?.chapterId, 80) }))
  .handler(async ({ context, data }) => {
    const { removeChapter: run } = await import("./books.server");
    return run(context.userId, data.chapterId);
  });

export const teacherClasses = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { teacherClasses: run } = await import("./books.server");
    return run(context.userId);
  });

export const saveTeacherClasses = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { staffId?: string; classes?: string[] };
    return { staffId: text(body.staffId, 80), classes: (Array.isArray(body.classes) ? body.classes : []).slice(0, 12).map((item) => text(item, 2)) };
  })
  .handler(async ({ context, data }) => {
    const { saveTeacherClasses: run } = await import("./books.server");
    return run(context.userId, data.staffId, data.classes);
  });
