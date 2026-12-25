import { useEffect, useState } from "react";
import { toast } from "sonner";
import { addChapter, addPage, removeShelfBook, saveShelfBook, schoolShelf, shelfChapters } from "@/lib/edubharat/catalog-api";
import { Btn, Card, PageTitle } from "./bits";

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

export function ShelfDesk() {
  const [shelf, setShelf] = useState<Awaited<ReturnType<typeof schoolShelf>> | null>(null);
  const [klass, setKlass] = useState("");
  const [openId, setOpenId] = useState("");
  const [chapters, setChapters] = useState<{ id: string; title: string; pages: number }[]>([]);
  const [chapterId, setChapterId] = useState("");

  function load() {
    void schoolShelf().then((next) => {
      setShelf(next);
      setKlass((current) => current || next.classes[0] || "");
    }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not open the shelf."));
  }
  useEffect(() => { load(); }, []);

  return (
    <div>
      <PageTitle title="School books" />
      <p className="mb-3 text-sm text-muted">
        This shelf follows the school board{shelf ? ` (${shelf.board.toUpperCase()})` : ""}. A CBSE school keeps CBSE books. An RBSE school keeps RBSE books. Add the book, then its chapters, then one page photo at a time. A 30 MB PDF is not stored here.
      </p>
      <div className="mb-3 flex gap-2 overflow-x-auto">
        {(shelf?.classes ?? []).map((item) => (
          <button key={item} type="button" onClick={() => setKlass(item)} className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${klass === item ? "bg-green text-green-ink" : "border border-line"}`}>Class {item}</button>
        ))}
      </div>
      <Card>
        <form className="grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          void saveShelfBook({ data: { classLabel: klass, title: String(data.get("title") ?? ""), subject: String(data.get("subject") ?? ""), language: String(data.get("language") ?? "Hindi"), code: String(data.get("code") ?? ""), link: String(data.get("link") ?? "") } })
            .then(() => { form.reset(); load(); toast.success("Book added for this class."); })
            .catch((error) => toast.error(error instanceof Error ? error.message : "Could not add"));
        }}>
          <input name="title" required placeholder="Book title" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="subject" required placeholder="Subject" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="language" defaultValue="Hindi" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="code" placeholder="Code, optional" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="link" placeholder="https:// full PDF link, optional" className="min-h-11 rounded-2xl border border-line px-3" />
          <Btn>Add book for class {klass}</Btn>
        </form>
      </Card>
      {(shelf?.books ?? []).filter((book) => book.classLabel === klass).map((book) => (
        <Card key={book.id} className="mt-3">
          <p className="font-medium">{book.title}</p>
          <p className="text-sm text-muted">{book.subject} · {book.language} · {book.board.toUpperCase()} · {book.chapters} chapters</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn kind="line" onClick={() => { setOpenId(book.id); setChapterId(""); void shelfChapters({ data: { bookId: book.id } }).then(setChapters).catch((error) => toast.error(error instanceof Error ? error.message : "No chapters")); }}>Chapters</Btn>
            <Btn kind="ghost" onClick={() => void removeShelfBook({ data: { bookId: book.id } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not remove"))}>Remove</Btn>
          </div>
          {openId === book.id ? (
            <div className="mt-3">
              {chapters.map((chapter) => (
                <button key={chapter.id} type="button" className="mb-2 block min-h-11 w-full rounded-2xl border border-line px-3 text-left text-sm" onClick={() => setChapterId(chapter.id)}>
                  {chapter.title} · {chapter.pages} pages
                </button>
              ))}
              <form className="flex gap-2" onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                void addChapter({ data: { bookId: book.id, title: String(new FormData(form).get("title") ?? ""), startPage: Number(new FormData(form).get("page") || 1) } })
                  .then(() => { form.reset(); return shelfChapters({ data: { bookId: book.id } }); })
                  .then(setChapters)
                  .catch((error) => toast.error(error instanceof Error ? error.message : "Could not add the chapter"));
              }}>
                <input name="title" required placeholder="अध्याय 1" className="min-h-11 flex-1 rounded-2xl border border-line px-3" />
                <input name="page" type="number" min={1} defaultValue={1} aria-label="PDF page" className="min-h-11 w-20 rounded-2xl border border-line px-3" />
                <Btn>Add</Btn>
              </form>
              {chapterId ? (
                <label className="mt-3 block text-sm">
                  Page photo for this chapter
                  <input className="mt-1 block" type="file" accept="image/*" onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    void shrink(file).then((image) => addPage({ data: { chapterId, image } })).then(() => shelfChapters({ data: { bookId: book.id } })).then(setChapters).then(() => toast.success("Page added.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not add the page"));
                  }} />
                </label>
              ) : null}
            </div>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
