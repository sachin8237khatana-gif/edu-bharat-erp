import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { toast } from "sonner";
import { openChapter } from "@/lib/edubharat/books-api";
import { bookChapters, chapterPages } from "@/lib/edubharat/catalog-api";
import { openPdf } from "@/lib/edubharat/pdf-client";
import { Btn, Card } from "./bits";

type Book = Awaited<ReturnType<typeof bookChapters>>;
type Chapter = { title: string; from: number; to: number; doc: PDFDocumentProxy | null; photos: string[] };

const message = (error: unknown) => (error instanceof Error ? error.message : "This page could not be opened.");

/** Chapter grid, then pages. Used by a student, a parent, and by staff who check a book. */
export function BookReader({ bookId, onClose }: { bookId: string; onClose: () => void }) {
  const [book, setBook] = useState<Book | null>(null);
  const [chapterId, setChapterId] = useState("");
  useEffect(() => {
    let live = true;
    void bookChapters({ data: { bookId } }).then((next) => { if (live) setBook(next); }).catch((error) => {
      if (!live) return;
      toast.error(message(error));
      onClose();
    });
    return () => { live = false; };
  }, [bookId]);

  if (!book) return <p className="mt-3 text-sm text-muted">Opening the book…</p>;
  if (chapterId) return <ChapterReader key={chapterId} chapterId={chapterId} onClose={() => setChapterId("")} />;
  return (
    <Card className="mt-3">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-display text-2xl">{book.title}</h2>
        <Btn kind="line" onClick={onClose}>All books</Btn>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        {book.chapters.map((chapter) => (
          <button key={chapter.id} type="button" disabled={!chapter.pages} className="min-h-16 rounded-2xl border border-line px-3 py-2 text-left text-sm disabled:opacity-50" onClick={() => setChapterId(chapter.id)}>
            {chapter.title}
            <span className="block text-xs text-muted">{chapter.pages ? `${chapter.pages} pages` : "No pages yet"}</span>
          </button>
        ))}
      </div>
      {!book.chapters.length ? <p className="mt-2 text-sm text-muted">No chapter pages yet.</p> : null}
    </Card>
  );
}

function ChapterReader({ chapterId, onClose }: { chapterId: string; onClose: () => void }) {
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => { if (chapter) top.current?.scrollIntoView({ block: "start" }); }, [chapter]);

  useEffect(() => {
    let live = true;
    let close = () => {};
    const fail = (error: unknown) => { if (live) setProblem(message(error)); };
    setProblem("");
    setChapter(null);
    void (async () => {
      const opened = await openChapter({ data: { chapterId } });
      if (!opened.pdf) {
        const photos = (await chapterPages({ data: { chapterId } })).pages.map((row) => row.image);
        if (live) setChapter({ title: opened.title, from: 1, to: photos.length, doc: null, photos });
        return;
      }
      const task = await openPdf(chapterId, opened.pdf, fail);
      if (!live) return task.close();
      close = task.close;
      const doc = await task.ready;
      if (live) setChapter({ title: opened.title, from: opened.pdf.from, to: Math.min(opened.pdf.to, doc.numPages), doc, photos: [] });
    })().catch(fail);
    return () => {
      live = false;
      close();
    };
  }, [chapterId, attempt]);

  const total = chapter ? Math.max(0, chapter.to - chapter.from + 1) : 0;
  return (
    <div ref={top} className="scroll-mt-20">
      <Card className="mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl">{chapter?.title ?? "Opening…"}</h2>
          <div className="flex gap-2">
            <Btn kind="line" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom((value) => Math.max(1, value - 0.25))}>−</Btn>
            <Btn kind="line" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom((value) => Math.min(3, value + 0.25))}>+</Btn>
            <Btn kind="line" onClick={onClose}>Chapters</Btn>
          </div>
        </div>
        {problem ? (
          <div className="mt-3">
            <p className="text-sm" role="alert">{problem}</p>
            <Btn className="mt-2" kind="line" onClick={() => setAttempt((value) => value + 1)}>Try again</Btn>
          </div>
        ) : null}
        {!problem && !chapter ? <p className="mt-3 text-sm text-muted">Opening the chapter…</p> : null}
        {!problem && chapter && !total ? <p className="mt-3 text-sm text-muted">No page in this chapter yet.</p> : null}
        {!problem && chapter && total ? (
          <>
            <div className="mt-3 h-[62vh] overflow-auto rounded-2xl border border-line bg-white">
              {chapter.doc
                ? <PdfPage doc={chapter.doc} number={chapter.from + page - 1} label={`${chapter.title}, page ${page}`} zoom={zoom} onError={(error) => setProblem(message(error))} />
                : <img src={chapter.photos[page - 1]} alt={`${chapter.title}, page ${page}`} className="block max-w-none" style={{ width: `${zoom * 100}%` }} />}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <Btn kind="line" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Btn>
              <p className="text-sm tabular-nums">{page}/{total}</p>
              <Btn kind="line" disabled={page >= total} onClick={() => setPage((value) => Math.min(total, value + 1))}>Next</Btn>
            </div>
          </>
        ) : null}
      </Card>
    </div>
  );
}

/** Draws into a new canvas and swaps it in when done, so the old page stays until the next one is ready. */
function PdfPage({ doc, number, label, zoom, onError }: { doc: PDFDocumentProxy; number: number; label: string; zoom: number; onError: (error: unknown) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const [busy, setBusy] = useState(true);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const frame = holder.current?.parentElement;
    if (!frame) return;
    const measure = () => setWidth(frame.clientWidth);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (!width) return;
    let live = true;
    let cancel = () => {};
    setBusy(true);
    void (async () => {
      const page = await doc.getPage(number);
      if (!live) return;
      const base = page.getViewport({ scale: 1 });
      const cssWidth = Math.floor(width * zoom);
      const cssHeight = Math.floor((base.height / base.width) * cssWidth);
      // Sharp on a dense screen, but never a canvas that a small phone cannot hold.
      const sharp = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(9_000_000 / (cssWidth * cssHeight)));
      const viewport = page.getViewport({ scale: (cssWidth / base.width) * sharp });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
      canvas.style.display = "block";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", label);
      const job = page.render({ canvas, viewport });
      cancel = () => job.cancel();
      await job.promise;
      if (!live) return;
      holder.current?.replaceChildren(canvas);
      if (shown.current !== number) holder.current?.parentElement?.parentElement?.scrollTo(0, 0);
      shown.current = number;
      setBusy(false);
    })().catch((error: unknown) => {
      if (live) onError(error);
    });
    return () => {
      live = false;
      cancel();
    };
  }, [doc, number, zoom, width]);

  return (
    <div aria-busy={busy} className={busy ? "min-h-40 opacity-60" : ""}>
      <div ref={holder} />
      {busy ? <p className="p-3 text-sm text-black">Loading page…</p> : null}
    </div>
  );
}
