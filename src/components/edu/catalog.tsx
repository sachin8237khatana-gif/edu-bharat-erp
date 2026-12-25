import { useEffect, useState } from "react";
import { toast } from "sonner";
import { adminBooks, adminTests, bookChapters, chapterPages, myBooks, myTests, removeBook, removeTest, saveBook, saveTest, submitTest, testPaper } from "@/lib/edubharat/catalog-api";
import { Btn, Card, PageTitle } from "./bits";

const classes = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

export function AdminCatalog() {
  const [klass, setKlass] = useState("10");
  const [books, setBooks] = useState<Awaited<ReturnType<typeof adminBooks>>>([]);
  const [tests, setTests] = useState<Awaited<ReturnType<typeof adminTests>>>([]);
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
      <PageTitle title="Books and tests" />
      <p className="mb-3 text-sm text-muted">Add a class book or an online test here. It shows for that class in every school. No app update is required. A full textbook file is a link. Short chapter text can live here.</p>
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {classes.map((item) => (
          <button key={item} type="button" onClick={() => { setKlass(item); load(item); }} className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${klass === item ? "bg-green text-green-ink" : "border border-line"}`}>Class {item}</button>
        ))}
      </div>
      <Card>
        <h2 className="font-display text-2xl">Class {klass}</h2>
        {books.map((book) => (
          <div key={book.id} className="mt-3 flex items-start justify-between gap-3 border-t border-line pt-3">
            <div>
              <p className="font-medium">{book.title}</p>
              <p className="text-sm text-muted">{book.language} · {book.code || book.subject} · {book.parts} parts · {book.link ? "Link" : book.body ? "Text" : "Title only"}</p>
            </div>
            <Btn kind="line" onClick={() => void removeBook({ data: { bookId: book.id } }).then(() => load())}>Remove</Btn>
          </div>
        ))}
        {!books.length ? <p className="mt-2 text-sm text-muted">No book for this class yet.</p> : null}
        <form className="mt-4 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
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
          } }).then(() => { event.currentTarget.reset(); load(); toast.success("Book is live for this class."); }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save"));
        }}>
          <input name="title" required placeholder="Book title" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="subject" required placeholder="Subject" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="language" defaultValue="Hindi" placeholder="Language" className="min-h-11 rounded-2xl border border-line px-3" />
          <select name="board" aria-label="Board" className="min-h-11 rounded-2xl border border-line px-3">
            <option value="both">CBSE and RBSE</option>
            <option value="cbse">CBSE</option>
            <option value="rbse">RBSE</option>
          </select>
          <input name="code" placeholder="Code, optional" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="parts" type="number" min={1} defaultValue={1} aria-label="Parts" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="link" placeholder="https:// book link, optional" className="min-h-11 rounded-2xl border border-line px-3" />
          <textarea name="body" placeholder="Short chapter text, optional" className="min-h-24 rounded-2xl border border-line px-3 py-2" />
          <Btn>Add book</Btn>
        </form>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Online test</h2>
        {tests.map((test) => (
          <div key={test.id} className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-sm">{test.subject} · {test.title} · {test.questions} questions</p>
            <Btn kind="line" onClick={() => void removeTest({ data: { testId: test.id } }).then(() => load())}>Remove</Btn>
          </div>
        ))}
        <form className="mt-4 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void saveTest({ data: { classLabel: klass, subject: String(form.get("subject") ?? ""), title: String(form.get("title") ?? ""), questions } })
            .then(() => { setQuestions([]); event.currentTarget.reset(); load(); toast.success("Test is live."); })
            .catch((error) => toast.error(error instanceof Error ? error.message : "Could not save"));
        }}>
          <input name="title" required placeholder="Test title" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="subject" required placeholder="Subject" className="min-h-11 rounded-2xl border border-line px-3" />
          <input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Question" className="min-h-11 rounded-2xl border border-line px-3" />
          {options.map((option, index) => (
            <input key={index} value={option} onChange={(event) => setOptions((prev) => prev.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={`Option ${index + 1}`} className="min-h-11 rounded-2xl border border-line px-3" />
          ))}
          <label className="text-sm">Correct option
            <select value={answer} onChange={(event) => setAnswer(Number(event.target.value))} className="ml-2 min-h-11 rounded-2xl border border-line px-3">
              <option value={0}>1</option><option value={1}>2</option><option value={2}>3</option><option value={3}>4</option>
            </select>
          </label>
          <Btn type="button" kind="line" onClick={() => {
            if (!prompt.trim() || options.some((option) => !option.trim())) { toast.error("Write the question and four options."); return; }
            setQuestions((prev) => [...prev, { prompt, options, answerIndex: answer }]);
            setPrompt("");
            setOptions(["", "", "", ""]);
          }}>Add this question ({questions.length})</Btn>
          <Btn>Save test</Btn>
        </form>
      </Card>
    </div>
  );
}

export function ClassBooks() {
  const [pack, setPack] = useState<Awaited<ReturnType<typeof myBooks>> | null>(null);
  const [tests, setTests] = useState<Awaited<ReturnType<typeof myTests>>>([]);
  const [open, setOpen] = useState<Awaited<ReturnType<typeof testPaper>> | null>(null);
  const [book, setBook] = useState<Awaited<ReturnType<typeof bookChapters>> | null>(null);
  const [pages, setPages] = useState<Awaited<ReturnType<typeof chapterPages>> | null>(null);
  const [pdf, setPdf] = useState("");
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [score, setScore] = useState("");
  function load() {
    void myBooks().then(setPack).catch((error) => toast.error(error instanceof Error ? error.message : "No books"));
    void myTests().then(setTests).catch(() => setTests([]));
  }
  useEffect(() => { load(); }, []);
  return (
    <div className="mt-4">
      <h2 className="font-display text-2xl">Class {pack?.classLabel ?? ""} books</h2>
      {(pack?.books ?? []).map((bookRow) => (
        <Card key={bookRow.id} className="mt-3">
          <p className="text-xs text-marigold">{bookRow.subject} · {bookRow.board?.toUpperCase()}</p>
          <h3 className="font-display text-2xl">{bookRow.title}</h3>
          <p className="text-sm text-muted">{bookRow.language} · {bookRow.code || "No code"} · {bookRow.chapters || bookRow.parts} parts</p>
          {bookRow.body ? <p className="mt-2 whitespace-pre-wrap text-sm">{bookRow.body}</p> : null}
          {bookRow.link ? <a className="mt-2 inline-flex min-h-11 items-center text-green" href={bookRow.link} target="_blank" rel="noreferrer">Open file</a> : null}
          <Btn className="mt-2" kind="line" onClick={() => void bookChapters({ data: { bookId: bookRow.id } }).then((next) => { setBook(next); setPages(null); })}>Chapters</Btn>
        </Card>
      ))}
      {!pack?.books.length ? <p className="mt-2 text-sm text-muted">No shared book for this class yet.</p> : null}
      {book ? (
        <Card className="mt-3">
          <h3 className="font-display text-2xl">{book.title}</h3>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {book.chapters.map((chapter) => (
              <button key={chapter.id} type="button" className="min-h-16 rounded-2xl border border-line px-3 text-left text-sm" onClick={() => {
                if (book.link) { setPdf(`${book.link}#page=${chapter.startPage}`); setPages(null); return; }
                void chapterPages({ data: { chapterId: chapter.id } }).then((next) => { setPages(next); setPage(0); setZoom(1); setPdf(""); });
              }}>
                {chapter.title}
                <span className="block text-xs text-muted">{chapter.pages} pages</span>
              </button>
            ))}
          </div>
          {!book.chapters.length ? <p className="mt-2 text-sm text-muted">No chapter pages yet.</p> : null}
        </Card>
      ) : null}
      {pdf ? <iframe title="Book" src={pdf} className="mt-3 h-[70vh] w-full rounded-2xl border border-line bg-white" /> : null}
      {pages ? (
        <Card className="mt-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-2xl">{pages.title}</h3>
            <div className="flex gap-2">
              <Btn kind="line" onClick={() => setZoom((value) => Math.max(0.8, value - 0.2))}>−</Btn>
              <Btn kind="line" onClick={() => setZoom((value) => Math.min(2.4, value + 0.2))}>+</Btn>
            </div>
          </div>
          {pages.pages[page] ? <img src={pages.pages[page].image} alt="" className="mx-auto mt-3 max-w-full" style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }} /> : <p className="text-sm text-muted">No page photo.</p>}
          <div className="mt-3 flex items-center justify-between">
            <Btn kind="line" onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</Btn>
            <p className="text-sm">{pages.pages.length ? page + 1 : 0}/{pages.pages.length}</p>
            <Btn kind="line" onClick={() => setPage((value) => Math.min(pages.pages.length - 1, value + 1))}>Next</Btn>
          </div>
        </Card>
      ) : null}
      <h2 className="mt-6 font-display text-2xl">Online test</h2>
      {tests.map((test) => (
        <Card key={test.id} className="mt-3">
          <p className="font-medium">{test.title}</p>
          <p className="text-sm text-muted">{test.subject} · {test.questions} questions{test.best == null ? "" : ` · best ${test.best}/${test.questions}`}</p>
          <Btn className="mt-2" kind="line" onClick={() => void testPaper({ data: { testId: test.id } }).then((paper) => { setOpen(paper); setChoices({}); setScore(""); })}>Start</Btn>
        </Card>
      ))}
      {open ? (
        <Card className="mt-3">
          <h3 className="font-display text-2xl">{open.title}</h3>
          {open.questions.map((question, index) => (
            <fieldset key={question.id} className="mt-3">
              <legend className="text-sm font-medium">{index + 1}. {question.prompt}</legend>
              {question.options.map((option, choice) => (
                <label key={option} className="mt-1 flex min-h-11 items-center gap-2 text-sm">
                  <input type="radio" name={question.id} checked={choices[question.id] === choice} onChange={() => setChoices((prev) => ({ ...prev, [question.id]: choice }))} />
                  {option}
                </label>
              ))}
            </fieldset>
          ))}
          <Btn className="mt-3" onClick={() => void submitTest({ data: { testId: open.id, answers: Object.entries(choices).map(([questionId, choice]) => ({ questionId, choice })) } }).then((result) => { setScore(`${result.score}/${result.total}`); load(); }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not submit"))}>Submit</Btn>
          {score ? <p className="mt-2 text-sm">Score {score}. The answer key stayed on the server.</p> : null}
        </Card>
      ) : null}
    </div>
  );
}
