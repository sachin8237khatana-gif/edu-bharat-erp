/** Browser-only PDF helpers. Everything heavy loads on first use, and stays out of the server build. */
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { chapterBytes, finishPdf, startPdf } from "./books-api";
import { MAX_CHAPTERS, MAX_PDF_BYTES, MAX_READ_BYTES } from "./books";

async function loadPdfjs() {
  if (import.meta.env.SSR) throw new Error("The reader opens in the browser.");
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

const shared = {
  cMapUrl: "/pdfjs/cmaps/",
  standardFontDataUrl: "/pdfjs/standard_fonts/",
  wasmUrl: "/pdfjs/wasm/",
  iccUrl: "/pdfjs/iccs/",
  // Fetch only the bytes the open page needs. A 30 MB book must not cost a phone 30 MB.
  disableAutoFetch: true,
  disableStream: true,
  disableWorkerRendering: true,
};

async function slice(chapterId: string, fileId: string, begin: number, end: number, signal: AbortSignal) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await chapterBytes({ data: { chapterId, fileId, begin, end }, signal });
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length !== end - begin) throw new Error("A part of this book did not arrive.");
      return bytes;
    } catch (error) {
      if (signal.aborted || attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 700));
    }
  }
}

/** Opens a chapter's PDF through the server's class check. The caller must call close(). */
export async function openPdf(chapterId: string, file: { fileId: string; size: number }, onError: (error: unknown) => void) {
  const pdfjs = await loadPdfjs();
  const stop = new AbortController();
  class Slices extends pdfjs.PDFDataRangeTransport {
    override requestDataRange(begin: number, end: number) {
      const parts: Promise<Uint8Array>[] = [];
      for (let at = begin; at < end; at += MAX_READ_BYTES) {
        parts.push(slice(chapterId, file.fileId, at, Math.min(end, at + MAX_READ_BYTES), stop.signal));
      }
      Promise.all(parts).then((list) => {
        if (stop.signal.aborted) return;
        const whole = new Uint8Array(end - begin);
        let at = 0;
        for (const part of list) {
          whole.set(part, at);
          at += part.length;
        }
        this.onDataRange(begin, whole);
      }).catch((error: unknown) => {
        if (!stop.signal.aborted) onError(error);
      });
    }
  }
  const task: PDFDocumentLoadingTask = pdfjs.getDocument({ ...shared, range: new Slices(file.size, null), rangeChunkSize: 256 * 1024 });
  return {
    ready: task.promise as Promise<PDFDocumentProxy>,
    close: () => {
      stop.abort();
      void task.destroy();
    },
  };
}

type Pdfjs = Awaited<ReturnType<typeof loadPdfjs>>;

/** Opens a file on this device the way a reader's phone would, and counts the bytes that opening alone needs. */
async function probe<T>(pdfjs: Pdfjs, file: Blob, look: (doc: PDFDocumentProxy, opening: number) => Promise<T>) {
  let bytes = 0;
  class FileSlices extends pdfjs.PDFDataRangeTransport {
    override requestDataRange(begin: number, end: number) {
      bytes += end - begin;
      void file.slice(begin, end).arrayBuffer().then((part) => this.onDataRange(begin, new Uint8Array(part)));
    }
  }
  const task = pdfjs.getDocument({ ...shared, range: new FileSlices(file.size, null), rangeChunkSize: 256 * 1024 });
  try {
    const doc = await task.promise;
    return await look(doc, bytes);
  } finally {
    void task.destroy();
  }
}

/**
 * Some tools scatter the page list through the file, so a phone must fetch almost all of a 30 MB book to open page 1.
 * Saving it again puts that list together. The pages do not change. If anything looks wrong, the original is used.
 */
async function repack(pdfjs: Pdfjs, file: File, pageCount: number, opening: number) {
  try {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    const saved = new File([new Uint8Array(await doc.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false }))], file.name, { type: "application/pdf" });
    const better = await probe(pdfjs, saved, async (next, bytes) => next.numPages === pageCount && bytes < opening / 2);
    return better && saved.size <= MAX_PDF_BYTES ? saved : file;
  } catch {
    return file;
  }
}

/** Reads the picked file on this device: page count, and chapter start pages when the PDF carries an outline. */
export async function inspectPdf(file: File) {
  if (file.size > MAX_PDF_BYTES) throw new Error("Use a PDF of up to 100 MB.");
  const pdfjs = await loadPdfjs();
  try {
    const info = await probe(pdfjs, file, async (doc, opening) => {
      const starts = new Set<number>();
      for (const item of (await doc.getOutline().catch(() => null)) ?? []) {
        const dest = typeof item.dest === "string" ? await doc.getDestination(item.dest).catch(() => null) : item.dest;
        const ref: unknown = dest?.[0];
        if (typeof ref === "number") starts.add(ref + 1);
        else if (ref) starts.add((await doc.getPageIndex(ref as Parameters<typeof doc.getPageIndex>[0]).catch(() => -1)) + 1);
      }
      const list = [...starts].filter((page) => page > 0).sort((a, b) => a - b);
      return { pageCount: doc.numPages, starts: list.length > MAX_CHAPTERS ? [] : list, opening };
    });
    const ready = info.opening > 2 * 1024 * 1024 ? await repack(pdfjs, file, info.pageCount, info.opening) : file;
    return { file: ready, pageCount: info.pageCount, starts: info.starts };
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") throw new Error("This PDF has a password. Upload one that opens without it.");
    if (error instanceof Error && error.name === "InvalidPDFException") throw new Error("That file is not a PDF.");
    throw error;
  }
}

/** Sends the PDF from this device straight to the book store, then asks the server to check it and open it to readers. */
export async function uploadPdf(
  file: File,
  target: { bookId: string; chapterId?: string; pageCount: number; starts: number[] },
  onProgress: (percent: number) => void,
) {
  if (import.meta.env.SSR) throw new Error("Upload from the browser.");
  const start = await startPdf({ data: { bookId: target.bookId, chapterId: target.chapterId ?? "", size: file.size } });
  const { put } = await import("@vercel/blob/client");
  await put(start.pathname, file, {
    access: "private",
    token: start.uploadToken,
    contentType: "application/pdf",
    // Large files go in parts, so a dropped connection repeats one part and not the whole book.
    multipart: file.size > 8 * 1024 * 1024,
    onUploadProgress: (event) => onProgress(Math.round(event.percentage)),
  });
  return finishPdf({ data: { fileId: start.fileId, pageCount: target.pageCount, starts: target.starts } });
}
