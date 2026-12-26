import { useEffect, useState } from "react";
import { saveTeacherClasses, teacherClasses } from "@/lib/edubharat/books-api";
import { CLASSES } from "@/lib/edubharat/books";
import { removeShelfBook, saveShelfBook, schoolShelf } from "@/lib/edubharat/catalog-api";
import { Btn, Card, Empty, Fold, PageTitle, subjectColor, Tabs } from "./bits";
import { BookEditor, StoreWarning } from "./book-editor";
import { BookReader, useBookPlace } from "./reader";
import { toast, tr, trLine } from "./words";

export function ShelfDesk() {
  const [shelf, setShelf] = useState<Awaited<ReturnType<typeof schoolShelf>> | null>(null);
  const [klass, setKlass] = useState("");
  const [openId, setOpenId] = useState("");
  const { bookId, openBook } = useBookPlace();

  function load() {
    void schoolShelf().then((next) => {
      setShelf(next);
      setKlass((current) => current || next.classes[0] || "");
    }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not open the shelf."));
  }
  useEffect(() => { load(); }, []);

  if (bookId) return <BookReader />;
  return (
    <div>
      <PageTitle title={tr("School books")} />
      <p className="mb-3 text-sm text-muted">{tr("This shelf follows the school board{0}. A CBSE school keeps CBSE books. An RBSE school keeps RBSE books. Add the book, then open Pages to upload its PDF.", shelf ? ` (${shelf.board.toUpperCase()})` : "")}</p>
      <StoreWarning />
      {shelf?.blocked ? <Card className="mb-3"><p className="text-sm" role="alert">{trLine(shelf.blocked)}</p></Card> : null}
      {shelf?.classes.length ? <Tabs items={shelf.classes.map((item) => [item, tr("Class {0}", item)] as const)} value={klass} onChange={setKlass} /> : null}
      {(shelf?.books ?? []).filter((book) => book.classLabel === klass).map((book) => (
        <Card key={book.id} className="mt-3">
          <div className="flex gap-3">
          <span aria-hidden className="h-14 w-10 shrink-0 rounded-l-sm rounded-r-md border-l-4 border-black/25" style={{ background: subjectColor(book.subject) }} />
          <div className="min-w-0">
          <h2 className="text-lg">{book.title}</h2>
          <p className="text-sm text-muted">{tr("{0} · {1} · {2} · {3} chapters{4}", book.subject, book.language, book.board === "both" ? tr("CBSE and RBSE") : book.board.toUpperCase(), book.chapters, book.shared ? tr(" · from Edu Bharat") : "")}</p>
          </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn kind="line" onClick={() => openBook(book.id)}>{tr("Read")}</Btn>
            {book.mine ? (
              <>
                <Btn kind="line" onClick={() => setOpenId((current) => (current === book.id ? "" : book.id))}>{tr("Pages")}</Btn>
                <Btn kind="ghost" onClick={() => void removeShelfBook({ data: { bookId: book.id } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not remove"))}>{tr("Remove")}</Btn>
              </>
            ) : null}
          </div>
          {openId === book.id && book.mine ? <BookEditor book={book} onChanged={load} /> : null}
        </Card>
      ))}
      {klass && shelf && !shelf.books.some((book) => book.classLabel === klass) ? <Empty>{tr("No book for class {0} yet. Add one below, then upload its PDF.", klass)}</Empty> : null}
      {klass ? <Fold key={klass} title={tr("Add a book for class {0}", klass)} open={!shelf?.books.some((book) => book.classLabel === klass)}>
        <form className="grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          void saveShelfBook({ data: { classLabel: klass, title: String(data.get("title") ?? ""), subject: String(data.get("subject") ?? ""), language: String(data.get("language") ?? "Hindi"), code: String(data.get("code") ?? "") } })
            .then((saved) => { form.reset(); setOpenId(saved.id); load(); toast.success("Book added. Now upload its PDF."); })
            .catch((error) => toast.error(error instanceof Error ? error.message : "Could not add"));
        }}>
          <input name="title" required placeholder={tr("Book title")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="subject" required placeholder={tr("Subject")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="language" defaultValue="Hindi" className="min-h-11 rounded-xl border border-line px-3" />
          <input name="code" placeholder={tr("Code, optional")} className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>{tr("Add book for class {0}", klass)}</Btn>
        </form>
      </Fold> : null}
      {shelf?.office ? <TeacherClasses /> : null}
    </div>
  );
}

/** A new teacher has no class until the office picks one here. Until then the teacher cannot add a book. */
function TeacherClasses() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof teacherClasses>>>([]);
  useEffect(() => { void teacherClasses().then(setRows).catch(() => setRows([])); }, []);
  const [saving, setSaving] = useState("");
  function toggle(row: (typeof rows)[number], label: string) {
    const next = row.classes.includes(label) ? row.classes.filter((item) => item !== label) : [...row.classes, label];
    const put = (classes: string[]) => setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, classes } : item)));
    put(next);
    setSaving(row.id);
    void saveTeacherClasses({ data: { staffId: row.id, classes: next } }).catch((error) => {
      put(row.classes);
      toast.error(error instanceof Error ? error.message : "Could not save");
    }).finally(() => setSaving(""));
  }
  return (
    <Fold title={tr("Teacher classes for books")} hint={rows.some((row) => !row.classes.length) ? tr("Some teachers have no class yet") : undefined}>
      <p className="text-sm text-muted">{tr("A teacher can add a book only for the classes marked here. With no class marked, the teacher cannot upload.")}</p>
      {rows.map((row) => (
        <div key={row.id} className="mt-3 border-t border-line pt-3">
          <p className="text-sm font-medium">{row.name}{row.classes.length ? "" : tr(" · no class yet")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {CLASSES.map((label) => (
              <button key={label} type="button" disabled={saving === row.id} aria-pressed={row.classes.includes(label)} aria-label={tr("{0}, class {1}", row.name, label)} onClick={() => toggle(row, label)} className={`min-h-11 min-w-11 rounded-xl px-3 font-semibold ${row.classes.includes(label) ? "bg-green text-green-ink" : "bg-sunk text-muted"}`}>{label}</button>
            ))}
          </div>
        </div>
      ))}
      {!rows.length ? <p className="mt-2 text-sm text-muted">{tr("No teacher login in this school yet.")}</p> : null}
    </Fold>
  );
}
