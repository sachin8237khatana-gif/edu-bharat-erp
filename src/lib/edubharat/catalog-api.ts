import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

function text(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

export const adminBooks = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ classLabel: text((input as { classLabel?: string })?.classLabel, 2) }))
  .handler(async ({ context, data }) => {
    const { adminBooks: run } = await import("./catalog.server");
    return run(context.userId, data.classLabel);
  });

export const saveBook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { classLabel?: string; subject?: string; title?: string; language?: string; code?: string; parts?: number; link?: string; body?: string; board?: string };
    return {
      classLabel: text(body.classLabel, 2),
      subject: text(body.subject, 60),
      title: text(body.title, 140),
      language: text(body.language, 20),
      code: text(body.code, 20),
      parts: Number(body.parts) || 1,
      link: text(body.link, 300),
      body: text(body.body, 8000),
      board: text(body.board, 8).toLowerCase(),
    };
  })
  .handler(async ({ context, data }) => {
    const { saveBook: run } = await import("./catalog.server");
    return run(context.userId, data);
  });

export const removeBook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ bookId: text((input as { bookId?: string })?.bookId, 80) }))
  .handler(async ({ context, data }) => {
    const { removeBook: run } = await import("./catalog.server");
    return run(context.userId, data.bookId);
  });

export const adminTests = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ classLabel: text((input as { classLabel?: string })?.classLabel, 2) }))
  .handler(async ({ context, data }) => {
    const { adminTests: run } = await import("./catalog.server");
    return run(context.userId, data.classLabel);
  });

export const saveTest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { classLabel?: string; subject?: string; title?: string; questions?: { prompt?: string; options?: string[]; answerIndex?: number }[] };
    return {
      classLabel: text(body.classLabel, 2),
      subject: text(body.subject, 60),
      title: text(body.title, 140),
      questions: (body.questions ?? []).slice(0, 20).map((question) => ({
        prompt: text(question.prompt, 300),
        options: (question.options ?? []).slice(0, 4).map((option) => text(option, 80)),
        answerIndex: Number(question.answerIndex) || 0,
      })),
    };
  })
  .handler(async ({ context, data }) => {
    const { saveTest: run } = await import("./catalog.server");
    return run(context.userId, data);
  });

export const removeTest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ testId: text((input as { testId?: string })?.testId, 80) }))
  .handler(async ({ context, data }) => {
    const { removeTest: run } = await import("./catalog.server");
    return run(context.userId, data.testId);
  });

export const myBooks = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { myBooks: run } = await import("./catalog.server");
    return run(context.userId);
  });

export const myTests = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { myTests: run } = await import("./catalog.server");
    return run(context.userId);
  });

export const testPaper = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ testId: text((input as { testId?: string })?.testId, 80) }))
  .handler(async ({ context, data }) => {
    const { testPaper: run } = await import("./catalog.server");
    return run(context.userId, data.testId);
  });

export const submitTest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { testId?: string; answers?: { questionId?: string; choice?: number }[] };
    return {
      testId: text(body.testId, 80),
      answers: (body.answers ?? []).slice(0, 20).map((answer) => ({ questionId: text(answer.questionId, 80), choice: Number(answer.choice) })),
    };
  })
  .handler(async ({ context, data }) => {
    const { submitTest: run } = await import("./catalog.server");
    return run(context.userId, data.testId, data.answers);
  });

export const schoolShelf = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { schoolShelf: run } = await import("./catalog.server");
    return run(context.userId);
  });

export const saveShelfBook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { classLabel?: string; subject?: string; title?: string; language?: string; code?: string; link?: string };
    return { classLabel: text(body.classLabel, 2), subject: text(body.subject, 60), title: text(body.title, 140), language: text(body.language, 20), code: text(body.code, 20), link: text(body.link, 300) };
  })
  .handler(async ({ context, data }) => {
    const { saveShelfBook: run } = await import("./catalog.server");
    return run(context.userId, data);
  });

export const addChapter = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { bookId?: string; title?: string; startPage?: number };
    return { bookId: text(body.bookId, 80), title: text(body.title, 80), startPage: Number(body.startPage) || 1 };
  })
  .handler(async ({ context, data }) => {
    const { addChapter: run } = await import("./catalog.server");
    return run(context.userId, data.bookId, data.title, data.startPage);
  });

export const addPage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = input as { chapterId?: string; image?: string };
    const image = String(body.image ?? "");
    if (image.length > 380000) throw new Error("That page photo is too large.");
    return { chapterId: text(body.chapterId, 80), image };
  })
  .handler(async ({ context, data }) => {
    const { addPage: run } = await import("./catalog.server");
    return run(context.userId, data.chapterId, data.image);
  });

export const removeShelfBook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ bookId: text((input as { bookId?: string })?.bookId, 80) }))
  .handler(async ({ context, data }) => {
    const { removeShelfBook: run } = await import("./catalog.server");
    return run(context.userId, data.bookId);
  });

export const bookChapters = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ bookId: text((input as { bookId?: string })?.bookId, 80) }))
  .handler(async ({ context, data }) => {
    const { bookChapters: run } = await import("./catalog.server");
    return run(context.userId, data.bookId);
  });

export const chapterPages = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ chapterId: text((input as { chapterId?: string })?.chapterId, 80) }))
  .handler(async ({ context, data }) => {
    const { chapterPages: run } = await import("./catalog.server");
    return run(context.userId, data.chapterId);
  });

export const shelfChapters = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ bookId: text((input as { bookId?: string })?.bookId, 80) }))
  .handler(async ({ context, data }) => {
    const { shelfChapters: run } = await import("./catalog.server");
    return run(context.userId, data.bookId);
  });

export const pdfStore = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async () => {
    const { pdfReady } = await import("./books.server");
    return { ready: pdfReady() };
  });
