import { useMemo, useState } from "react";
import { useSearch } from "@tanstack/react-router";
import { toast } from "sonner";
import { lessonsFor, stageOf } from "@/lib/edubharat/domain";
import type { Node, QuizReview } from "@/lib/edubharat/types";
import { Area, Btn, Card, Monogram, PageTitle } from "./bits";
import { useCampus } from "./provider";
import { ClassBooks } from "./catalog";
import { DailyDesk } from "./daily";
import { MoreDesk } from "./more";
import { PaperVault } from "./tools";

export function StudentDesk({ section }: { section: string }) {
  if (section === "learn") return <Learn />;
  if (section === "ai") return <AiTeacher />;
  if (section === "progress") return <Progress />;
  if (section === "profile") return <Profile />;
  if (section === "papers") return <Papers />;
  if (section === "more") return <MoreDesk />;
  if (section === "daily") return <DailyDesk />;
  return <Home />;
}

function Papers() {
  const { learner } = useCampus();
  if (!learner) return <p className="text-sm">This login is not linked to a student yet. Ask the school for a student invite that names you.</p>;
  return <PaperVault learnerId={learner.id} />;
}

function Home() {
  const { ws, learner, school, setSection, save } = useCampus();
  const lang = ws.profile.language;
  if (!learner || !school) return <p>Choose a student from the school desk.</p>;
  const slots = ws.slots.filter((slot) => slot.schoolId === school.id && slot.classLabel === learner.classLabel);
  const homework = ws.homework.filter((item) => item.schoolId === school.id && item.classLabel === learner.classLabel);
  const event = ws.events.find((item) => item.schoolId === school.id);
  const tasks = ws.planner.filter((task) => task.learnerId === learner.id);
  const days = event ? daysUntil(event.day, ws.today) : null;
  return (
    <div>
      <PageTitle eyebrow={school.district} title={lang === "hi" ? `नमस्ते, ${learner.name.split(" ")[0]}` : `Hello, ${learner.name.split(" ")[0]}`} />
      {school.sample && !school.sampleAck ? <SampleNote /> : null}
      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <p className="text-sm text-muted">Class {learner.classLabel}-{learner.section} · Roll {learner.rollNo}</p>
          <h2 className="mt-1 font-display text-2xl">{stageLabel(stageOf(learner.classLabel), lang)}</h2>
          <button type="button" className="mt-4 min-h-11 text-sm text-green" onClick={() => setSection("learn")}>
            {lang === "hi" ? "आज का पाठ खोलें" : "Open today’s lesson"}
          </button>
        </Card>
        <Card>
          <p className="text-sm text-muted">{lang === "hi" ? "अवधि" : "Periods"}</p>
          <ul className="mt-2 space-y-2">
            {slots.map((slot) => (
              <li key={slot.id} className="flex justify-between text-sm">
                <span>{slot.periodNo}. {slot.subject}</span>
                <span className="text-muted">{slot.teacherName}</span>
              </li>
            ))}
            {!slots.length ? <li className="text-sm text-muted">No periods yet.</li> : null}
          </ul>
        </Card>
        <Card>
          <p className="text-sm text-muted">{lang === "hi" ? "गृहकार्य" : "Homework"}</p>
          {homework.map((item) => (
            <p key={item.id} className="mt-2 text-sm">
              {item.subject}: {item.title}
              <span className="text-muted"> · due {item.dueOn}</span>
            </p>
          ))}
          {!homework.length ? <p className="mt-2 text-sm text-muted">Nothing due.</p> : null}
        </Card>
        <Card>
          <p className="text-sm text-muted">{lang === "hi" ? "योजना" : "Planner"}</p>
          {tasks.map((task) => (
            <label key={task.id} className="mt-2 flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={task.done}
                onChange={() => void save({ type: "planner.toggle", schoolId: school.id, taskId: task.id })}
              />
              {task.title}
            </label>
          ))}
          {event ? (
            <p className="mt-3 text-sm tabular-nums">
              {event.title}: {days != null && days >= 0 ? `${days} days` : event.day}
            </p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}

function SampleNote() {
  const { save, school } = useCampus();
  if (!school) return null;
  return (
    <Card className="mb-4">
      <p className="text-sm">
        Kalyan Vidya Mandir is sample data so you can walk through Edu Bharat. It is not a live enrolment. Remove the sample students before a real campus goes live.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn kind="line" onClick={() => void save({ type: "profile", sampleAck: true, schoolId: school.id })}>
          I understand
        </Btn>
        <Btn kind="ghost" onClick={() => void save({ type: "sample.clear", schoolId: school.id })}>
          Remove sample students
        </Btn>
      </div>
    </Card>
  );
}

function Learn() {
  const { ws, learner, school, setSection } = useCampus();
  const search = useSearch({ from: "/app" });
  const [tab, setTab] = useState<"lessons" | "homework" | "planner" | "future" | "books">("lessons");
  const lang = ws.profile.language;
  if (!learner || !school) return null;
  const nodes = lessonsFor(ws.nodes, learner);
  const open = nodes.find((node) => node.id === search.node) ?? null;
  return (
    <div>
      <PageTitle eyebrow={`Class ${learner.classLabel}`} title={lang === "hi" ? "पढ़ाई" : "Learn"} />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {(["lessons", "books", "homework", "planner", "future"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${tab === item ? "bg-green text-green-ink" : "border border-line"}`}
          >
            {item}
          </button>
        ))}
      </div>
      {tab === "lessons" && !open ? (
        <div className="grid gap-3">
          {nodes.map((node) => (
            <button key={node.id} type="button" onClick={() => setSection("learn", { node: node.id })} className="rounded-card border border-line bg-surface p-4 text-left">
              <p className="text-xs text-marigold">{node.subject}</p>
              <h2 className="font-display text-2xl">{node.chapterTitle}</h2>
              <p className="text-sm text-muted">{lang === "hi" ? node.summaryHi : node.summaryEn}</p>
            </button>
          ))}
        </div>
      ) : null}
      {tab === "lessons" && open ? <Lesson node={open} /> : null}
      {tab === "books" ? <ClassBooks /> : null}
      {tab === "homework" ? <HomeworkBox /> : null}
      {tab === "planner" ? <PlannerBox /> : null}
      {tab === "future" ? <FutureBox /> : null}
    </div>
  );
}

function Lesson({ node }: { node: Node }) {
  const { ws, learner, school, save, setSection } = useCampus();
  const lang = ws.profile.language;
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [hints, setHints] = useState<Record<string, boolean>>({});
  const [review, setReview] = useState<QuizReview[] | null>(null);
  if (!learner || !school) return null;
  const done = ws.progress.some((item) => item.learnerId === learner.id && item.nodeId === node.id);
  const questions = ws.questions.filter((item) => item.nodeId === node.id);
  const offlineKey = `eb-lesson-${node.id}`;
  return (
    <article>
      <button type="button" className="text-sm text-green" onClick={() => setSection("learn")}>
        {lang === "hi" ? "सभी पाठ" : "All lessons"}
      </button>
      <h2 className="mt-2 font-display text-3xl">{node.chapterTitle}</h2>
      <p className="mt-3 whitespace-pre-wrap leading-relaxed">{lang === "hi" ? node.bodyHi : node.bodyEn}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Btn
          onClick={() => void save({ type: "progress.toggle", schoolId: school.id, learnerId: learner.id, nodeId: node.id })}
        >
          {done ? (lang === "hi" ? "पूरा चिह्न हटाएँ" : "Mark as not done") : lang === "hi" ? "पूरा हुआ" : "Mark complete"}
        </Btn>
        <Btn
          kind="line"
          onClick={() => {
            localStorage.setItem(offlineKey, JSON.stringify(node));
            toast(lang === "hi" ? "इस फ़ोन पर सहेजा" : "Saved on this device");
          }}
        >
          {lang === "hi" ? "ऑफ़लाइन सहेजें" : "Save offline"}
        </Btn>
      </div>
      {questions.length ? (
        <div className="mt-6 space-y-4">
          <h3 className="font-display text-2xl">{lang === "hi" ? "अभ्यास" : "Practice"}</h3>
          {questions.map((question) => (
            <Card key={question.id}>
              <p>{lang === "hi" ? question.promptHi : question.promptEn}</p>
              <div className="mt-2 grid gap-2">
                {question.options.map((option, index) => (
                  <label key={option} className="flex min-h-11 items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name={question.id}
                      checked={choices[question.id] === index}
                      onChange={() => setChoices((prev) => ({ ...prev, [question.id]: index }))}
                    />
                    {option}
                  </label>
                ))}
              </div>
              <button type="button" className="mt-2 text-sm text-marigold" onClick={() => setHints((prev) => ({ ...prev, [question.id]: true }))}>
                {lang === "hi" ? "संकेत" : "Hint"}
              </button>
              {hints[question.id] ? <p className="text-sm text-muted">{lang === "hi" ? question.hintHi : question.hintEn}</p> : null}
            </Card>
          ))}
          <Btn
            onClick={() => {
              void save({
                type: "quiz.submit",
                schoolId: school.id,
                learnerId: learner.id,
                nodeId: node.id,
                answers: questions.map((question) => ({
                  questionId: question.id,
                  choice: choices[question.id] ?? 0,
                })),
              }).then((result) => {
                if (result?.review) setReview(result.review);
              });
            }}
          >
            {lang === "hi" ? "जाँचें" : "Check"}
          </Btn>
          {review?.map((item) => (
            <p key={item.id} className="text-sm">
              {item.correct ? "Correct. " : "Not yet. "}
              {lang === "hi" ? item.explanationHi : item.explanationEn}
            </p>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">Practice questions for this note are not loaded yet.</p>
      )}
    </article>
  );
}

function HomeworkBox() {
  const { ws, learner, school, save } = useCampus();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, { name: string; data: string }>>({});
  if (!learner || !school) return null;
  const list = ws.homework.filter((item) => item.schoolId === school.id && item.classLabel === learner.classLabel);
  return (
    <div className="space-y-3">
      {list.map((item) => {
        const sub = ws.submissions.find((entry) => entry.homeworkId === item.id && entry.learnerId === learner.id);
        return (
          <Card key={item.id}>
            <h3 className="font-display text-2xl">{item.title}</h3>
            <p className="text-sm text-muted">{item.subject} · due {item.dueOn}</p>
            <p className="mt-2 text-sm">{item.instructions}</p>
            <Area label="Your answer" value={notes[item.id] ?? sub?.note ?? ""} onChange={(event) => setNotes((prev) => ({ ...prev, [item.id]: event.target.value }))} />
            <input
              type="file"
              accept="image/*"
              className="mt-2 text-sm"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > 120_000) {
                  toast.error("Photo is too large. Keep it under 120KB.");
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => setFiles((prev) => ({ ...prev, [item.id]: { name: file.name, data: String(reader.result) } }));
                reader.readAsDataURL(file);
              }}
            />
            <Btn
              className="mt-3"
              onClick={() =>
                void save({
                  type: "homework.submit",
                  schoolId: school.id,
                  homeworkId: item.id,
                  learnerId: learner.id,
                  note: notes[item.id] ?? sub?.note ?? "",
                  attachmentName: files[item.id]?.name,
                  attachmentData: files[item.id]?.data,
                })
              }
            >
              Submit
            </Btn>
            {sub ? <p className="mt-2 text-sm text-muted">Status: {sub.status}{sub.feedback ? ` · ${sub.feedback}` : ""}</p> : null}
          </Card>
        );
      })}
    </div>
  );
}

function PlannerBox() {
  const { ws, learner, school, save } = useCampus();
  const [title, setTitle] = useState("");
  if (!learner || !school) return null;
  const tasks = ws.planner.filter((task) => task.learnerId === learner.id);
  return (
    <Card>
      {tasks.map((task) => (
        <label key={task.id} className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={task.done} onChange={() => void save({ type: "planner.toggle", schoolId: school.id, taskId: task.id })} />
          {task.title}
        </label>
      ))}
      <div className="mt-3 flex gap-2">
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Add a study block" className="min-h-11 flex-1 rounded-full border border-line bg-bg px-3" />
        <Btn
          onClick={() => {
            if (!title.trim()) return;
            void save({ type: "planner.add", schoolId: school.id, learnerId: learner.id, title, dayLabel: "Today" });
            setTitle("");
          }}
        >
          Add
        </Btn>
      </div>
    </Card>
  );
}

function FutureBox() {
  const { ws, learner } = useCampus();
  const lang = ws.profile.language;
  const stage = learner ? stageOf(learner.classLabel) : "primary";
  const note = ws.careers.find((item) => item.stage === stage);
  return (
    <div className="space-y-3">
      {note ? (
        <Card>
          <h2 className="font-display text-2xl">{lang === "hi" ? note.titleHi : note.titleEn}</h2>
          <p className="mt-2 text-sm">{lang === "hi" ? note.bodyHi : note.bodyEn}</p>
        </Card>
      ) : null}
      {ws.scholarships.map((item) => (
        <Card key={item.id}>
          <h3 className="font-display text-xl">{item.title}</h3>
          <p className="text-sm text-muted">{item.forClasses}</p>
          <p className="mt-2 text-sm">{item.eligibility}</p>
          <p className="mt-2 text-sm">{item.timingNote}</p>
          <a className="mt-2 inline-flex min-h-11 items-center text-sm text-green" href={item.officialUrl} target="_blank" rel="noreferrer">
            Official site
          </a>
        </Card>
      ))}
      <Card>
        <p className="text-sm">Board rules: confirm on the official sites, not in a chat forward.</p>
        <a className="mt-2 block text-sm text-green" href="https://rajeduboard.rajasthan.gov.in" target="_blank" rel="noreferrer">RBSE</a>
        <a className="block text-sm text-green" href="https://www.cbse.gov.in" target="_blank" rel="noreferrer">CBSE</a>
      </Card>
    </div>
  );
}

function AiTeacher() {
  const { ws, learner, ask, busy } = useCampus();
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const turns = ws.aiTurns.filter((turn) => !learner || turn.learnerId === learner.id);
  const lang = ws.profile.language;
  async function send(message = text, image?: string) {
    if (!message.trim() && !image) return;
    setText("");
    await ask(message, image);
  }
  return (
    <div>
      <PageTitle eyebrow={`${ws.aiUsedToday}/${ws.aiDailyCap} today`} title={lang === "hi" ? "एआई शिक्षक" : "AI teacher"} />
      <p className="mb-4 max-w-xl text-sm text-muted">
        {learner ? `${learner.name}, class ${learner.classLabel}. ` : ""}
        Answers stay at your class level. Hints come before finished solutions. Spoken playback uses this device, not a server voice.
      </p>
      <div className="space-y-3">
        {turns.map((turn) => (
          <Card key={turn.id} className={turn.role === "assistant" ? "" : "bg-green/10"}>
            <p className="whitespace-pre-wrap text-sm">{turn.content}</p>
            {turn.role === "assistant" ? (
              <button
                type="button"
                className="mt-2 text-sm text-green"
                onClick={() => {
                  if (!window.speechSynthesis) return;
                  window.speechSynthesis.cancel();
                  const utterance = new SpeechSynthesisUtterance(turn.content);
                  utterance.lang = lang === "hi" ? "hi-IN" : "en-IN";
                  window.speechSynthesis.speak(utterance);
                }}
              >
                Listen
              </button>
            ) : null}
          </Card>
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <Area label={lang === "hi" ? "सवाल" : "Question"} value={text} onChange={(event) => setText(event.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Btn disabled={busy} onClick={() => void send()}>Ask</Btn>
          <Btn
            kind="line"
            disabled={busy}
            onClick={() => {
              const host = window as unknown as {
                SpeechRecognition?: new () => SpeechRec;
                webkitSpeechRecognition?: new () => SpeechRec;
              };
              const Ctor = host.SpeechRecognition || host.webkitSpeechRecognition;
              if (!Ctor) {
                toast.error("Voice input is not available in this browser.");
                return;
              }
              const rec = new Ctor();
              rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
              rec.onresult = (event) => {
                const said = event.results[0]?.[0]?.transcript ?? "";
                setText(said);
                setListening(false);
              };
              rec.onend = () => setListening(false);
              setListening(true);
              rec.start();
            }}
          >
            {listening ? "Listening…" : "Speak"}
          </Btn>
          {!ws.profile.lowData ? (
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-4 text-sm">
              Photo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (file.size > 900_000) {
                    toast.error("Use a smaller photo.");
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => void send(text || "Explain this question.", String(reader.result));
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          ) : null}
        </div>
      </div>
    </div>
  );
}

type SpeechRec = {
  lang: string;
  start: () => void;
  onresult: ((event: { results: Record<number, Record<number, { transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
};

function Progress() {
  const { ws, learner } = useCampus();
  const lang = ws.profile.language;
  const stats = useMemo(() => {
    if (!learner) return [];
    const nodes = lessonsFor(ws.nodes, learner);
    const subjects = [...new Set(nodes.map((node) => node.subject))];
    return subjects.map((subject) => {
      const mine = nodes.filter((node) => node.subject === subject);
      const done = mine.filter((node) => ws.progress.some((item) => item.learnerId === learner.id && item.nodeId === node.id)).length;
      return { subject, done, total: mine.length };
    });
  }, [learner, ws.nodes, ws.progress]);
  return (
    <div>
      <PageTitle title={lang === "hi" ? "प्रगति" : "Progress"} />
      <div className="grid gap-3">
        {stats.map((item) => (
          <Card key={item.subject}>
            <div className="flex justify-between text-sm">
              <span>{item.subject}</span>
              <span className="tabular-nums">{item.done}/{item.total}</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-line">
              <div className="h-2 rounded-full bg-green" style={{ width: `${item.total ? (item.done / item.total) * 100 : 0}%` }} />
            </div>
          </Card>
        ))}
      </div>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">{lang === "hi" ? "अभ्यास अंक" : "Practice scores"}</h2>
        {ws.quizzes.filter((item) => item.learnerId === learner?.id).slice(0, 6).map((item) => (
          <p key={`${item.nodeId}-${item.score}`} className="text-sm tabular-nums">{item.nodeId}: {item.score}/{item.total}</p>
        ))}
      </Card>
    </div>
  );
}

function Profile() {
  const { ws, learner, school, save } = useCampus();
  const lang = ws.profile.language;
  if (!learner || !school) return null;
  return (
    <div>
      <PageTitle title={learner.name} />
      <Card className="flex gap-3">
        <Monogram name={learner.name} />
        <div className="text-sm">
          <p>{school.name}, {school.branchName}</p>
          <p>Class {learner.classLabel}-{learner.section} · Roll {learner.rollNo}</p>
          <p>{school.academicYear} · {learner.boardId.toUpperCase()} {learner.stream ? `· ${learner.stream}` : ""}</p>
          <p className="text-muted">Guardian {learner.guardianName} · {learner.guardianPhone}</p>
          <p className="text-muted">Consent recorded {learner.consentOn}</p>
        </div>
      </Card>
      <Card className="mt-3">
        <label className="flex min-h-11 items-center justify-between text-sm">
          {lang === "hi" ? "कम डेटा" : "Low-data mode"}
          <input type="checkbox" checked={ws.profile.lowData} onChange={(event) => void save({ type: "profile", lowData: event.target.checked })} />
        </label>
        <p className="text-xs text-muted">Photos stay off. Lessons you saved remain on this device.</p>
      </Card>
      <LearnerSwitch />
    </div>
  );
}

export function LearnerSwitch() {
  const { ws, save } = useCampus();
  if (ws.learners.length < 2) return null;
  return (
    <label className="mt-3 block text-sm">
      <span className="text-muted">Student</span>
      <select
        className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3"
        value={ws.profile.activeLearnerId ?? ""}
        onChange={(event) => void save({ type: "profile", activeLearnerId: event.target.value })}
      >
        {ws.learners.map((learner) => (
          <option key={learner.id} value={learner.id}>
            {learner.name} · {learner.classLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

function stageLabel(stage: string, lang: "en" | "hi") {
  const map: Record<string, [string, string]> = {
    early: ["Play, rhyme and first letters", "खेल, कविता और पहले अक्षर"],
    primary: ["Read, write and notice the world", "पढ़ो, लिखो और दुनिया देखो"],
    middle: ["Subjects, projects and questions", "विषय, परियोजना और सवाल"],
    secondary: ["Board chapters and revision", "बोर्ड के अध्याय और दोहराव"],
    senior: ["Stream, board and next step", "धारा, बोर्ड और अगला कदम"],
  };
  const pair = map[stage] ?? map.primary;
  return lang === "hi" ? pair?.[1] : pair?.[0];
}

function daysUntil(day: string, today: string) {
  const target = new Date(`${day}T00:00:00`).getTime();
  const start = new Date(`${today}T00:00:00`).getTime();
  return Math.round((target - start) / 86_400_000);
}

export function SampleBanner() {
  return <SampleNote />;
}
