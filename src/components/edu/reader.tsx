import { useEffect, useRef, useState, type TouchEvent } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { openChapter } from "@/lib/edubharat/books-api";
import { bookChapters, chapterPages } from "@/lib/edubharat/catalog-api";
import { openPdf } from "@/lib/edubharat/pdf-client";
import { bookLinks } from "@/lib/edubharat/power-api";
import { Btn, Field, Waiting } from "./bits";
import { useCampus } from "./provider";
import { toast, tr } from "./words";

type Book = Awaited<ReturnType<typeof bookChapters>>;
type Chapter = { title: string; from: number; to: number; doc: PDFDocumentProxy | null; photos: string[] };

const message = (error: unknown) => (error instanceof Error ? error.message : "This page could not be opened.");

/** The open book and chapter live in the address, so the phone's back button closes the page, then the book. */
export function useBookPlace() {
  const search = useSearch({ from: "/app" });
  const navigate = useNavigate({ from: "/app" });
  const router = useRouter();
  const back = (next: { book?: string; chapter?: string }) => {
    if (router.history.canGoBack()) router.history.back();
    else void navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });
  };
  return {
    bookId: search.book ?? "",
    chapterId: search.chapter ?? "",
    openBook: (book: string) => void navigate({ search: (prev) => ({ ...prev, book, chapter: undefined }) }),
    openChapter: (chapter: string) => void navigate({ search: (prev) => ({ ...prev, chapter }) }),
    closeBook: () => back({ book: undefined, chapter: undefined }),
    closeChapter: () => back({ chapter: undefined }),
  };
}

function savedPage(chapterId: string) {
  try {
    return Math.max(1, Number(localStorage.getItem(`eb-page-${chapterId}`)) || 1);
  } catch {
    return 1;
  }
}

/** A listed book whose pages are not in the app. The child can still learn the chapter with the AI teacher. */
function BookHelp({ book }: { book: Book }) {
  const { ws, ask, busy } = useCampus();
  const hi = ws.profile.language === "hi";
  const [chapter, setChapter] = useState("");
  const [answer, setAnswer] = useState("");
  const [links, setLinks] = useState(false);
  useEffect(() => { void bookLinks().then((row) => setLinks(row.ncert)).catch(() => undefined); }, []);
  const family = ws.profile.activeRole === "student" || ws.profile.activeRole === "parent";
  const send = (kind: string) => void ask(`${kind} Book: ${book.title}, ${book.subject}, class ${book.classLabel} (${book.code || "school"}). Chapter: ${chapter}. Explain in your own words. If you are not sure what this chapter contains, say so.`).then((text) => { if (text) setAnswer(text); });
  return (
    <div>
      <p className="rounded-card bg-blue-tint p-4">{hi ? "इस किताब के पन्ने अभी ऐप में नहीं हैं। अपनी किताब खोलकर अध्याय का नाम लिखें, एआई शिक्षक समझाएगा।" : "The pages of this book are not in the app yet. Open your own book, write the chapter's name, and the AI teacher will explain it."}</p>
      {family ? (
        <div className="mt-3 rounded-card bg-surface p-4 shadow-lift">
          <Field label={hi ? "अध्याय का नाम" : "Chapter name"} value={chapter} onChange={(event) => setChapter(event.target.value)} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Btn disabled={busy || chapter.trim().length < 2} onClick={() => send(hi ? "सरल हिंदी में समझाओ।" : "Explain this chapter simply.")}>{busy ? (hi ? "सोच रहा है…" : "Thinking…") : hi ? "समझाओ" : "Explain it"}</Btn>
            <Btn kind="line" disabled={busy || chapter.trim().length < 2} onClick={() => send(hi ? "अभ्यास के 5 सवाल दो, जवाब मत बताओ।" : "Give me 5 practice questions without answers.")}>{hi ? "5 सवाल दो" : "Give 5 questions"}</Btn>
          </div>
          {answer ? <p role="status" className="mt-3 rounded-xl bg-sunk p-3 whitespace-pre-wrap">{answer}</p> : null}
        </div>
      ) : null}
      {links && book.code === "NCERT" ? <a className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-line bg-surface font-semibold text-blue" href="https://ncert.nic.in/textbook.php" target="_blank" rel="noreferrer">{hi ? "NCERT की साइट पर पढ़ें" : "Read on the NCERT site"}</a> : null}
    </div>
  );
}

/** Chapter grid, then full-screen pages. Used by a student, a parent, and by staff who check a book. */
export function BookReader() {
  const place = useBookPlace();
  const [book, setBook] = useState<Book | null>(null);
  useEffect(() => {
    let live = true;
    setBook(null);
    void bookChapters({ data: { bookId: place.bookId } }).then((next) => { if (live) setBook(next); }).catch((error) => {
      if (!live) return;
      toast.error(message(error));
      place.closeBook();
    });
    window.scrollTo(0, 0);
    return () => { live = false; };
  }, [place.bookId]);

  if (!book) return <Waiting label={tr("Opening the book")} />;
  return (
    <div>
      <button type="button" onClick={place.closeBook} className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 font-semibold text-blue">
        <ArrowLeft aria-hidden className="h-5 w-5" />{tr("All books")}</button>
      <h1 className="mt-1 mb-4 text-[1.75rem]">{book.title}</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {book.chapters.map((chapter) => {
          const at = savedPage(chapter.id);
          return (
            <button key={chapter.id} type="button" disabled={!chapter.pages} className="min-h-24 rounded-card bg-surface p-4 text-left shadow-lift transition active:scale-[0.98] disabled:opacity-50" onClick={() => place.openChapter(chapter.id)}>
              <span className="block text-lg leading-tight font-semibold">{chapter.title}</span>
              <span className="mt-1 block text-sm text-muted">{chapter.pages ? tr("{0} pages", chapter.pages) : tr("No pages yet")}</span>
              {at > 1 && at <= chapter.pages ? <span className="mt-1 block text-sm font-semibold text-blue">{tr("You were on page {0}", at)}</span> : null}
            </button>
          );
        })}
      </div>
      {!book.chapters.length ? <BookHelp book={book} /> : null}
      {place.chapterId ? <ChapterReader key={place.chapterId} chapterId={place.chapterId} bookTitle={book.title} onClose={place.closeChapter} /> : null}
    </div>
  );
}

function ChapterReader({ chapterId, bookTitle, onClose }: { chapterId: string; bookTitle: string; onClose: () => void }) {
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [width, setWidth] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const total = chapter ? Math.max(0, chapter.to - chapter.from + 1) : 0;

  useEffect(() => {
    let live = true;
    let close = () => {};
    const fail = (error: unknown) => { if (live) setProblem(message(error)); };
    const show = (next: Chapter) => {
      if (!live) return;
      const at = savedPage(chapterId);
      setPage(at <= next.to - next.from + 1 ? at : 1);
      setChapter(next);
    };
    setProblem("");
    setChapter(null);
    void (async () => {
      const opened = await openChapter({ data: { chapterId } });
      if (!opened.pdf) {
        const photos = (await chapterPages({ data: { chapterId } })).pages.map((row) => row.image);
        show({ title: opened.title, from: 1, to: photos.length, doc: null, photos });
        return;
      }
      const task = await openPdf(chapterId, opened.pdf, fail);
      if (!live) return task.close();
      close = task.close;
      const doc = await task.ready;
      show({ title: opened.title, from: opened.pdf.from, to: Math.min(opened.pdf.to, doc.numPages), doc, photos: [] });
    })().catch(fail);
    return () => {
      live = false;
      close();
    };
  }, [chapterId, attempt]);

  useEffect(() => {
    if (!chapter) return;
    try {
      localStorage.setItem(`eb-page-${chapterId}`, String(page));
    } catch {
      // Private mode can reject storage. Reading still works.
    }
    frame.current?.scrollTo(0, 0);
  }, [chapter, chapterId, page]);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const measure = () => setWidth(Math.min(frame.current?.clientWidth ?? 0, 900));
    measure();
    window.addEventListener("resize", measure);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("resize", measure);
    };
  }, []);

  const turn = (step: number) => setPage((value) => Math.min(Math.max(1, value + step), Math.max(1, total)));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") turn(1);
      if (event.key === "ArrowLeft") turn(-1);
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function swipe(event: TouchEvent) {
    const start = touch.current;
    const end = event.changedTouches[0];
    touch.current = null;
    // A zoomed page uses the same movement to look around, so it does not turn.
    if (!start || !end || zoom > 1) return;
    const x = end.clientX - start.x;
    if (Math.abs(x) > 60 && Math.abs(end.clientY - start.y) < 60) turn(x < 0 ? 1 : -1);
  }

  const tool = "grid h-11 w-11 shrink-0 place-items-center rounded-full active:bg-white/15 disabled:opacity-35";
  return (
    <div role="dialog" aria-modal="true" aria-label={chapter?.title ?? tr("Opening the chapter")} className="fixed inset-0 z-50 flex flex-col bg-[#dfe5ef] text-[#17224d]">
      <div className="bg-cover pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-2">
          <button type="button" aria-label={tr("Chapters")} onClick={onClose} className={tool}><ArrowLeft className="h-6 w-6" /></button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[1.05rem] leading-tight">{chapter?.title ?? tr("Opening…")}</h2>
            <p className="truncate text-sm leading-tight text-white/80">{bookTitle}</p>
          </div>
          <button type="button" aria-label={tr("Zoom out")} disabled={zoom <= 1} onClick={() => setZoom((value) => Math.max(1, value - 0.25))} className={tool}><ZoomOut className="h-6 w-6" /></button>
          <button type="button" aria-label={tr("Zoom in")} disabled={zoom >= 3} onClick={() => setZoom((value) => Math.min(3, value + 0.25))} className={tool}><ZoomIn className="h-6 w-6" /></button>
        </div>
        <div aria-hidden className="h-1 bg-white/20"><div className="h-full bg-yellow transition-[width]" style={{ width: `${total ? (page / total) * 100 : 0}%` }} /></div>
      </div>
      <div
        ref={frame}
        className="flex flex-1 overflow-auto overscroll-contain"
        onTouchStart={(event) => { const at = event.touches[0]; touch.current = event.touches.length === 1 && at ? { x: at.clientX, y: at.clientY } : null; }}
        onTouchEnd={swipe}
      >
        <div className="m-auto">
          {problem ? (
            <div className="max-w-sm p-6 text-center">
              <p role="alert">{problem}</p>
              <Btn className="mt-3" onClick={() => setAttempt((value) => value + 1)}>{tr("Try again")}</Btn>
            </div>
          ) : null}
          {!problem && !chapter ? <p role="status" className="p-6">{tr("Opening the chapter…")}</p> : null}
          {!problem && chapter && !total ? <p className="p-6">{tr("No page in this chapter yet.")}</p> : null}
          {!problem && chapter && total && width ? (chapter.doc
            ? <PdfPage doc={chapter.doc} number={chapter.from + page - 1} label={tr("{0}, page {1}", chapter.title, page)} width={Math.floor(width * zoom)} onError={(error) => setProblem(message(error))} />
            : <img src={chapter.photos[page - 1]} alt={tr("{0}, page {1}", chapter.title, page)} className="block max-w-none" style={{ width: Math.floor(width * zoom) }} />) : null}
        </div>
      </div>
      <div className="border-t border-[#c6cfde] bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-3">
          <button type="button" disabled={page <= 1} onClick={() => turn(-1)} className="inline-flex min-h-12 items-center gap-1 rounded-xl px-3 font-semibold disabled:opacity-35"><ChevronLeft aria-hidden className="h-5 w-5" />{tr("Previous")}</button>
          <p className="font-semibold tabular-nums" aria-live="polite">{total ? `${page} / ${total}` : ""}</p>
          <button type="button" disabled={page >= total} onClick={() => turn(1)} className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-[#145a41] px-4 font-semibold text-white disabled:opacity-35">{tr("Next")}<ChevronRight aria-hidden className="h-5 w-5" /></button>
        </div>
      </div>
    </div>
  );
}

/** Draws into a new canvas and swaps it in when done, so the old page stays until the next one is ready. */
function PdfPage({ doc, number, label, width, onError }: { doc: PDFDocumentProxy; number: number; label: string; width: number; onError: (error: unknown) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let live = true;
    let cancel = () => {};
    setBusy(true);
    void (async () => {
      const page = await doc.getPage(number);
      if (!live) return;
      const base = page.getViewport({ scale: 1 });
      const height = Math.floor((base.height / base.width) * width);
      // Sharp on a dense screen, but never a canvas that a small phone cannot hold.
      const sharp = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(9_000_000 / (width * height)));
      const viewport = page.getViewport({ scale: (width / base.width) * sharp });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.style.display = "block";
      canvas.style.background = "white";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", label);
      const job = page.render({ canvas, viewport });
      cancel = () => job.cancel();
      await job.promise;
      if (!live) return;
      holder.current?.replaceChildren(canvas);
      setBusy(false);
    })().catch((error: unknown) => {
      if (live) onError(error);
    });
    return () => {
      live = false;
      cancel();
    };
  }, [doc, number, width]);

  return (
    <div aria-busy={busy} className={`relative min-h-40 ${busy ? "opacity-60" : ""}`} style={{ minWidth: width }}>
      <div ref={holder} />
      {busy ? <p className="absolute top-3 left-3 rounded-lg bg-white px-3 py-1 text-sm shadow">{tr("Loading page…")}</p> : null}
    </div>
  );
}
