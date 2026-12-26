import { useEffect, useState } from "react";
import { editBook, editChapter, removeChapter } from "@/lib/edubharat/books-api";
import { chapterRanges, parseStarts } from "@/lib/edubharat/books";
import { addChapter, addPage, pdfStore, shelfChapters } from "@/lib/edubharat/catalog-api";
import { inspectPdf, uploadPdf } from "@/lib/edubharat/pdf-client";
import { Btn, Card } from "./bits";
import { toast, tr } from "./words";

type Chapter = Awaited<ReturnType<typeof shelfChapters>>[number];

const input = "min-h-11 rounded-xl border border-line px-3";
const say = (error: unknown, fallback: string) => toast.error(error instanceof Error ? error.message : fallback);

async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("That photo could not be read."));
      image.src = url;
    });
    const scale = Math.min(1, 1100 / image.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This phone could not prepare the page.");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let quality = 0.72;
    let data = canvas.toDataURL("image/jpeg", quality);
    while (data.length > 370000 && quality > 0.4) {
      quality -= 0.08;
      data = canvas.toDataURL("image/jpeg", quality);
    }
    if (data.length > 380000) throw new Error("Crop the page and try a smaller photo.");
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Says why a PDF cannot be saved yet, before anyone picks a 30 MB file. */
export function StoreWarning() {
  const [ready, setReady] = useState(true);
  useEffect(() => { void pdfStore().then((next) => setReady(next.ready)).catch(() => undefined); }, []);
  if (ready) return null;
  return (
    <Card className="mb-3">
      <p className="text-sm" role="alert">{tr("PDF upload is stopped. BLOB_READ_WRITE_TOKEN is not set on the server. Page photos still work.")}</p>
    </Card>
  );
}

/** Title, whole-book PDF, and chapters of one book. The server checks the class again on every action. */
export function BookEditor({ book, onChanged }: { book: { id: string; title: string; subject: string }; onChanged: () => void }) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [openId, setOpenId] = useState("");
  async function load() {
    setChapters(await shelfChapters({ data: { bookId: book.id } }));
  }
  function changed() {
    onChanged();
    return load();
  }
  useEffect(() => { void load().catch((error) => say(error, "No chapters")); }, [book.id]);
  return (
    <div className="mt-3 grid grid-cols-1 gap-3">
      <form className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void editBook({ data: { bookId: book.id, title: String(data.get("title") ?? ""), subject: String(data.get("subject") ?? "") } })
          .then(() => { onChanged(); toast.success("Book name saved."); }).catch((error) => say(error, "Could not save"));
      }}>
        <input name="title" required defaultValue={book.title} aria-label={tr("Book title")} className={input} />
        <input name="subject" required defaultValue={book.subject} aria-label={tr("Subject")} className={input} />
        <Btn kind="line">{tr("Save name")}</Btn>
      </form>
      <PdfUpload bookId={book.id} onDone={changed} />
      {chapters.map((chapter) => (
        <div key={chapter.id} className="rounded-xl border border-line px-3 py-1">
          <button type="button" className="block min-h-11 w-full text-left text-sm" aria-expanded={openId === chapter.id} onClick={() => setOpenId((current) => (current === chapter.id ? "" : chapter.id))}>
            {chapter.title} · {chapter.pdf ? tr("PDF pages {0} to {1}", chapter.from, chapter.to) : tr("{0} page photos", chapter.pages)}
          </button>
          {openId === chapter.id ? <ChapterEditor bookId={book.id} chapter={chapter} onChanged={changed} /> : null}
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        void addChapter({ data: { bookId: book.id, title: String(new FormData(form).get("title") ?? "") } })
          .then(() => { form.reset(); return changed(); }).catch((error) => say(error, "Could not add the chapter"));
      }}>
        <input name="title" required placeholder={`अध्याय ${chapters.length + 1}`} aria-label={tr("New chapter")} className={`${input} min-w-0 flex-1`} />
        <Btn kind="line">{tr("Add chapter")}</Btn>
      </form>
    </div>
  );
}

function ChapterEditor({ bookId, chapter, onChanged }: { bookId: string; chapter: Chapter; onChanged: () => Promise<void> }) {
  return (
    <div className="mt-2 grid grid-cols-1 gap-3">
      <form className="flex flex-wrap gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void editChapter({ data: { chapterId: chapter.id, title: String(data.get("title") ?? ""), from: Number(data.get("from") ?? 0), to: Number(data.get("to") ?? 0) } })
          .then(onChanged).then(() => toast.success("Chapter saved.")).catch((error) => say(error, "Could not save"));
      }}>
        <input name="title" required defaultValue={chapter.title} aria-label={tr("Chapter name")} className={`${input} min-w-0 flex-1`} />
        {chapter.pdf ? (
          <>
            <input name="from" type="number" min={1} required defaultValue={chapter.from} aria-label={tr("First PDF page")} className={`${input} w-24`} />
            <input name="to" type="number" min={1} required defaultValue={chapter.to} aria-label={tr("Last PDF page")} className={`${input} w-24`} />
          </>
        ) : null}
        <Btn kind="line">{tr("Save")}</Btn>
        <Btn type="button" kind="ghost" onClick={() => void removeChapter({ data: { chapterId: chapter.id } }).then(onChanged).catch((error) => say(error, "Could not remove"))}>{tr("Remove chapter")}</Btn>
      </form>
      <PdfUpload bookId={bookId} chapterId={chapter.id} onDone={onChanged} />
      {chapter.pdf ? null : (
        <label className="block text-sm">{tr("Or add one page photo")}<input className="mt-1 block w-full" type="file" accept="image/*" onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            void shrink(file).then((image) => addPage({ data: { chapterId: chapter.id, image } })).then(onChanged)
              .then(() => toast.success("Page added.")).catch((error) => say(error, "Could not add the page"));
          }} />
        </label>
      )}
    </div>
  );
}

function PdfUpload({ bookId, chapterId, onDone }: { bookId: string; chapterId?: string; onDone: () => Promise<void> }) {
  const [picked, setPicked] = useState<{ file: File; pageCount: number } | null>(null);
  const [starts, setStarts] = useState("");
  const [step, setStep] = useState("");
  async function send() {
    if (!picked) return;
    try {
      const list = chapterId ? [] : parseStarts(starts);
      chapterRanges(list, picked.pageCount);
      setStep("Uploading 0%");
      await uploadPdf(picked.file, { bookId, chapterId, pageCount: picked.pageCount, starts: list }, (percent) => setStep(percent < 100 ? `Uploading ${percent}%` : "Checking the file…"));
      setPicked(null);
      await onDone();
      toast.success("The PDF is live for this class.");
    } catch (error) {
      say(error, "Could not upload the PDF");
    } finally {
      setStep("");
    }
  }
  return (
    <div className="grid grid-cols-1 gap-2 text-sm">
      <label className="block">{tr("{0}, up to 100 MB", chapterId ? tr("PDF of this chapter only") : tr("PDF of the whole book"))}<input className="mt-1 block w-full" type="file" accept="application/pdf,.pdf" disabled={Boolean(step)} onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setPicked(null);
          setStep("Reading the PDF…");
          void inspectPdf(file).then((info) => {
            setPicked({ file: info.file, pageCount: info.pageCount });
            setStarts(info.starts.join(", "));
          }).catch((error) => say(error, "That PDF could not be read")).finally(() => setStep(""));
        }} />
      </label>
      {picked ? (
        <>
          <p>{tr("{0} · {1} MB · {2} pages", picked.file.name, (picked.file.size / 1048576).toFixed(1), picked.pageCount)}</p>
          {chapterId ? null : (
            <label className="block">{tr("Chapter start pages, counted from the first page of the PDF")}<input value={starts} onChange={(event) => setStarts(event.target.value)} placeholder="9, 27, 45" className={`${input} mt-1 block w-full`} />
              <span className="mt-1 block text-muted">Each number starts अध्याय 1, अध्याय 2, and so on. Pages before the first number are not shown. Leave it empty for one chapter. This replaces the last whole-book PDF. Chapters with page photos or a PDF of their own stay.</span>
            </label>
          )}
          <Btn type="button" disabled={Boolean(step)} onClick={() => void send()}>{tr("Upload PDF")}</Btn>
        </>
      ) : null}
      {step ? <p role="status">{step}</p> : null}
    </div>
  );
}
