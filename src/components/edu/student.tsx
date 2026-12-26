import { DoubtsDesk } from "./classwork";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearch } from "@tanstack/react-router";
import { Bot, Camera, ChevronRight, ClipboardList, Images, LibraryBig, Mic, SendHorizontal, Video, Volume2 } from "lucide-react";
import { lessonsFor, stageOf } from "@/lib/edubharat/domain";
import type { Node, QuizReview } from "@/lib/edubharat/types";
import { Area, Badge, Btn, Card, Empty, Monogram, PageTitle, SectionTitle, shortDay, subjectColor, Tabs, toneOf, Welcome } from "./bits";
import { Scene } from "./art";
import { useCampus } from "./provider";
import { ClassBooks } from "./catalog";
import { RecentActivity } from "./command-center";
import { DailyDesk } from "./daily";
import { MoreDesk } from "./more";
import { PaperVault } from "./tools";
import { ExamsDesk, LiveDesk, PhotosDesk } from "./class-desk";
import { PlayDesk } from "./kids";
import { ClassLessons } from "./lessons";
import { Tiles } from "./principal";
import { onDay, WeekDesk, weekdayOf } from "./timetable";
import { useCover } from "./use-cover";
import { isSmall } from "@/lib/edubharat/power";
import { toast, tr } from "./words";

export function StudentDesk({ section }: { section: string }) {
  if (section === "timetable") return <WeekDesk />;
  if (section === "lessons") return <ClassLessons />;
  if (section === "doubts") return <DoubtsDesk />;
  if (section === "learn") return <Learn />;
  if (section === "ai") return <AiTeacher />;
  if (section === "progress") return <Progress />;
  if (section === "profile") return <Profile />;
  if (section === "papers") return <Papers />;
  if (section === "more") return <MoreDesk />;
  if (section === "daily") return <DailyDesk />;
  if (section === "live") return <LiveDesk />;
  if (section === "exams") return <ExamsDesk />;
  if (section === "photos") return <PhotosDesk />;
  if (section === "play") return <PlayDesk />;
  return <Home />;
}

function Papers() {
  const { learner } = useCampus();
  if (!learner) return <p className="text-sm">{tr("This login is not linked to a student yet. Ask the school for a student invite that names you.")}</p>;
  return <PaperVault learnerId={learner.id} />;
}

/** The last recorded days, one box a day, the way a register shows them. */
export function AttendanceStrip({ learnerId }: { learnerId: string }) {
  const { ws } = useCampus();
  const hi = ws.profile.language === "hi";
  const rows = ws.attendance.filter((row) => row.learnerId === learnerId).sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-7);
  if (!rows.length) return <p className="text-sm text-muted">{hi ? "इस सप्ताह हाज़िरी नहीं लगी।" : "No attendance marked this week yet."}</p>;
  const ink = { present: "bg-mint text-green", absent: "bg-red-tint text-berry", late: "bg-yellow-tint text-marigold" } as const;
  return (
    <ul className="grid grid-cols-7 gap-1.5">
      {rows.map((row) => (
        <li key={row.id} aria-label={`${row.day} ${tr(row.status)}`} className={`rounded-lg py-1.5 text-center ${ink[row.status]}`}>
          <span className="block text-lg leading-tight font-bold">{row.status[0]?.toUpperCase()}</span>
          <span className="block text-xs">{new Date(`${row.day}T00:00:00`).toLocaleDateString(hi ? "hi-IN" : "en-IN", { weekday: "short" })}</span>
        </li>
      ))}
    </ul>
  );
}

function dueText(days: number, hi: boolean) {
  if (days < 0) return hi ? "देर हो गई" : "Overdue";
  if (days === 0) return hi ? "आज" : "Today";
  if (days === 1) return hi ? "कल" : "Tomorrow";
  return hi ? `${days} दिन` : `${days} days`;
}

function Home() {
  const { ws, learner, school, setSection, save } = useCampus();
  const photo = useCover(school?.id);
  const hi = ws.profile.language === "hi";
  if (!learner || !school) return <Empty>{tr("This login is not linked to a student yet. Ask the school for an invite that names you.")}</Empty>;
  const slots = onDay(ws.slots.filter((slot) => slot.schoolId === school.id && slot.classLabel === learner.classLabel), weekdayOf(ws.today));
  const homework = ws.homework.filter((item) => item.schoolId === school.id && item.classLabel === learner.classLabel);
  const event = ws.events.find((item) => item.schoolId === school.id && item.day >= ws.today);
  const tasks = ws.planner.filter((task) => task.learnerId === learner.id);
  const small = isSmall(learner.classLabel) && !(ws.offFeatures ?? []).includes("play");
  return (
    <div>
      <h1 className="sr-only">{hi ? "घर" : "Home"}</h1>
      <Welcome scene="student" photo={photo} hi={hi} name={learner.name} sub={school.appDisplayName || school.name} facts={[[hi ? "कक्षा" : "Class", `${learner.classLabel} ${learner.section}`], [hi ? "रोल नं." : "Roll no.", learner.rollNo || "–"], [hi ? "बोर्ड" : "Board", learner.boardId.toUpperCase()], [hi ? "सत्र" : "Session", school.academicYear]]} />
      {school.sample && !school.sampleAck ? <SampleNote /> : null}
      {small ? (
        <button type="button" onClick={() => setSection("play")} className="relative mb-3 block h-36 w-full overflow-hidden rounded-card text-left text-[#17224d] transition active:scale-[0.99]">
          <Scene name="play" className="absolute inset-0 h-full w-full" />
          <span className="absolute top-4 left-4 max-w-[50%]"><span className="block text-2xl leading-[1.1] font-bold">{hi ? "सुनो और खेलो" : "Listen and play"}</span><span className="mt-1 block leading-snug">{hi ? "अ आ इ, ए बी सी, गिनती, कविता" : "ABC, अ आ इ, counting, rhymes"}</span></span>
        </button>
      ) : null}

      <Tiles items={[
        { id: "live", label: hi ? "लाइव कक्षा" : "Live classes", icon: Video, feature: "live" },
        { id: "exams", label: hi ? "परीक्षा और रिपोर्ट" : "Exams and report", icon: ClipboardList, feature: "" },
        { id: "ai", label: hi ? "एआई शिक्षक" : "AI teacher", icon: Bot, feature: "ai" },
        { id: "photos", label: hi ? "स्कूल की तस्वीरें" : "School photos", icon: Images, feature: "photos" },
      ].filter((item) => !(ws.offFeatures ?? []).includes(item.feature))} />

      <Card>
        <h2 className="mb-2 text-lg">{hi ? "हाज़िरी" : "Attendance"}</h2>
        <AttendanceStrip learnerId={learner.id} />
      </Card>

      {stageOf(learner.classLabel) === "early" ? null : <button type="button" onClick={() => setSection("learn", { module: "books" })} className="mt-3 flex min-h-16 w-full items-center gap-3 rounded-card bg-navy p-4 text-left text-white transition active:scale-[0.99]">
        <LibraryBig aria-hidden className="h-7 w-7 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-tight font-semibold">{hi ? "मेरी किताबें" : "My textbooks"}</span>
          <span className="block text-sm text-white/85">{hi ? "अध्याय चुनें और यहीं पढ़ें" : "Pick a chapter and read it here"}</span>
        </span>
        <ChevronRight aria-hidden className="h-5 w-5 shrink-0" />
      </button>}

      <SectionTitle title={hi ? "आज की घंटियाँ" : "Today's periods"}><button type="button" className="min-h-11 font-semibold text-blue" onClick={() => setSection("timetable")}>{hi ? "पूरा हफ़्ता" : "Whole week"}</button></SectionTitle>
      {slots.length ? (
        <ol className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {slots.map((slot) => (
            <li key={slot.id} className="w-36 shrink-0 overflow-hidden rounded-card bg-surface shadow-lift">
              <p className="px-3 py-1.5 font-semibold text-white" style={{ background: subjectColor(slot.subject) }}>{hi ? `घंटी ${slot.periodNo}` : `Period ${slot.periodNo}`}</p>
              <div className="p-3">
                <p className="leading-tight font-semibold">{tr(slot.subject)}</p>
                <p className="mt-0.5 truncate text-sm text-muted">{tr(slot.teacherName)}</p>
                {slot.startsAt ? <p className="text-sm tabular-nums">{slot.startsAt}{slot.endsAt ? ` – ${slot.endsAt}` : ""}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : <Empty>{hi ? "आज कोई घंटी नहीं है।" : "No period today."}</Empty>}

      <SectionTitle title={hi ? "गृहकार्य" : "Homework"} />
      {homework.length ? (
        <div className="overflow-hidden rounded-card bg-surface shadow-lift">
          {homework.slice(0, 5).map((item) => {
            const sub = ws.submissions.find((entry) => entry.homeworkId === item.id && entry.learnerId === learner.id);
            const days = daysUntil(item.dueOn, ws.today);
            return (
              <button key={item.id} type="button" onClick={() => setSection("learn", { module: "homework" })} className="flex min-h-16 w-full items-center gap-3 border-b border-line px-4 py-2 text-left last:border-0 active:bg-sunk">
                <span aria-hidden className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: subjectColor(item.subject) }} />
                <span className="min-w-0 flex-1">
                  <span className="block leading-tight font-semibold">{item.title}</span>
                  <span className="block text-sm text-muted">{tr(item.subject)}</span>
                </span>
                {sub ? <Badge tone={toneOf(sub.status)}>{sub.status}</Badge> : <Badge tone={days < 0 ? "red" : days <= 1 ? "yellow" : "blue"}>{dueText(days, hi)}</Badge>}
              </button>
            );
          })}
        </div>
      ) : <Empty>{hi ? "अभी कोई गृहकार्य नहीं है।" : "No homework right now."}</Empty>}

      {tasks.length || event ? <SectionTitle title={hi ? "मेरी योजना" : "My plan"} /> : null}
      {tasks.length || event ? (
        <Card>
          {event ? (
            <p className="flex items-center justify-between gap-3 pb-1">
              <span className="font-semibold">{tr(event.title)}</span>
              <Badge tone="blue">{dueText(daysUntil(event.day, ws.today), hi)}</Badge>
            </p>
          ) : null}
          {tasks.map((task) => (
            <label key={task.id} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={task.done} onChange={() => void save({ type: "planner.toggle", schoolId: school.id, taskId: task.id })} />
              <span className={task.done ? "text-muted line-through" : ""}>{tr(task.title)}</span>
            </label>
          ))}
        </Card>
      ) : null}
      <RecentActivity />
    </div>
  );
}

function SampleNote() {
  const { save, school } = useCampus();
  if (!school) return null;
  return (
    <Card className="mb-4">
      <p className="text-sm">{tr("Kalyan Vidya Mandir is sample data so you can walk through Edu Bharat. It is not a live enrolment. Remove the sample students before a real campus goes live.")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn kind="line" onClick={() => void save({ type: "profile", sampleAck: true, schoolId: school.id })}>{tr("I understand")}</Btn>
        <Btn kind="ghost" onClick={() => void save({ type: "sample.clear", schoolId: school.id })}>{tr("Remove sample students")}</Btn>
      </div>
    </Card>
  );
}

type LearnTab = "lessons" | "homework" | "planner" | "future" | "books";
const learnTabs: [LearnTab, string, string][] = [
  ["lessons", "Lessons", "पाठ"],
  ["books", "Books", "किताबें"],
  ["homework", "Homework", "गृहकार्य"],
  ["planner", "Planner", "योजना"],
  ["future", "Scholarships", "छात्रवृत्ति"],
];

function Learn() {
  const { ws, learner, school, setSection } = useCampus();
  const search = useSearch({ from: "/app" });
  const hi = ws.profile.language === "hi";
  if (!learner || !school) return null;
  const tab = learnTabs.find(([id]) => id === search.module)?.[0] ?? "lessons";
  const nodes = lessonsFor(ws.nodes, learner);
  const open = nodes.find((node) => node.id === search.node) ?? null;
  if (tab === "lessons" && open) return <Lesson node={open} />;
  if (tab === "books" && search.book) return <ClassBooks />;
  return (
    <div>
      <PageTitle eyebrow={hi ? `कक्षा ${learner.classLabel}` : `Class ${learner.classLabel}`} title={hi ? "पढ़ाई" : "Learn"} />
      <Tabs items={learnTabs.map(([id, en, hindi]) => [id, hi ? hindi : en] as const)} value={tab} onChange={(next) => setSection("learn", { module: next })} />
      {tab === "lessons" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {nodes.map((node) => {
            const done = ws.progress.some((item) => item.learnerId === learner.id && item.nodeId === node.id);
            return (
              <button key={node.id} type="button" onClick={() => setSection("learn", { node: node.id })} className="flex overflow-hidden rounded-card bg-surface text-left shadow-lift transition active:scale-[0.99]">
                <span aria-hidden className="w-2.5 shrink-0" style={{ background: subjectColor(node.subject) }} />
                <span className="min-w-0 flex-1 p-4">
                  <span className="flex items-center justify-between gap-2 text-sm font-semibold" style={{ color: ws.profile.theme === "dark" ? undefined : subjectColor(node.subject) }}>
                    {tr(node.subject)}
                    {done ? <Badge tone="green">{hi ? "पूरा" : "Done"}</Badge> : null}
                  </span>
                  <span className="mt-0.5 block text-lg leading-tight font-semibold">{tr(node.chapterTitle)}</span>
                  <span className="mt-1 block text-sm text-muted">{hi ? node.summaryHi : node.summaryEn}</span>
                </span>
              </button>
            );
          })}
          {!nodes.length ? <Empty>{hi ? "इस कक्षा के पाठ अभी नहीं हैं। किताबें खोलकर पढ़ें।" : "No lessons for this class yet. Open Books to read your textbook."}</Empty> : null}
        </div>
      ) : null}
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
      <button type="button" className="min-h-11 font-semibold text-blue" onClick={() => setSection("learn")}>
        {lang === "hi" ? "सभी पाठ" : "All lessons"}
      </button>
      <h1 className="mt-1 text-[1.75rem]">{tr(node.chapterTitle)}</h1>
      <p className="mt-3 max-w-prose text-[1.08rem] leading-relaxed whitespace-pre-wrap">{lang === "hi" ? node.bodyHi : node.bodyEn}</p>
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
          <h3 className="text-lg">{lang === "hi" ? "अभ्यास" : "Practice"}</h3>
          {questions.map((question) => (
            <Card key={question.id}>
              <p>{lang === "hi" ? question.promptHi : question.promptEn}</p>
              <div className="mt-2 grid gap-2">
                {question.options.map((option, index) => (
                  <label key={option} className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-3 has-checked:border-blue has-checked:bg-blue-tint">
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
              <button type="button" className="mt-1 min-h-11 font-semibold text-blue" onClick={() => setHints((prev) => ({ ...prev, [question.id]: true }))}>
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
            <p key={item.id} className={`rounded-xl p-3 ${item.correct ? "bg-mint" : "bg-red-tint"}`}>
              <strong className={item.correct ? "text-green" : "text-berry"}>{item.correct ? tr("Correct. ") : tr("Not yet. ")}</strong>
              {lang === "hi" ? item.explanationHi : item.explanationEn}
            </p>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">{tr("Practice questions for this note are not loaded yet.")}</p>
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
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg">{tr(item.title)}</h3>
              {sub ? <Badge tone={toneOf(sub.status)}>{sub.status}</Badge> : <Badge tone="yellow">{tr("Not sent")}</Badge>}
            </div>
            <p className="text-sm text-muted">{tr("{0}, due {1}", item.subject, shortDay(item.dueOn, ws.profile.language === "hi"))}</p>
            <p className="mt-2 mb-3">{item.instructions}</p>
            <Area label={tr("Your answer")} value={notes[item.id] ?? sub?.note ?? ""} onChange={(event) => setNotes((prev) => ({ ...prev, [item.id]: event.target.value }))} />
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
            >{tr("Submit")}</Btn>
            {sub?.feedback ? <p className="mt-3 rounded-xl bg-blue-tint p-3 text-sm"><strong>{tr("Teacher:")}</strong> {sub.feedback}</p> : null}
          </Card>
        );
      })}
      {!list.length ? <Empty>{tr("No homework for class {0} right now.", learner.classLabel)}</Empty> : null}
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
          {tr(task.title)}
        </label>
      ))}
      <div className="mt-3 flex gap-2">
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={tr("Add a study block")} className="min-h-11 flex-1 rounded-xl border border-line px-3" />
        <Btn
          onClick={() => {
            if (!title.trim()) return;
            void save({ type: "planner.add", schoolId: school.id, learnerId: learner.id, title, dayLabel: "Today" });
            setTitle("");
          }}
        >{tr("Add")}</Btn>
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
          <h2 className="text-lg">{lang === "hi" ? note.titleHi : note.titleEn}</h2>
          <p className="mt-2 text-sm">{lang === "hi" ? note.bodyHi : note.bodyEn}</p>
        </Card>
      ) : null}
      {ws.scholarships.map((item) => (
        <Card key={item.id}>
          <h3 className="text-lg">{tr(item.title)}</h3>
          <p className="text-sm text-muted">{tr(item.forClasses)}</p>
          <p className="mt-2 text-sm">{tr(item.eligibility)}</p>
          <p className="mt-2 text-sm">{tr(item.timingNote)}</p>
          <a className="mt-2 inline-flex min-h-11 items-center text-sm text-green" href={item.officialUrl} target="_blank" rel="noreferrer">{tr("Official site")}</a>
        </Card>
      ))}
      <Card>
        <p className="text-sm">{tr("Board rules: confirm on the official sites, not in a chat forward.")}</p>
        <a className="mt-2 block text-sm text-green" href="https://rajeduboard.rajasthan.gov.in" target="_blank" rel="noreferrer">{tr("RBSE")}</a>
        <a className="block text-sm text-green" href="https://www.cbse.gov.in" target="_blank" rel="noreferrer">{tr("CBSE")}</a>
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
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [turns.length, busy]);

  function listen() {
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
  }

  function speak(content: string) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = lang === "hi" ? "hi-IN" : "en-IN";
    window.speechSynthesis.speak(utterance);
  }

  const round = "grid h-11 w-11 shrink-0 place-items-center rounded-full disabled:opacity-45";
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-11rem)] max-w-3xl flex-col">
      <PageTitle eyebrow={lang === "hi" ? `आज ${ws.aiUsedToday} / ${ws.aiDailyCap} सवाल` : `${ws.aiUsedToday} of ${ws.aiDailyCap} questions used today`} title={lang === "hi" ? "एआई शिक्षक" : "AI teacher"} />
      <div className="flex-1 space-y-3">
        {!turns.length ? (
          <Empty>{lang === "hi" ? "कोई भी सवाल पूछें। पहले संकेत मिलेगा, फिर पूरा हल।" : `Ask anything from your books. Answers stay at class ${learner?.classLabel ?? ""} level, and a hint comes before the full solution.`}</Empty>
        ) : null}
        {turns.map((turn) => turn.role === "assistant" ? (
          <div key={turn.id} className="mr-8 rounded-2xl rounded-bl-md bg-surface p-3 shadow-lift">
            <p className="whitespace-pre-wrap">{turn.content}</p>
            <button type="button" className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-blue" onClick={() => speak(turn.content)}>
              <Volume2 aria-hidden className="h-4 w-4" />
              {lang === "hi" ? "सुनें" : "Listen"}
            </button>
          </div>
        ) : (
          <p key={turn.id} className="ml-10 rounded-2xl rounded-br-md bg-green p-3 whitespace-pre-wrap text-green-ink">{turn.content}</p>
        ))}
        {busy ? <p role="status" className="mr-8 animate-pulse rounded-2xl rounded-bl-md bg-surface p-3 text-muted">{lang === "hi" ? "सोच रहा है…" : "Thinking…"}</p> : null}
        <div ref={end} className="scroll-mb-40" />
      </div>
      <form className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] mt-4 flex items-end gap-1 rounded-3xl border border-line bg-surface p-1.5 shadow-lift md:bottom-4" onSubmit={(event) => { event.preventDefault(); void send(); }}>
        {!ws.profile.lowData ? (
          <label className={`${round} cursor-pointer text-muted`}>
            <Camera aria-hidden className="h-5 w-5" />
            <span className="sr-only">{tr("Photo of a question")}</span>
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
        <textarea rows={1} value={text} onChange={(event) => setText(event.target.value)} aria-label={lang === "hi" ? "सवाल" : "Question"} placeholder={listening ? tr("Listening…") : lang === "hi" ? "सवाल लिखें" : "Type your question"} className="field-sizing-content max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 outline-none" />
        <button type="button" aria-label={tr("Speak the question")} disabled={busy} onClick={listen} className={`${round} ${listening ? "bg-red-tint text-berry" : "text-muted"}`}><Mic aria-hidden className="h-5 w-5" /></button>
        <button type="submit" aria-label={tr("Ask")} disabled={busy || !text.trim()} className={`${round} bg-green text-green-ink`}><SendHorizontal aria-hidden className="h-5 w-5" /></button>
      </form>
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
            <div className="flex justify-between">
              <span className="font-semibold">{tr(item.subject)}</span>
              <span className="text-muted tabular-nums">{tr("{0} of {1} lessons", item.done, item.total)}</span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-sunk">
              <div className="h-full rounded-full" style={{ width: `${item.total ? (item.done / item.total) * 100 : 0}%`, background: subjectColor(item.subject) }} />
            </div>
          </Card>
        ))}
      </div>
      <Card className="mt-3">
        <h2 className="text-lg">{lang === "hi" ? "अभ्यास अंक" : "Practice scores"}</h2>
        {ws.quizzes.filter((item) => item.learnerId === learner?.id).slice(0, 6).map((item) => (
          <p key={`${item.nodeId}-${item.score}`} className="mt-2 flex justify-between gap-3 border-t border-line pt-2">
            <span>{ws.nodes.find((node) => node.id === item.nodeId)?.chapterTitle ?? item.nodeId}</span>
            <strong className="tabular-nums">{item.score}/{item.total}</strong>
          </p>
        ))}
        {!ws.quizzes.some((item) => item.learnerId === learner?.id) ? <p className="mt-1 text-sm text-muted">{lang === "hi" ? "पाठ के बाद का अभ्यास करें, अंक यहाँ दिखेंगे।" : "Finish the practice after a lesson and the score shows here."}</p> : null}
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
          <p>{tr("Class {0}-{1} · Roll {2}", learner.classLabel, learner.section, learner.rollNo)}</p>
          <p>{school.academicYear} · {learner.boardId.toUpperCase()} {learner.stream ? `· ${learner.stream}` : ""}</p>
          <p className="text-muted">{tr("Guardian {0} · {1}", learner.guardianName, learner.guardianPhone)}</p>
          <p className="text-muted">{tr("Consent recorded {0}", learner.consentOn)}</p>
        </div>
      </Card>
      <Card className="mt-3">
        <label className="flex min-h-11 items-center justify-between text-sm">
          {lang === "hi" ? "कम डेटा" : "Low-data mode"}
          <input type="checkbox" checked={ws.profile.lowData} onChange={(event) => void save({ type: "profile", lowData: event.target.checked })} />
        </label>
        <p className="text-xs text-muted">{tr("Photos stay off. Lessons you saved remain on this device.")}</p>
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
      <span className="text-muted">{tr("Student")}</span>
      <select
        className="mt-1 min-h-11 w-full rounded-xl border border-line px-3"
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
