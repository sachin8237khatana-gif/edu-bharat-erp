import { useEffect, useState } from "react";
import { adminBooks, adminTests, myBooks, myTests, removeBook, removeTest, saveBook, saveTest, submitTest, testPaper } from "@/lib/edubharat/catalog-api";
import { Badge, Btn, Card, Empty, Fold, PageTitle, SectionTitle, subjectColor, Tabs, Waiting } from "./bits";
import { BookEditor, StoreWarning } from "./book-editor";
import { BookReader, useBookPlace } from "./reader";
import { useCampus } from "./provider";
import { toast, tr } from "./words";

const classes = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

export function AdminCatalog() {
  const [klass, setKlass] = useState("10");
  const [books, setBooks] = useState<Awaited<ReturnType<typeof adminBooks>>>([]);
  const [tests, setTests] = useState<Awaited<ReturnType<typeof adminTests>>>([]);
  const [openId, setOpenId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [answer, setAnswer] = useState(0);
  const [questions, setQuestions] = useState<{ prompt: string; options: string[]; answerIndex: number }[]>([]);

  function load(next = klass) {
    void adminBooks({ data: { classLabel: next } }).then(setBooks).catch((error) => toast.error(error instanceof Error ? error.message : "No books"));
    void adminTests({ data: { classLabel: next } }).then(setTests).catch((error) => toast.error(error instanceof Error ? error.message : "No tests"));
  }
  useEffect(() => { load("10"); }, []);

  return (
    <div>
      <PageTitle title={tr("Books and tests")} />
      <p className="mb-3 text-sm text-muted">{tr("Add a class book or an online test here. It shows for that class in every school of the board you pick. No app update is required. Add the book, then open Pages to upload its PDF.")}</p>
      <StoreWarning />
      <p className="mb-3 rounded-card bg-yellow-tint p-3 text-sm">{tr("The class-wise NCERT and RBSE names are already here. NCERT does not let any other app hold its books, so upload a PDF only after the publisher gives written permission, or upload your own school’s notes.")}</p>
      <Tabs items={classes.map((item) => [item, tr("Class {0}", item)] as const)} value={klass} onChange={(item) => { setKlass(item); load(item); }} />
      <Card>
        <h2 className="text-lg">{tr("Class {0}", klass)}</h2>
        {books.map((book) => (
          <div key={book.id} className="mt-3 border-t border-line pt-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium">{book.title}</p>
                <p className="text-sm text-muted">{book.language} · {book.code || book.subject} · {book.board === "both" ? tr("CBSE and RBSE") : book.board.toUpperCase()} · {book.parts} {book.parts === 1 ? tr("part") : tr("parts")}{book.shared ? "" : tr(" · one school's own book")}</p>
              </div>
              <div className="flex shrink-0 flex-wrap justify-end gap-2">
                {book.shared ? <Btn kind="line" onClick={() => setOpenId((current) => (current === book.id ? "" : book.id))}>{tr("Pages")}</Btn> : null}
                <Btn kind="line" onClick={() => void removeBook({ data: { bookId: book.id } }).then(() => load()).catch((error) => toast.error(error instanceof Error ? error.message : "Could not remove"))}>{tr("Remove")}</Btn>
              </div>
            </div>
            {openId === book.id ? <BookEditor book={book} onChanged={() => load()} /> : null}
          </div>
        ))}
        {!books.length ? <p className="mt-2 text-sm text-muted">{tr("No book for this class yet.")}</p> : null}
      </Card>
      <Fold title={tr("Add a book for class {0}", klass)} open={!books.length}>
        <form className="mt-4 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const formEl = event.currentTarget;
          const form = new FormData(formEl);
          void saveBook({ data: {
            classLabel: klass,
            title: String(form.get("title") ?? ""),
            subject: String(form.get("subject") ?? ""),
            language: String(form.get("language") ?? "Hindi"),
            code: String(form.get("code") ?? ""),
            parts: Number(form.get("parts") ?? 1),
            link: String(form.get("link") ?? ""),
            body: String(form.get("body") ?? ""),
            board: String(form.get("board") ?? "both"),
          } }).then((saved) => { formEl.reset(); load(); setOpenId(saved.id); toast.success("Book is live for this class. Now upload its PDF."); }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save"));
        }}>
          <input name="title" required placeholder={tr("Book title")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="subject" required placeholder={tr("Subject")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="language" defaultValue="Hindi" placeholder={tr("Language")} className="min-h-11 rounded-xl border border-line px-3" />
          <select name="board" aria-label={tr("Board")} className="min-h-11 rounded-xl border border-line px-3">
            <option value="both">{tr("CBSE and RBSE")}</option>
            <option value="cbse">{tr("CBSE")}</option>
            <option value="rbse">{tr("RBSE")}</option>
          </select>
          <input name="code" placeholder={tr("Code, optional")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="parts" type="number" min={1} defaultValue={1} aria-label={tr("Parts")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="link" placeholder={tr("https:// book link, optional")} className="min-h-11 rounded-xl border border-line px-3" />
          <textarea name="body" placeholder={tr("Short chapter text, optional")} className="min-h-24 rounded-xl border border-line px-3 py-2" />
          <Btn>{tr("Add book")}</Btn>
        </form>
      </Fold>
      <Fold title={tr("Online tests")} hint={tests.length ? tr("{0} for class {1}", tests.length, klass) : tr("None for this class yet")}>
        {tests.map((test) => (
          <div key={test.id} className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-sm">{tr("{0} · {1} · {2} questions", test.subject, test.title, test.questions)}</p>
            <Btn kind="line" onClick={() => void removeTest({ data: { testId: test.id } }).then(() => load())}>{tr("Remove")}</Btn>
          </div>
        ))}
        <form className="mt-4 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void saveTest({ data: { classLabel: klass, subject: String(form.get("subject") ?? ""), title: String(form.get("title") ?? ""), questions } })
            .then(() => { setQuestions([]); event.currentTarget.reset(); load(); toast.success("Test is live."); })
            .catch((error) => toast.error(error instanceof Error ? error.message : "Could not save"));
        }}>
          <input name="title" required placeholder={tr("Test title")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="subject" required placeholder={tr("Subject")} className="min-h-11 rounded-xl border border-line px-3" />
          <input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={tr("Question")} className="min-h-11 rounded-xl border border-line px-3" />
          {options.map((option, index) => (
            <input key={index} value={option} onChange={(event) => setOptions((prev) => prev.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={tr("Option {0}", index + 1)} className="min-h-11 rounded-xl border border-line px-3" />
          ))}
          <label className="text-sm">{tr("Correct option")}<select value={answer} onChange={(event) => setAnswer(Number(event.target.value))} className="ml-2 min-h-11 rounded-xl border border-line px-3">
              <option value={0}>1</option><option value={1}>2</option><option value={2}>3</option><option value={3}>4</option>
            </select>
          </label>
          <Btn type="button" kind="line" onClick={() => {
            if (!prompt.trim() || options.some((option) => !option.trim())) { toast.error("Write the question and four options."); return; }
            setQuestions((prev) => [...prev, { prompt, options, answerIndex: answer }]);
            setPrompt("");
            setOptions(["", "", "", ""]);
          }}>{tr("Add this question ({0})", questions.length)}</Btn>
          <Btn>{tr("Save test")}</Btn>
        </form>
      </Fold>
    </div>
  );
}

type ShelfBook = Awaited<ReturnType<typeof myBooks>>["books"][number];

/** A covered textbook: cloth in the subject's colour, a darker spine, and a pasted name label. */
function BookCover({ book, onOpen }: { book: ShelfBook; onOpen: () => void }) {
  return (
    <div>
      <button type="button" onClick={onOpen} aria-label={tr("Open {0}", book.title)} className="relative block aspect-[3/4] w-full overflow-hidden rounded-l-[0.3rem] rounded-r-xl p-3 pl-6 text-left shadow-[0_10px_18px_-12px_rgb(23_34_77/0.7)] transition active:scale-[0.98]" style={{ background: subjectColor(book.subject) }}>
        <span aria-hidden className="absolute inset-y-0 left-0 w-3 bg-black/25" />
        <span className="flex h-full flex-col justify-between">
          <span className="notebook-label block p-3.5">
            <span className="line-clamp-4 text-lg leading-tight font-bold">{book.title}</span>
          </span>
          <span className="text-sm font-semibold text-white">{tr(book.subject)}<span className="block font-normal text-white/90">{book.chapters ? tr("{0} chapters", book.chapters) : tr("Learn with AI")}</span></span>
        </span>
      </button>
      {book.body ? <details className="mt-1 text-sm"><summary className="min-h-11 py-2.5 font-semibold text-blue">{tr("Short text")}</summary><p className="whitespace-pre-wrap">{book.body}</p></details> : null}
      {book.link ? <a className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-blue" href={book.link} target="_blank" rel="noreferrer">{tr("Open the linked file")}</a> : null}
    </div>
  );
}

export function ClassBooks() {
  const role = useCampus().ws.profile.activeRole;
  const [pack, setPack] = useState<Awaited<ReturnType<typeof myBooks>> | null>(null);
  const [tests, setTests] = useState<Awaited<ReturnType<typeof myTests>>>([]);
  const [open, setOpen] = useState<Awaited<ReturnType<typeof testPaper>> | null>(null);
  const { bookId, openBook } = useBookPlace();
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [score, setScore] = useState("");
  function load() {
    void myBooks().then(setPack).catch((error) => toast.error(error instanceof Error ? error.message : "No books"));
    void myTests().then(setTests).catch(() => setTests([]));
  }
  useEffect(() => { load(); }, []);
  if (bookId) return <BookReader />;
  return (
    <div>
      {role === "parent" ? <PageTitle title={tr("Textbooks")} eyebrow={pack ? tr("Class {0}, {1}", pack.classLabel, pack.board.toUpperCase()) : undefined} /> : null}
      {!pack ? <Waiting label={tr("Opening the bookshelf")} /> : null}
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
        {(pack?.books ?? []).map((bookRow) => <BookCover key={bookRow.id} book={bookRow} onOpen={() => openBook(bookRow.id)} />)}
      </div>
      {pack && !pack.books.length ? <Empty>{tr("No textbook for class {0} yet. The school office adds it under Books.", pack.classLabel)}</Empty> : null}
      {tests.length ? <SectionTitle title={tr("Online tests")} /> : null}
      {tests.map((test) => (
        <Card key={test.id} className="mt-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg">{test.title}</h3>
              <p className="text-sm text-muted">{tr("{0}, {1} questions", test.subject, test.questions)}</p>
            </div>
            {test.best == null ? null : <Badge tone="green">{tr("Best {0}/{1}", test.best, test.questions)}</Badge>}
          </div>
          <Btn className="mt-2" kind="line" onClick={() => void testPaper({ data: { testId: test.id } }).then((paper) => { setOpen(paper); setChoices({}); setScore(""); })}>{tr("Start")}</Btn>
        </Card>
      ))}
      {open ? (
        <Card className="mt-3">
          <h3 className="text-lg">{open.title}</h3>
          {open.questions.map((question, index) => (
            <fieldset key={question.id} className="mt-3">
              <legend className="text-sm font-medium">{index + 1}. {question.prompt}</legend>
              {question.options.map((option, choice) => (
                <label key={option} className="mt-2 flex min-h-12 items-center gap-3 rounded-xl border border-line px-3 has-checked:border-blue has-checked:bg-blue-tint">
                  <input type="radio" name={question.id} checked={choices[question.id] === choice} onChange={() => setChoices((prev) => ({ ...prev, [question.id]: choice }))} />
                  {option}
                </label>
              ))}
            </fieldset>
          ))}
          <Btn className="mt-3" onClick={() => void submitTest({ data: { testId: open.id, answers: Object.entries(choices).map(([questionId, choice]) => ({ questionId, choice })) } }).then((result) => { setScore(`${result.score}/${result.total}`); load(); }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not submit"))}>{tr("Submit")}</Btn>
          {score ? <p role="status" className="mt-3 rounded-xl bg-mint p-3 text-lg font-bold text-green">{tr("Score {0}", score)}</p> : null}
        </Card>
      ) : null}
    </div>
  );
}
