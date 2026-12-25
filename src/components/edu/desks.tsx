import { useEffect, useMemo, useState } from "react";
import { decideAdmission, officeAdmissions, saveAdmissionSettings } from "@/lib/edubharat/platform-api";
import { platformBills, readVoiceSwitch, saveVoiceSwitch } from "@/lib/edubharat/voice-api";
import { toast } from "sonner";
import { Phone } from "lucide-react";
import { Area, Badge, Btn, Card, Cover, Empty, Field, Fold, Monogram, PageTitle, rupees, shortDay, SectionTitle, Stat, Tabs, toneOf } from "./bits";
import { RecentActivity } from "./command-center";
import { AttendanceStrip, LearnerSwitch, SampleBanner } from "./student";
import { useCampus } from "./provider";
import { AiSettings, AllPresent, AttendanceExtra, DataDesk, FeeTools, PaperVault, PhoneAlerts, PrintCenter, RegisterScan, SchoolPapers } from "./tools";
import { CampusAsk, DistrictPulse, GovernmentDesk } from "./intelligence";
import { AdminCatalog, ClassBooks } from "./catalog";
import { AdvanceDesk } from "./advance";
import { ShelfDesk } from "./shelf";
import { DailyDesk } from "./daily";
import { OfficeNotices } from "./office-notices";
import { MoreDesk } from "./more";
import { formatOrgCode } from "@/lib/edubharat/org-code";

export function ParentDesk({ section }: { section: string }) {
  const { ws, learner, school, save, setSection } = useCampus();
  const hi = ws.profile.language === "hi";
  const [body, setBody] = useState("");
  const [method, setMethod] = useState("cash");
  const [refNo, setRefNo] = useState("");
  if (!school) return null;
  const child = learner;
  const invoices = ws.invoices.filter((row) => row.learnerId === child?.id);
  const scores = ws.scores.filter((row) => row.learnerId === child?.id);
  const notices = ws.notices.filter((row) => row.schoolId === school.id && (row.audience === "all" || row.audience === "parents"));
  const messages = ws.messages.filter((row) => row.schoolId === school.id && row.learnerId === child?.id);
  if (section === "fees") {
    return (
      <div>
        <PageTitle title="Fees" />
        <p className="mb-3 max-w-xl text-sm text-muted">
          Recording a receipt does not charge a card. Edu Bharat is not collecting a payment-gateway fee. A future bank partner would have to show their own charges before any online payment.
        </p>
        {invoices.map((invoice) => (
          <Card key={invoice.id} className="mb-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg">{invoice.title}</h2>
                {invoice.receiptNo ? <p className="text-sm text-muted">Receipt {invoice.receiptNo}</p> : null}
              </div>
              <div className="text-right">
                <p className="text-xl font-bold tabular-nums">{rupees(invoice.amountPaise)}</p>
                <Badge tone={toneOf(invoice.status)}>{invoice.status}</Badge>
              </div>
            </div>
            {invoice.status !== "paid" ? (
              <div className="mt-3 grid gap-2 md:grid-cols-3">
                <Field label="Method" value={method} onChange={(event) => setMethod(event.target.value)} />
                <Field label="Reference" value={refNo} onChange={(event) => setRefNo(event.target.value)} />
                <Btn className="self-end" onClick={() => void save({ type: "fee.pay", schoolId: school.id, invoiceId: invoice.id, method, referenceNo: refNo })}>
                  Record receipt
                </Btn>
              </div>
            ) : null}
          </Card>
        ))}
        {!invoices.length ? <Empty>No fee is recorded for this child.</Empty> : null}
      </div>
    );
  }
  if (section === "messages") {
    return (
      <div>
        <PageTitle title="Messages" eyebrow={child ? `With the school, about ${child.name}` : undefined} />
        <div className="mb-4 space-y-2">
          {messages.map((message) => (
            <div key={message.id} className={message.fromRole === "parent" ? "ml-10 rounded-2xl rounded-br-md bg-green p-3 text-green-ink" : "mr-10 rounded-2xl rounded-bl-md bg-surface p-3 shadow-lift"}>
              <p className="text-sm font-semibold opacity-80">{message.fromRole === "parent" ? "You" : message.fromRole}</p>
              <p>{message.body}</p>
            </div>
          ))}
          {!messages.length ? <Empty>No message yet. Write to the class teacher below.</Empty> : null}
        </div>
        <Area label="Message" value={body} onChange={(event) => setBody(event.target.value)} />
        <Btn
          className="mt-2"
          onClick={() => {
            if (!child || !body.trim()) return;
            void save({ type: "message.send", schoolId: school.id, learnerId: child.id, body });
            setBody("");
          }}
        >
          Send
        </Btn>
      </div>
    );
  }
  if (section === "notices") {
    return (
      <div>
        <PageTitle title="Notices" />
        {notices.map((notice) => (
          <Card key={notice.id} className="mb-3">
            <h2 className="text-lg">{notice.title}</h2>
            <p className="mt-1">{notice.body}</p>
          </Card>
        ))}
        {!notices.length ? <Empty>No notice from the school yet.</Empty> : null}
        <SectionTitle title="Calendar" />
        <DayList rows={ws.events.filter((event) => event.schoolId === school.id)} />
      </div>
    );
  }
  if (section === "profile") {
    return (
      <div>
        <PageTitle title="Child" />
        <LearnerSwitch />
        {child ? (
          <Card className="mt-3">
            <p>{child.name}</p>
            <p className="text-sm text-muted">Guardian {child.guardianName}</p>
            <p className="text-sm">Consent on {child.consentOn}</p>
          </Card>
        ) : <p className="text-sm">No linked child on this account. Ask the school to make a parent invite that names this child.</p>}
      </div>
    );
  }
  if (section === "papers") {
    if (!child) return <p className="text-sm">No linked child yet. The school invite has to name this child before papers open.</p>;
    return <PaperVault learnerId={child.id} />;
  }
  if (section === "ask") return <CampusAsk />;
  if (section === "books") return <ClassBooks />;
  if (section === "more") return <MoreDesk />;
  if (section === "daily") return <DailyDesk />;
  const due = invoices.filter((row) => row.status !== "paid");
  const dueTotal = due.reduce((sum, row) => sum + row.amountPaise, 0);
  const homework = child ? ws.homework.filter((item) => item.schoolId === school.id && item.classLabel === child.classLabel) : [];
  if (!child) return <Empty>No linked child on this account. Ask the school to make a parent invite that names this child.</Empty>;
  return (
    <div>
      <h1 className="sr-only">{hi ? "घर" : "Home"}</h1>
      <Cover lines={[[hi ? "नाम" : "Name", child.name], [hi ? "कक्षा" : "Class", `${child.classLabel} ${child.section}`], [hi ? "रोल नं." : "Roll no.", child.rollNo || "—"], [hi ? "बोर्ड" : "Board", child.boardId.toUpperCase()], [hi ? "सत्र" : "Session", school.academicYear]]} />
      <div className="mb-3 empty:hidden"><LearnerSwitch /></div>
      <Card>
        <h2 className="mb-2 text-lg">{hi ? "हाज़िरी" : "Attendance"}</h2>
        <AttendanceStrip learnerId={child.id} />
      </Card>
      <div className={`mt-3 flex items-center justify-between gap-3 rounded-card p-4 ${due.length ? "bg-yellow-tint" : "bg-mint"}`}>
        <div>
          <p className="text-sm">{due.length ? (hi ? "बाक़ी फीस" : "Fee to pay") : hi ? "फीस" : "Fees"}</p>
          <p className="text-2xl leading-tight font-bold tabular-nums">{due.length ? rupees(dueTotal) : hi ? "कुछ बाक़ी नहीं" : "Nothing due"}</p>
        </div>
        <Btn kind={due.length ? "primary" : "line"} onClick={() => setSection("fees")}>{hi ? "फीस देखें" : "See fees"}</Btn>
      </div>
      {homework.length ? <SectionTitle title={hi ? "गृहकार्य" : "Homework"} /> : null}
      {homework.length ? (
        <Card>
          {homework.slice(0, 4).map((item) => {
            const sub = ws.submissions.find((entry) => entry.homeworkId === item.id && entry.learnerId === child.id);
            return (
              <div key={item.id} className="flex items-center justify-between gap-3 border-b border-line py-2.5 first:pt-0 last:border-0 last:pb-0">
                <div className="min-w-0">
                  <p className="leading-tight font-semibold">{item.title}</p>
                  <p className="text-sm text-muted">{item.subject}, due {shortDay(item.dueOn)}</p>
                </div>
                <Badge tone={sub ? toneOf(sub.status) : "yellow"}>{sub ? sub.status : hi ? "नहीं भेजा" : "Not sent"}</Badge>
              </div>
            );
          })}
        </Card>
      ) : null}
      <SectionTitle title={hi ? "परिणाम" : "Results"} />
      {scores.length ? (
        <Card>
          {scores.map((score) => {
            const exam = ws.assessments.find((item) => item.id === score.assessmentId);
            return (
              <p key={score.id} className="flex items-center justify-between gap-3 border-b border-line py-2.5 first:pt-0 last:border-0 last:pb-0">
                <span>{exam?.title}</span>
                <strong className="tabular-nums">{score.marks}/{exam?.maxMarks}</strong>
              </p>
            );
          })}
        </Card>
      ) : <Empty>{hi ? "अभी कोई अंक नहीं आए।" : "No marks yet."}</Empty>}
      <SectionTitle title={hi ? "स्कूल बस" : "School bus"} />
      <BusCard />
      <RecentActivity />
    </div>
  );
}

function DayList({ rows }: { rows: { id: string; day: string; title: string; place?: string }[] }) {
  if (!rows.length) return <Empty>Nothing on the calendar yet.</Empty>;
  return (
    <div className="rounded-card bg-surface px-4 shadow-lift">
      {rows.map((row) => {
        const day = new Date(`${row.day}T00:00:00`);
        return (
          <div key={row.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
            <span className="w-11 shrink-0 text-center leading-none">
              <span className="block text-2xl font-bold tabular-nums">{day.getDate()}</span>
              <span className="text-sm text-muted">{day.toLocaleDateString("en-IN", { month: "short" })}</span>
            </span>
            <span className="min-w-0"><span className="block font-semibold">{row.title}</span>{row.place ? <span className="block text-sm text-muted">{row.place}</span> : null}</span>
          </div>
        );
      })}
    </div>
  );
}

export function TeacherDesk({ section }: { section: string }) {
  const { ws, school, save, setSection } = useCampus();
  const hi = ws.profile.language === "hi";
  const [classLabel, setClassLabel] = useState(() => {
    const labels = classLabels(ws, school?.id);
    return labels.includes("10") ? "10" : (labels[0] ?? "10");
  });
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Mathematics");
  const [due, setDue] = useState(ws.today);
  const [instructions, setInstructions] = useState("");
  const [feedback, setFeedback] = useState("");
  const [material, setMaterial] = useState("");
  useEffect(() => {
    if (!school) return;
    const key = "eb-attendance-queue";
    let queued: { type: "attendance"; schoolId: string; learnerId: string; day: string; status: "present" | "absent" | "late" }[] = [];
    try {
      queued = JSON.parse(localStorage.getItem(key) || "[]");
    } catch {
      localStorage.removeItem(key);
    }
    if (!queued.length) return;
    void (async () => {
      const left = [];
      for (const job of queued) {
        try { await save(job); } catch { left.push(job); }
      }
      localStorage.setItem(key, JSON.stringify(left));
      if (left.length !== queued.length) toast.success("Offline attendance synced.");
    })();
  }, [school, save]);
  if (!school) return null;
  if (section === "ask") return <CampusAsk />;
  if (section === "daily") return <DailyDesk />;
  if (section === "books") return <ShelfDesk />;
  const learners = ws.learners.filter((learner) => learner.schoolId === school.id && learner.classLabel === classLabel);
  const todayRows = ws.attendance.filter((row) => row.day === ws.today);
  if (section === "class") {
    return (
      <div>
        <PageTitle title={hi ? "हाज़िरी" : "Attendance"} eyebrow={new Date(`${ws.today}T00:00:00`).toLocaleDateString(hi ? "hi-IN" : "en-IN", { weekday: "long", day: "numeric", month: "long" })} />
        <ClassPick value={classLabel} onChange={setClassLabel} />
        <RollCount ids={learners.map((learner) => learner.id)} />
        {learners.length ? <AllPresent learnerIds={learners.map((learner) => learner.id)} /> : null}
        <div className="overflow-hidden rounded-card bg-surface shadow-lift">
        {learners.map((learner) => {
          const mark = todayRows.find((row) => row.learnerId === learner.id);
          return (
            <div key={learner.id} className="flex items-center gap-2 border-b border-line py-2 pr-2 pl-3 last:border-0">
              <span className="w-7 shrink-0 text-sm text-muted tabular-nums">{learner.rollNo}</span>
              <span className="min-w-0 flex-1 leading-tight font-medium">{learner.name}</span>
              {(["present", "absent", "late"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => void save({ type: "attendance", schoolId: school.id, learnerId: learner.id, day: ws.today, status }).then((result) => {
                    if (status !== "absent" || !result?.call) return;
                    const note = {
                      sent: "Parent ke phone par Hindi call shuru ho gayi.",
                      failed: "Call nahi gayi. Attendance save hai.",
                      no_phone: "Is bacche par parent ka phone nahi hai. Call nahi gayi.",
                      not_configured: "Fast2SMS key ya approved voice file nahi hai. Attendance save hai.",
                      skipped: "Aaj is bacche ki call pehle hi ho chuki hai, ya parent ne band ki hai.",
                      pending: "Is bacche ki call pehle se chal rahi hai.",
                      off: "Super admin ne calling band ki hai. Attendance save hai.",
                      paused: "Calling is mahine ke liye band hai. Attendance save hai.",
                      school_off: "Is school ne calling chalu nahi ki. Attendance save hai.",
                    }[result.call];
                    toast(note);
                    if (!result.sms || result.sms === "school_off") return;
                    const smsNote = {
                      sent: "Parent ko SMS chala gaya. Aaj ke bill mein jud gaya.",
                      failed: "SMS nahi gaya. Bill mein nahi juda.",
                      no_phone: "SMS ke liye parent ka phone nahi hai.",
                      not_configured: "SMS template Vercel par set nahi hai.",
                      skipped: "Aaj is bacche ka SMS pehle ja chuka hai.",
                      pending: "SMS pehle se ja raha hai.",
                      off: "Platform ne message band kiye hain.",
                      paused: "Message is mahine ke liye band hai.",
                      school_off: "Is school ne message chalu nahi kiye.",
                    }[result.sms];
                    toast(smsNote);
                  }).catch(() => {
                    const key = "eb-attendance-queue";
                    const prev = JSON.parse(localStorage.getItem(key) || "[]") as unknown[];
                    prev.push({ type: "attendance", schoolId: school.id, learnerId: learner.id, day: ws.today, status });
                    localStorage.setItem(key, JSON.stringify(prev));
                    toast("Saved on this phone. It will sync when the network returns.");
                  })}
                  aria-label={`${learner.name} ${status}`}
                  aria-pressed={mark?.status === status}
                  className={`h-11 w-11 shrink-0 rounded-xl text-lg font-bold transition active:scale-95 ${mark?.status === status ? { present: "bg-green text-green-ink", absent: "bg-[#c0273a] text-white", late: "bg-yellow text-[#17224d]" }[status] : "bg-sunk text-muted"}`}
                >
                  {status[0]?.toUpperCase()}
                </button>
              ))}
            </div>
          );
        })}
        </div>
        {!learners.length ? <Empty>No student in class {classLabel}. The office adds students under People.</Empty> : null}
        <AttendanceExtra />
        <PhoneAlerts lines={learners.filter((learner) => todayRows.find((row) => row.learnerId === learner.id)?.status === "absent").map((learner) => ({
          id: learner.id,
          label: learner.name,
          phone: learner.guardianPhone,
          text: `${school.name}: ${learner.name} was marked absent on ${ws.today}.`,
        }))} />
      </div>
    );
  }
  if (section === "homework") {
    const subs = ws.submissions.filter((row) => row.schoolId === school.id);
    return (
      <div>
        <PageTitle title={hi ? "गृहकार्य" : "Homework"} />
        <Fold title="Give new homework" open={!ws.homework.some((item) => item.schoolId === school.id)}>
          <div className="grid gap-2 md:grid-cols-2">
            <Field label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
            <Field label="Subject" value={subject} onChange={(event) => setSubject(event.target.value)} />
            <ClassPick value={classLabel} onChange={setClassLabel} />
            <Field label="Due" type="date" value={due} onChange={(event) => setDue(event.target.value)} />
          </div>
          <Area label="Instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} />
          <Btn className="mt-2" onClick={() => void save({ type: "homework.create", schoolId: school.id, title, subject, classLabel, dueOn: due, instructions }).then(() => { setTitle(""); setInstructions(""); })}>Send to class {classLabel}</Btn>
        </Fold>
        {ws.homework.filter((item) => item.schoolId === school.id).map((item) => (
          <Card key={item.id} className="mt-3">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg">{item.title}</h2>
              <Badge tone="blue">Class {item.classLabel}</Badge>
            </div>
            <p className="text-sm text-muted">{item.subject}, due {shortDay(item.dueOn)}</p>
            <p className="mt-2">{item.instructions}</p>
          </Card>
        ))}
        {subs.length ? <SectionTitle title="Work from students" /> : null}
        {subs.map((sub) => {
          const learner = ws.learners.find((item) => item.id === sub.learnerId);
          return (
            <Card key={sub.id} className="mt-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base">{learner?.name}</h3>
                <Badge tone={toneOf(sub.status)}>{sub.status}</Badge>
              </div>
              <p className="mt-1">{sub.note}</p>
              {sub.attachmentData ? <img src={sub.attachmentData} alt="Homework photo" className="mt-2 max-h-48 rounded-2xl" /> : null}
              <Field label="Feedback" value={feedback} onChange={(event) => setFeedback(event.target.value)} />
              <Btn className="mt-2" kind="line" onClick={() => void save({ type: "homework.review", schoolId: school.id, submissionId: sub.id, feedback, status: "accepted" })}>
                Accept
              </Btn>
            </Card>
          );
        })}
      </div>
    );
  }
  if (section === "marks") return <Marks classLabel={classLabel} setClassLabel={setClassLabel} />;
  const present = todayRows.filter((row) => row.status === "present" && ws.learners.some((learner) => learner.id === row.learnerId && learner.schoolId === school.id)).length;
  const mine = ws.learners.filter((learner) => learner.schoolId === school.id);
  const marked = todayRows.filter((row) => mine.some((learner) => learner.id === row.learnerId)).length;
  const waiting = ws.submissions.filter((item) => item.schoolId === school.id && item.status === "submitted").length;
  return (
    <div>
      <h1 className="sr-only">{hi ? "घर" : "Home"}</h1>
      <Cover lines={[[hi ? "शिक्षक" : "Teacher", ws.profile.displayName], [hi ? "स्कूल" : "School", school.appDisplayName || school.name], [hi ? "सत्र" : "Session", school.academicYear]]} />
      <button type="button" onClick={() => setSection("class")} className="block w-full rounded-card bg-navy p-4 text-left text-white transition active:scale-[0.99]">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-xl font-semibold">{marked >= mine.length && mine.length ? (hi ? "हाज़िरी पूरी हुई" : "Attendance is done") : hi ? "हाज़िरी लगाएँ" : "Take attendance"}</span>
          <span className="tabular-nums">{marked} / {mine.length}</span>
        </span>
        <span className="mt-3 block h-2.5 overflow-hidden rounded-full bg-white/25"><span className="block h-full rounded-full bg-yellow" style={{ width: `${mine.length ? (marked / mine.length) * 100 : 0}%` }} /></span>
      </button>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label={hi ? "उपस्थित" : "Present today"} value={present} tone="green" />
        <Stat label={hi ? "जाँचना बाक़ी" : "Work to check"} value={waiting} tone={waiting ? "yellow" : "plain"} onClick={() => setSection("homework")} />
        <Stat label={hi ? "दिया गृहकार्य" : "Homework given"} value={ws.homework.filter((item) => item.schoolId === school.id).length} onClick={() => setSection("homework")} />
      </div>
      <SectionTitle title={hi ? "कक्षा के लिए नोट" : "Notes for the class"} />
      <Card>
        <ClassPick value={classLabel} onChange={setClassLabel} />
        <Area label={`What should class ${classLabel} read?`} value={material} onChange={(event) => setMaterial(event.target.value)} />
        <Btn className="mt-2" disabled={!material.trim()} onClick={() => void save({ type: "material.add", schoolId: school.id, classLabel, subject, title: subject, body: material }).then(() => setMaterial(""))}>Share note</Btn>
        {ws.materials.filter((item) => item.schoolId === school.id).map((item) => (
          <p key={item.id} className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-2">
            <span>{item.title}</span>
            <Badge tone="blue">Class {item.classLabel}</Badge>
          </p>
        ))}
      </Card>
      <RecentActivity />
    </div>
  );
}

function RollCount({ ids }: { ids: string[] }) {
  const { ws } = useCampus();
  const rows = ws.attendance.filter((row) => row.day === ws.today && ids.includes(row.learnerId));
  const count = (status: string) => rows.filter((row) => row.status === status).length;
  return (
    <div className="mb-3 grid grid-cols-4 gap-2" aria-live="polite">
      <Stat label="Present" value={count("present")} tone="green" />
      <Stat label="Absent" value={count("absent")} tone="red" />
      <Stat label="Late" value={count("late")} tone="yellow" />
      <Stat label="Not marked" value={ids.length - rows.length} />
    </div>
  );
}

function classLabels(ws: { learners: { schoolId: string; classLabel: string }[] }, schoolId?: string) {
  return [...new Set(ws.learners.filter((learner) => learner.schoolId === schoolId).map((learner) => learner.classLabel))]
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

function Marks({ classLabel, setClassLabel }: { classLabel: string; setClassLabel: (value: string) => void }) {
  const { ws, school, save } = useCampus();
  const [title, setTitle] = useState("Chapter test");
  const [maxMarks, setMaxMarks] = useState("20");
  const [marks, setMarks] = useState<Record<string, string>>({});
  if (!school) return null;
  const exams = ws.assessments.filter((item) => item.schoolId === school.id && item.classLabel === classLabel);
  const learners = ws.learners.filter((learner) => learner.schoolId === school.id && learner.classLabel === classLabel);
  return (
    <div>
      <PageTitle title={ws.profile.language === "hi" ? "अंक" : "Marks"} />
      <ClassPick value={classLabel} onChange={setClassLabel} />
      <Card className="mt-3">
        <div className="grid gap-2 md:grid-cols-3">
          <Field label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
          <Field label="Out of" value={maxMarks} onChange={(event) => setMaxMarks(event.target.value)} />
          <Btn className="self-end" onClick={() => void save({ type: "assessment.create", schoolId: school.id, title, subject: "General", classLabel, kind: "chapter", maxMarks: Number(maxMarks) || 20 })}>Add test</Btn>
        </div>
      </Card>
      {exams.map((exam) => (
        <Card key={exam.id} className="mt-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg">{exam.title}</h2>
            <span className="text-sm text-muted">Out of {exam.maxMarks}</span>
          </div>
          {learners.map((learner) => {
            const score = ws.scores.find((item) => item.assessmentId === exam.id && item.learnerId === learner.id);
            return (
              <div key={learner.id} className="mt-2 flex items-center gap-2">
                <span className="min-w-0 flex-1 leading-tight">{learner.name}</span>
                <input
                  inputMode="numeric"
                  aria-label={`${learner.name}, marks in ${exam.title}`}
                  className="min-h-11 w-16 rounded-xl border border-line px-2 text-center font-semibold tabular-nums"
                  value={marks[`${exam.id}:${learner.id}`] ?? (score ? String(score.marks) : "")}
                  onChange={(event) => setMarks((prev) => ({ ...prev, [`${exam.id}:${learner.id}`]: event.target.value }))}
                />
                <Btn kind="line" onClick={() => void save({ type: "score.save", schoolId: school.id, assessmentId: exam.id, learnerId: learner.id, marks: Number(marks[`${exam.id}:${learner.id}`] ?? score?.marks ?? 0) })}>Save</Btn>
              </div>
            );
          })}
        </Card>
      ))}
    </div>
  );
}

function ClassPick({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { ws, school } = useCampus();
  return <Tabs items={classLabels(ws, school?.id).map((label) => [label, `Class ${label}`] as const)} value={value} onChange={onChange} />;
}

export function SchoolDesk({ section }: { section: string }) {
  const { ws, school, setSection } = useCampus();
  const hi = ws.profile.language === "hi";
  const byClass = useMemo(() => classLabels(ws, school?.id).map((label) => {
    const ids = new Set(ws.learners.filter((learner) => learner.schoolId === school?.id && learner.classLabel === label).map((learner) => learner.id));
    const rows = ws.attendance.filter((row) => row.day === ws.today && ids.has(row.learnerId));
    return {
      label,
      total: ids.size,
      present: rows.filter((row) => row.status === "present").length,
      late: rows.filter((row) => row.status === "late").length,
      absent: rows.filter((row) => row.status === "absent").length,
    };
  }), [school?.id, ws]);
  if (!school) return null;
  const learners = ws.learners.filter((learner) => learner.schoolId === school.id);
  const invoices = ws.invoices.filter((row) => row.schoolId === school.id);
  const collected = invoices.filter((row) => row.status === "paid").reduce((sum, row) => sum + row.amountPaise, 0);
  const pending = invoices.filter((row) => row.status !== "paid").reduce((sum, row) => sum + row.amountPaise, 0);
  const sum = (key: "present" | "late" | "absent") => byClass.reduce((total, row) => total + row[key], 0);
  const marked = sum("present") + sum("late") + sum("absent");
  if (section === "people") return <People />;
  if (section === "admit") return <Admissions />;
  if (section === "ask") return <CampusAsk />;
  if (section === "gov") return <GovernmentDesk />;
  if (section === "more") return <MoreDesk />;
  if (section === "daily") return <DailyDesk />;
  if (section === "books") return <ShelfDesk />;
  if (section === "results") return <AdvanceDesk />;
  if (section === "academics") return <TeacherDesk section="class" />;
  if (section === "fees") return <Fees collected={collected} pending={pending} />;
  if (section === "ops") return <Ops />;
  if (section === "records") return <Records />;
  if (section === "data") return <DataDesk />;
  if (section === "papers") return <SchoolPapers />;
  if (section === "print") return <PrintCenter />;
  return (
    <div>
      <h1 className="sr-only">{hi ? "घर" : "Home"}</h1>
      <Cover lines={[[hi ? "स्कूल" : "School", school.name], [hi ? "ऑर्ग. आईडी" : "Org. ID", formatOrgCode(school.orgCode) || "—"], [hi ? "सत्र" : "Session", school.academicYear], [hi ? "बोर्ड" : "Board", school.boardId.toUpperCase()], [hi ? "ज़िला" : "District", school.district]]} />
      {school.sample && !school.sampleAck ? <SampleBanner /> : null}
      <OfficeNotices schoolId={school.id} unreadOnly />
      <Card>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg">{hi ? "आज की हाज़िरी" : "Attendance today"}</h2>
          <p className="text-sm text-muted tabular-nums">{hi ? `${learners.length} में से ${marked}` : `${marked} of ${learners.length} marked`}</p>
        </div>
        <ul className="mt-3 grid gap-2.5 md:grid-cols-2 md:gap-x-6">
          {byClass.map((row) => (
            <li key={row.label} className="flex items-center gap-3" aria-label={`Class ${row.label}: ${row.present} present, ${row.late} late, ${row.absent} absent, of ${row.total}`}>
              <span className="w-16 shrink-0 text-sm font-semibold">{hi ? `कक्षा ${row.label}` : `Class ${row.label}`}</span>
              <span className="flex h-4 flex-1 overflow-hidden rounded-md bg-sunk">
                <span className="bg-green" style={{ width: `${(row.present / row.total) * 100}%` }} />
                <span className="bg-yellow" style={{ width: `${(row.late / row.total) * 100}%` }} />
                <span className="bg-[#c0273a]" style={{ width: `${(row.absent / row.total) * 100}%` }} />
              </span>
              <span className="w-12 shrink-0 text-right text-sm text-muted tabular-nums">{row.present}/{row.total}</span>
            </li>
          ))}
        </ul>
        {!byClass.length ? <p className="mt-2 text-sm text-muted">Add the first student under People. Attendance starts from there.</p> : null}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm bg-green" />{hi ? "उपस्थित" : "Present"}</span>
          <span className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm bg-yellow" />{hi ? "देर से" : "Late"}</span>
          <span className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm bg-[#c0273a]" />{hi ? "अनुपस्थित" : "Absent"}</span>
        </div>
        <Btn className="mt-3 w-full" kind={marked < learners.length ? "primary" : "line"} onClick={() => setSection("academics")}>{marked < learners.length ? (hi ? "हाज़िरी लगाएँ" : "Take attendance") : hi ? "हाज़िरी देखें" : "See attendance"}</Btn>
      </Card>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label={hi ? "विद्यार्थी" : "Students"} value={learners.length} onClick={() => setSection("people")} />
        <Stat label={hi ? "स्टाफ़" : "Staff"} value={ws.staff.filter((person) => person.schoolId === school.id).length} onClick={() => setSection("people")} />
        <Stat label={hi ? "बाक़ी फीस" : "Fees pending"} value={rupees(pending)} tone={pending ? "yellow" : "plain"} onClick={() => setSection("fees")} />
        <Stat label={hi ? "जमा फीस" : "Fees collected"} value={rupees(collected)} tone="green" onClick={() => setSection("fees")} />
      </div>
      {ws.openScans ? (
        <button type="button" onClick={() => setSection("people")} className="mt-3 flex min-h-12 w-full items-center justify-between rounded-card bg-yellow-tint px-4 text-left font-semibold text-marigold">
          {ws.openScans} scanned names wait for a check
        </button>
      ) : null}
      <WatchList />
      {learners.length < 5 ? (
        <Card className="mt-3">
          <h2 className="text-lg">Start your campus</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>In People, add the child with the guardian’s consent.</li>
            <li>In People, create one parent or student invite for that child.</li>
            <li>They sign in with your Organization ID, enter the code, and see only that child.</li>
          </ol>
          <Btn className="mt-3" onClick={() => setSection("people")}>Add a student</Btn>
        </Card>
      ) : null}
      <RecentActivity />
      <p className="mt-4 text-sm text-muted">Plan: {school.status}. Up to {school.studentCap} students.</p>
    </div>
  );
}

function WatchList() {
  const { ws, school } = useCampus();
  if (!school) return null;
  const mine = ws.learners.filter((learner) => learner.schoolId === school.id);
  const rows = mine.flatMap((learner) => {
    const mark = ws.attendance.find((row) => row.learnerId === learner.id && row.day === ws.today);
    const due = ws.invoices.find((row) => row.learnerId === learner.id && row.status !== "paid");
    const reasons = [
      mark && mark.status !== "present" ? mark.status : "",
      due ? `fee ${rupees(due.amountPaise)}` : "",
    ].filter(Boolean);
    return reasons.length ? [{ id: learner.id, name: learner.name, phone: learner.guardianPhone, away: mark && mark.status !== "present" ? mark.status : "", fee: due ? rupees(due.amountPaise) : "", klass: `${learner.classLabel}-${learner.section}` }] : [];
  });
  if (!rows.length) return null;
  return (
    <>
      <SectionTitle title="Parents to call" />
      <div className="rounded-card bg-surface px-4 shadow-lift">
        {rows.slice(0, 8).map((row) => (
          <div key={row.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="leading-tight font-semibold">{row.name} <span className="font-normal text-muted">{row.klass}</span></p>
              <p className="mt-1 flex flex-wrap gap-1.5">
                {row.away ? <Badge tone={toneOf(row.away)}>{row.away}</Badge> : null}
                {row.fee ? <Badge tone="yellow">{row.fee} due</Badge> : null}
              </p>
            </div>
            {row.phone ? <a href={`tel:${row.phone}`} aria-label={`Call the parent of ${row.name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-mint text-green"><Phone aria-hidden className="h-5 w-5" /></a> : null}
          </div>
        ))}
      </div>
      {rows.length > 8 ? <p className="mt-2 text-sm text-muted">Showing 8 of {rows.length}.</p> : null}
    </>
  );
}

function People() {
  const { ws, school, save } = useCampus();
  const [form, setForm] = useState({ name: "", classLabel: "5", section: "A", rollNo: "", guardianName: "", guardianPhone: "", stream: "", consent: false });
  const [staffName, setStaffName] = useState("");
  const [code, setCode] = useState("");
  const [join, setJoin] = useState("");
  const [query, setQuery] = useState("");
  const [inviteLearner, setInviteLearner] = useState("");
  const [issued, setIssued] = useState<{ teacherCode: string; tempPassword: string } | null>(null);
  const [tab, setTab] = useState<"students" | "admit" | "staff" | "invite">("students");
  if (!school) return null;
  const people = ws.learners.filter((learner) => {
    if (learner.schoolId !== school.id) return false;
    const hay = `${learner.name} ${learner.classLabel} ${learner.section} ${learner.rollNo}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });
  return (
    <div>
      <PageTitle title="People" />
      <Tabs items={[["students", "Students"], ["admit", "Add student"], ["staff", "Staff"], ["invite", "Invites"]] as const} value={tab} onChange={setTab} />
      {tab === "students" || tab === "invite" ? <Field label="Find a student" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, class, or roll" /> : null}
      {tab === "students" ? (
        <>
          <p className="my-2 text-sm text-muted">{people.length} found{people.length > 40 ? ". Showing the first 40, so search by name for the rest" : ""}.</p>
          <div className="overflow-hidden rounded-card bg-surface shadow-lift">
            {people.slice(0, 40).map((learner) => (
              <details key={learner.id} className="group border-b border-line last:border-0">
                <summary className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-sunk">
                  <Monogram name={learner.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block leading-tight font-semibold">{learner.name}</span>
                    <span className="block text-sm text-muted">Class {learner.classLabel}-{learner.section}, roll {learner.rollNo || "not set"}</span>
                  </span>
                </summary>
                <div className="bg-sunk px-4 py-3 text-sm">
                  <p>Guardian: {learner.guardianName || "not set"}{learner.guardianPhone ? `, ${learner.guardianPhone}` : ""}</p>
                  <p className="text-muted">Consent recorded on {learner.consentOn}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {learner.guardianPhone ? <a href={`tel:${learner.guardianPhone}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 font-semibold"><Phone aria-hidden className="h-4 w-4" />Call</a> : null}
                    <Btn kind="line" onClick={() => { setInviteLearner(learner.id); setTab("invite"); }}>Make invite</Btn>
                    <Btn kind="line" className="text-berry" onClick={() => {
                      if (!window.confirm(`Remove ${learner.name} from this school? Attendance, fees and marks of this child are removed too.`)) return;
                      void save({ type: "learner.remove", schoolId: school.id, learnerId: learner.id });
                    }}>Remove</Btn>
                  </div>
                </div>
              </details>
            ))}
          </div>
          {!people.length ? <Empty>No student matches this search.</Empty> : null}
        </>
      ) : null}
      {tab === "admit" ? <>
      <Card>
        <h2 className="text-lg">Admit</h2>
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          <Field label="Student" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Field label="Class" value={form.classLabel} onChange={(event) => setForm({ ...form, classLabel: event.target.value })} />
          <Field label="Section" value={form.section} onChange={(event) => setForm({ ...form, section: event.target.value })} />
          <Field label="Roll" value={form.rollNo} onChange={(event) => setForm({ ...form, rollNo: event.target.value })} />
          <Field label="Guardian" value={form.guardianName} onChange={(event) => setForm({ ...form, guardianName: event.target.value })} />
          <Field label="Phone" value={form.guardianPhone} onChange={(event) => setForm({ ...form, guardianPhone: event.target.value })} />
        </div>
        <label className="mt-2 flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} />
          Guardian has been told what the school stores and has agreed.
        </label>
        <Btn className="mt-2" onClick={() => void save({ type: "learner.admit", schoolId: school.id, ...form })}>Save student</Btn>
      </Card>
      <RegisterScan />
      </> : null}
      {tab === "staff" ? <Card>
        <h2 className="text-lg">Staff</h2>
        {ws.staff.filter((person) => person.schoolId === school.id).map((person) => (
          <div key={person.id} className="flex items-center gap-3 border-b border-line py-2.5">
            <Monogram name={person.name} />
            <div className="min-w-0 flex-1">
              <p className="leading-tight font-semibold">{person.name}</p>
              <p className="text-sm text-muted">{person.roleTitle}, {person.subjects}</p>
            </div>
            {person.loginId ? <Badge>{person.loginId}</Badge> : null}
          </div>
        ))}
        <h3 className="mt-4 text-base">Add a teacher</h3>
        <Field label="Name" value={staffName} onChange={(event) => setStaffName(event.target.value)} />
        <Btn className="mt-2" kind="line" onClick={() => void save({ type: "staff.add", schoolId: school.id, name: staffName, roleTitle: "Teacher", subjects: "General", assignedClasses: "*" }).then((result) => {
          if (result?.tempPassword && result.teacherCode) setIssued({ teacherCode: result.teacherCode, tempPassword: result.tempPassword });
        })}>Add teacher</Btn>
        {issued ? (
          <div className="mt-3 rounded-2xl bg-mint p-3 text-sm">
            <p>Teacher ID {issued.teacherCode}</p>
            <p>Temporary password {issued.tempPassword}</p>
            <p className="mt-1 text-muted">Shown once. The teacher signs in with Organization ID {formatOrgCode(school.orgCode)}, then this ID. They must set a new password.</p>
            <a className="mt-2 inline-flex min-h-11 items-center text-green" href={`https://wa.me/?text=${encodeURIComponent(`Edu Bharat\nOrganization ID: ${formatOrgCode(school.orgCode)}\nTeacher ID: ${issued.teacherCode}\nTemporary password: ${issued.tempPassword}`)}`}>Share on WhatsApp</a>
          </div>
        ) : null}
      </Card> : null}
      {tab === "invite" ? <Card className="mt-3">
        <h2 className="text-lg">Invite</h2>
        <p className="mt-1 text-sm text-muted">A parent or student code is for one child. Search, tap the child, then create the code. It works once and expires in 7 days.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {people.slice(0, 8).map((learner) => (
            <button key={learner.id} type="button" className={`min-h-11 rounded-xl border px-3 text-sm ${inviteLearner === learner.id ? "border-green bg-mint font-semibold" : "border-line"}`} onClick={() => setInviteLearner(learner.id)}>
              {learner.name} {learner.classLabel}-{learner.section}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["teacher", "parent", "student"] as const).map((role) => (
            <Btn key={role} kind="line" onClick={() => {
              if (role !== "teacher" && !inviteLearner) {
                toast.error("Choose the child this invite is for");
                return;
              }
              void save({ type: "invite.create", schoolId: school.id, role, learnerId: role === "teacher" ? undefined : inviteLearner }).then((result) => setCode(result?.inviteCode ?? ""));
            }}>{role}</Btn>
          ))}
        </div>
        {code ? (
          <div className="mt-3 rounded-xl bg-mint p-3">
            <p className="text-lg font-bold break-all select-all">{code}</p>
            <p className="text-sm">Works once, for one person, and expires in 7 days.</p>
          </div>
        ) : null}
        <Field label="Join with a code" value={join} onChange={(event) => setJoin(event.target.value)} />
        <Btn className="mt-2" kind="ghost" onClick={() => void save({ type: "invite.accept", code: join })}>Accept invite</Btn>
      </Card> : null}
    </div>
  );
}

function Fees({ collected, pending }: { collected: number; pending: number }) {
  const { ws, school, save } = useCampus();
  const [title, setTitle] = useState("January fee");
  const [amount, setAmount] = useState("500");
  const [learnerId, setLearnerId] = useState("");
  const [query, setQuery] = useState("");
  if (!school) return null;
  const matches = ws.learners.filter((learner) => learner.schoolId === school.id && `${learner.name} ${learner.classLabel}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8);
  const chosen = ws.learners.find((learner) => learner.id === learnerId);
  return (
    <div>
      <PageTitle title="Fees" />
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Pending" value={rupees(pending)} tone={pending ? "yellow" : "plain"} />
        <Stat label="Collected" value={rupees(collected)} tone="green" />
      </div>
      <p className="mt-2 text-sm text-muted">Receipts are school records, not a card charge.</p>
      <Card className="mt-3">
        <h2 className="mb-2 text-lg">New invoice</h2>
        <div className="grid gap-2 md:grid-cols-2">
          <Field label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
          <Field label="Rupees" value={amount} onChange={(event) => setAmount(event.target.value)} />
          <Field label="Find student" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or class" />
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {matches.map((learner) => (
            <button key={learner.id} type="button" className={`min-h-11 rounded-xl border px-3 text-sm ${learnerId === learner.id ? "border-green bg-mint font-semibold" : "border-line"}`} onClick={() => setLearnerId(learner.id)}>
              {learner.name} {learner.classLabel}-{learner.section}
            </button>
          ))}
        </div>
        <Btn className="mt-2" onClick={() => {
          if (!chosen) {
            toast.error("Choose the student first.");
            return;
          }
          void save({ type: "fee.create", schoolId: school.id, learnerId, title, amountRupees: Number(amount) || 1 });
        }}>Create invoice{chosen ? ` for ${chosen.name}` : ""}</Btn>
      </Card>
      <FeeTools />
    </div>
  );
}

function Admissions() {
  const { school } = useCampus();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof officeAdmissions>> | null>(null);
  const [openOn, setOpenOn] = useState("");
  const [closeOn, setCloseOn] = useState("");
  const [classes, setClasses] = useState("");
  const [seats, setSeats] = useState("40");
  const [fee, setFee] = useState("0");
  const [instructions, setInstructions] = useState("");
  const [documents, setDocuments] = useState("");
  async function load(schoolId: string) {
    const data = await officeAdmissions({ data: { schoolId } });
    setRows(data);
    setOpenOn(data.settings.openOn);
    setCloseOn(data.settings.closeOn);
    setClasses(data.settings.classes);
    setSeats(String(data.settings.seats));
    setFee(String(data.settings.feeRupees));
    setInstructions(data.settings.instructions);
    setDocuments(data.settings.documents);
  }
  useEffect(() => {
    if (!school) return;
    void load(school.id).catch((error) => toast.error(error instanceof Error ? error.message : "Admissions could not be opened."));
  }, [school]);
  if (!school || !rows) return <p className="text-sm text-muted">Opening admissions…</p>;
  return (
    <div>
      <PageTitle title="Admissions" />
      <p className="mb-3 text-sm text-muted">Parents apply from the public admission page. Approving adds the child to this school only.</p>
      <Fold title="Admission settings" hint={openOn && closeOn ? `Open ${openOn} to ${closeOn}` : "Set the dates, classes and seats"}>
        <div className="grid gap-2 md:grid-cols-2">
          <Field label="Opens" type="date" value={openOn} onChange={(event) => setOpenOn(event.target.value)} />
          <Field label="Closes" type="date" value={closeOn} onChange={(event) => setCloseOn(event.target.value)} />
          <Field label="Classes, comma separated" value={classes} onChange={(event) => setClasses(event.target.value)} />
          <Field label="Seats per class" value={seats} onChange={(event) => setSeats(event.target.value)} />
          <Field label="Admission fee, rupees" value={fee} onChange={(event) => setFee(event.target.value)} />
          <Field label="Documents to ask for" value={documents} onChange={(event) => setDocuments(event.target.value)} />
        </div>
        <Area label="Instructions for parents" value={instructions} onChange={(event) => setInstructions(event.target.value)} />
        <Btn className="mt-2" onClick={() => void saveAdmissionSettings({
          data: { schoolId: school.id, openOn, closeOn, classes, seats: Number(seats) || 0, feeRupees: Number(fee) || 0, instructions, documents },
        }).then(() => toast.success("Admission settings saved.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."))}>Save settings</Btn>
      </Fold>
      {rows.applications.map((item) => (
        <Card key={item.id} className="mt-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg">{item.studentName}</h2>
              <p className="text-sm text-muted">Class {item.applyingClass}, form {item.number}</p>
            </div>
            <Badge tone={toneOf(item.status)}>{item.status}</Badge>
          </div>
          <p className="mt-2 text-sm">{item.fatherName} / {item.motherName} · {item.phone}</p>
          <p className="text-sm">{item.address}</p>
          <p className="text-sm">Previous: {item.previousSchool || "—"} {item.previousClass}</p>
          <p className="text-sm">Documents: {item.documentNote || "Not listed"}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["approved", "pending", "documents", "waiting", "rejected"] as const).map((status) => (
              <Btn key={status} kind="line" onClick={() => void decideAdmission({ data: { schoolId: school.id, applicationId: item.id, status } }).then(() => load(school.id)).catch((error) => toast.error(error instanceof Error ? error.message : "Could not update."))}>{status}</Btn>
            ))}
          </div>
        </Card>
      ))}
      {!rows.applications.length ? <div className="mt-3"><Empty>No application yet. Parents apply at /admit after you save the settings.</Empty></div> : null}
    </div>
  );
}

function Ops() {
  const { ws, school, save } = useCampus();
  const [note, setNote] = useState("");
  if (!school) return null;
  const staff = ws.staff.filter((person) => person.schoolId === school.id);
  return (
    <div>
      <PageTitle title="Operations" />
      <Fold title="Library">
        <LibraryForm />
      </Fold>
      <Fold title="Transport">
        <BusCard />
        <RouteForm />
      </Fold>
      <Fold title="Hostel">
        {ws.rooms.filter((room) => room.schoolId === school.id).map((room) => (
          <p key={room.id} className="text-sm">Room {room.roomNo} · {room.occupied}/{room.capacity}</p>
        ))}
        <Btn kind="line" onClick={() => void save({ type: "hostel.add", schoolId: school.id, roomNo: "A1", capacity: 4 })}>Add room</Btn>
      </Fold>
      <Fold title="Inventory and expenses">
        {ws.items.filter((item) => item.schoolId === school.id).map((item) => (
          <p key={item.id} className={`text-sm ${item.qty <= item.reorderAt ? "text-marigold" : ""}`}>{item.name}: {item.qty} {item.unit}{item.qty <= item.reorderAt ? " · reorder" : ""}</p>
        ))}
        {ws.expenses.filter((item) => item.schoolId === school.id).map((item) => (
          <p key={item.id} className="text-sm tabular-nums">{item.spentOn} {item.category} {rupees(item.amountPaise)}</p>
        ))}
        <Btn kind="line" onClick={() => void save({ type: "expense.add", schoolId: school.id, category: "Supplies", amountRupees: 500, note: "Cash book", spentOn: ws.today })}>Add expense</Btn>
      </Fold>
      <Fold title="Leave and salary">
        {ws.leaves.filter((item) => item.schoolId === school.id).map((item) => (
          <div key={item.id} className="mt-2 text-sm">
            <p>{item.reason} · {item.status}</p>
            {item.status === "pending" ? (
              <Btn kind="line" onClick={() => void save({ type: "leave.decide", schoolId: school.id, leaveId: item.id, status: "approved" })}>Approve</Btn>
            ) : null}
          </div>
        ))}
        {ws.salaries.filter((item) => item.schoolId === school.id).map((item) => (
          <div key={item.id} className="mt-2 flex items-center justify-between text-sm">
            <span>{item.monthLabel} · {rupees(item.amountPaise)} · {item.status}</span>
            {item.status !== "paid" ? <Btn kind="line" onClick={() => void save({ type: "salary.pay", schoolId: school.id, slipId: item.id })}>Mark paid</Btn> : null}
          </div>
        ))}
        {staff[0] ? <Btn className="mt-2" kind="ghost" onClick={() => void save({ type: "leave.request", schoolId: school.id, staffId: staff[0]!.id, fromDay: ws.today, toDay: ws.today, reason: note || "Personal" })}>Request leave</Btn> : null}
        <Field label="Leave reason" value={note} onChange={(event) => setNote(event.target.value)} />
      </Fold>
    </div>
  );
}

function Records() {
  const { ws, school, save } = useCampus();
  const [learnerId, setLearnerId] = useState("");
  const [notice, setNotice] = useState("");
  const [sheet, setSheet] = useState("");
  if (!school) return null;
  const learners = ws.learners.filter((learner) => learner.schoolId === school.id);
  return (
    <div>
      <PageTitle title="Certificates and notices" />
      <Card>
        <h2 className="text-lg">Certificate</h2>
        <select className="mt-2 min-h-11 w-full rounded-xl border border-line px-3" value={learnerId} onChange={(event) => setLearnerId(event.target.value)}>
          <option value="">Student</option>
          {learners.map((learner) => <option key={learner.id} value={learner.id}>{learner.name}</option>)}
        </select>
        <div className="mt-2 flex gap-2">
          <Btn kind="line" onClick={() => void issue("bonafide")}>Bonafide</Btn>
          <Btn kind="line" onClick={() => void issue("tc")}>Transfer certificate</Btn>
        </div>
        {sheet ? <pre id="print-sheet" className="mt-3 whitespace-pre-wrap text-sm">{sheet}</pre> : null}
        <Btn className="mt-2" kind="ghost" onClick={() => window.print()}>Print</Btn>
      </Card>
      <Card className="mt-3">
        <h2 className="text-lg">Notice</h2>
        <Area label="Text" value={notice} onChange={(event) => setNotice(event.target.value)} />
        <Btn onClick={() => void save({ type: "notice.create", schoolId: school.id, title: "Campus notice", body: notice, audience: "all", urgent: false })}>Publish</Btn>
        {ws.notices.filter((item) => item.schoolId === school.id).map((item) => <p key={item.id} className="mt-2 text-sm">{item.title}: {item.body}</p>)}
        {notice.trim() ? (
          <PhoneAlerts lines={learners.map((learner) => ({
            id: learner.id,
            label: learner.name,
            phone: learner.guardianPhone,
            text: `${school.name}: ${notice}`,
          }))} />
        ) : null}
      </Card>
      <Card className="mt-3">
        <h2 className="text-lg">Export</h2>
        <Btn kind="line" onClick={() => downloadCsv(learners)}>Download student CSV</Btn>
        <p className="mt-2 text-xs text-muted">In-app notices are saved here. Phone push works only after the Firebase keys are set on Vercel. WhatsApp Business needs WHATSAPP_TOKEN and WHATSAPP_PHONE_ID.</p>
      </Card>
    </div>
  );

  async function issue(kind: "bonafide" | "tc") {
    if (!learnerId || !school) return;
    const result = await save({ type: "certificate.issue", schoolId: school.id, learnerId, kind });
    if (result?.certificate) setSheet(result.certificate);
  }
}

function downloadCsv(learners: { name: string; classLabel: string; section: string; rollNo: string; guardianName: string }[]) {
  const cell = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const lines = ["name,class,section,roll,guardian", ...learners.map((learner) => [learner.name, learner.classLabel, learner.section, learner.rollNo, learner.guardianName].map(cell).join(","))];
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "edu-bharat-students.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export function PlatformDesk({ section }: { section: string }) {
  const { ws, save } = useCampus();
  const [prices, setPrices] = useState<Record<string, string>>({});
  const counts = ws.platformCounts;
  if (!ws.profile.isPlatformAdmin) {
    return <p>This account is not a platform administrator.</p>;
  }
  if (section === "plans") {
    return (
      <div>
        <PageTitle title="Plans" />
        <p className="mb-3 text-sm text-muted">Student learning stays free. These prices are what a school pays. Third-party SMS or payment fees are not included.</p>
        {ws.plans.map((plan) => (
          <div key={plan.id} className="mb-2 flex flex-wrap items-end gap-2">
            <div>
              <p className="font-medium">{plan.name}</p>
              <p className="text-xs text-muted">{plan.blurb}</p>
            </div>
            <Field label="₹ / month" value={prices[plan.id] ?? String(plan.priceInr)} onChange={(event) => setPrices((prev) => ({ ...prev, [plan.id]: event.target.value }))} />
            <Btn kind="line" onClick={() => void save({ type: "plan.update", planId: plan.id, priceInr: Number(prices[plan.id] ?? plan.priceInr) })}>Save</Btn>
          </div>
        ))}
      </div>
    );
  }
  if (section === "schools") {
    return (
      <div>
        <PageTitle title="Schools" />
        <p className="mb-3 text-sm">Founding seats left: {ws.foundingSlotsLeft}. Names below are campuses, not student lists.</p>
        {(ws.directory ?? []).map((row) => (
          <Card key={row.id} className="mb-2">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg">{row.name}</h2>
              <Badge tone={toneOf(row.status)}>{row.status}</Badge>
            </div>
            <p className="text-sm text-muted">{row.district}, {row.stateName}. {row.students} students on the {row.planId} plan.</p>
          </Card>
        ))}
      </div>
    );
  }
  if (section === "ai") return <AiSettings />;
  if (section === "district") return <DistrictPulse />;
  if (section === "support") return <DailyDesk />;
  if (section === "content") return <AdminCatalog />;
  if (section === "safety") {
    return (
      <div>
        <PageTitle title="Safety and health" />
        <Card>
          <p className="text-sm">Database: {ws.dbSource === "neon" ? "hosted Postgres" : "local preview database"}.</p>
          <p className="mt-2 text-sm">Automated offsite backup is not configured in this build. Use School → Records to download a student CSV.</p>
          <p className="mt-2 text-sm">AI questions recorded across campuses: {counts?.aiCalls ?? 0}. Each account is capped at {ws.aiDailyCap} a day.</p>
          <p className="mt-2 text-sm">Edu Bharat does not sell student data and does not run ads to children. This screen is not a legal certification under the DPDP Act.</p>
        </Card>
        <Card className="mt-3">
          <h2 className="text-lg">Audit</h2>
          {ws.audits.map((row) => (
            <p key={row.id} className="text-sm">{row.action}: {row.detail}</p>
          ))}
        </Card>
      </div>
    );
  }
  return (
    <div>
      <PageTitle title="Edu Bharat today" />
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="Schools" value={`${counts?.schools ?? 0}`} />
        <Stat label="Students" value={`${counts?.learners ?? 0}`} />
        <Stat label="Staff" value={`${counts?.staff ?? 0}`} />
        <Stat label="Founding schools" value={`${counts?.founding ?? 0}/10`} />
      </div>
      <CallSwitch />
    </div>
  );
}

function CallSwitch() {
  const [row, setRow] = useState<{ enabled: boolean; pausedUntil: string; fileId: string; keySet: boolean; callPaise: number; messagePaise: number; smsReady: boolean } | null>(null);
  const [fileId, setFileId] = useState("");
  const [callRupees, setCallRupees] = useState("0");
  const [messageRupees, setMessageRupees] = useState("0");
  const [bills, setBills] = useState<{ name: string; calls: number; messages: number; amountPaise: number }[]>([]);
  function load() {
    void readVoiceSwitch().then((next) => {
      setRow(next);
      setFileId(next.fileId);
      setCallRupees((next.callPaise / 100).toString());
      setMessageRupees((next.messagePaise / 100).toString());
    }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not read the call switch."));
    void platformBills().then(setBills).catch(() => setBills([]));
  }
  useEffect(() => { load(); }, []);
  function save(enabled: boolean, pausedUntil: string) {
    void saveVoiceSwitch({ data: { enabled, pausedUntil, fileId, callRupees, messageRupees } }).then(() => {
      toast.success(enabled ? (pausedUntil ? `Calls paused until ${pausedUntil}` : "Calls are on.") : "Calls are off.");
      load();
    }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."));
  }
  const pause = new Date();
  pause.setDate(pause.getDate() + 30);
  const until = pause.toISOString().slice(0, 10);
  return (
    <Card className="mb-3">
      <h2 className="text-lg">Parent calls</h2>
      <p className="text-sm text-muted">A school is billed only for calls and SMS that Fast2SMS accepts, and only after that school turns the channel on. This is your rate. It does not collect the money.</p>
      {row ? (
        <p className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone={row.enabled ? (row.pausedUntil ? "yellow" : "green") : "red"}>{row.enabled ? (row.pausedUntil ? `Paused until ${shortDay(row.pausedUntil)}` : "Service is on") : "Service is off"}</Badge>
          <Badge tone={row.keySet ? "green" : "red"}>{row.keySet ? "Fast2SMS key saved" : "Fast2SMS key missing"}</Badge>
          <Badge tone={row.smsReady ? "green" : "red"}>{row.smsReady ? "SMS template saved" : "SMS template missing"}</Badge>
        </p>
      ) : null}
      <div className="mt-3"><Field label="Approved voice file ID" value={fileId} onChange={(event) => setFileId(event.target.value)} inputMode="numeric" /></div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Field label="₹ per accepted call" value={callRupees} onChange={(event) => setCallRupees(event.target.value)} inputMode="decimal" />
        <Field label="₹ per accepted SMS" value={messageRupees} onChange={(event) => setMessageRupees(event.target.value)} inputMode="decimal" />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Btn onClick={() => save(true, "")}>Service on</Btn>
        <Btn kind="line" onClick={() => save(false, "")}>Service off</Btn>
        <Btn kind="line" onClick={() => save(true, until)}>Pause for 30 days</Btn>
      </div>
      <h3 className="mt-4 text-lg">Today's school bills</h3>
      {bills.map((bill) => <p key={bill.name} className="text-sm">{bill.name} · {bill.calls} calls · {bill.messages} SMS · ₹{(bill.amountPaise / 100).toFixed(2)}</p>)}
      {!bills.length ? <p className="text-sm text-muted">No accepted call or SMS today.</p> : null}
    </Card>
  );
}

function mapLink(lat: number, lng: number) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
}

export function BusCard() {
  const { ws, school } = useCampus();
  if (!school) return null;
  const buses = ws.buses.filter((bus) => bus.schoolId === school.id);
  if (!buses.length) return <p className="mt-3 text-sm text-muted">No bus route yet. The office adds one under Operations.</p>;
  return (
    <div className="mt-3 space-y-2">
      {buses.map((bus) => (
        <Card key={bus.routeId}>
          <h2 className="text-lg">{bus.name}</h2>
          <p className="text-sm text-muted">{bus.vehicle} · {bus.stops}</p>
          {bus.lat != null && bus.lng != null ? (
            <>
              <iframe title={bus.name} loading="lazy" className="mt-2 h-52 w-full rounded-xl border border-line" src={`https://www.openstreetmap.org/export/embed.html?bbox=${bus.lng - 0.02}%2C${bus.lat - 0.02}%2C${bus.lng + 0.02}%2C${bus.lat + 0.02}&layer=mapnik&marker=${bus.lat}%2C${bus.lng}`} />
              <p className="mt-2 text-sm">{bus.recordedAt ? `Last ping ${bus.recordedAt.slice(11, 16)} UTC. ETA needs stop coordinates, which are not saved yet.` : "Ping time was not saved."}</p>
              <a className="inline-flex min-h-11 items-center font-semibold text-blue" href={mapLink(bus.lat, bus.lng)} target="_blank" rel="noreferrer">Open the map</a>
            </>
          ) : <p className="mt-2 text-sm">The driver has not shared a location yet.</p>}
        </Card>
      ))}
    </div>
  );
}

export function DriverDesk() {
  const { ws, school, save } = useCampus();
  const [routeId, setRouteId] = useState(ws.buses[0]?.routeId ?? "");
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState("Location is off.");
  useEffect(() => {
    if (!sharing || !school || !routeId || !navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      (pos) => {
        setStatus(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        void save({
          type: "bus.ping",
          schoolId: school.id,
          routeId,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyM: Math.round(pos.coords.accuracy || 0),
        });
      },
      () => setStatus("Allow location for this site, then start again."),
      { enableHighAccuracy: true, maximumAge: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [sharing, routeId, school, save]);
  if (!school) return null;
  return (
    <div>
      <PageTitle title="Bus" />
      <p className="mb-3 text-sm text-muted">Keep this page open while you drive. The phone sends its location. Parents see the same point on the map.</p>
      {ws.buses.filter((bus) => bus.schoolId === school.id).map((bus) => (
        <button key={bus.routeId} type="button" className={`mb-2 mr-2 min-h-11 rounded-full border px-3 text-sm ${routeId === bus.routeId ? "border-green bg-mint" : "border-line"}`} onClick={() => setRouteId(bus.routeId)}>
          {bus.name} · {bus.vehicle}
        </button>
      ))}
      <Btn className="mt-2" onClick={() => setSharing((on) => !on)}>{sharing ? "Stop sharing" : "Start sharing location"}</Btn>
      <p className="mt-3 text-sm">{status}</p>
    </div>
  );
}

function LibraryForm() {
  const { ws, school, save } = useCampus();
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [copies, setCopies] = useState("1");
  if (!school) return null;
  return (
    <>
      {ws.books.filter((book) => book.schoolId === school.id).map((book) => (
        <div key={book.id} className="mt-2 flex items-center justify-between gap-2 text-sm">
          <span>{book.title}{book.author ? ` · ${book.author}` : ""} · {book.copies}{book.issuedTo ? " · issued" : ""}</span>
          <Btn kind="line" onClick={() => void save({ type: "library.toggle", schoolId: school.id, bookId: book.id, learnerId: ws.learners.find((learner) => learner.schoolId === school.id)?.id })}>
            {book.issuedTo ? "Return" : "Issue"}
          </Btn>
        </div>
      ))}
      <div className="mt-3 grid gap-2 md:grid-cols-3">
        <Field label="Book title" value={title} onChange={(event) => setTitle(event.target.value)} />
        <Field label="Author" value={author} onChange={(event) => setAuthor(event.target.value)} />
        <Field label="Copies" value={copies} onChange={(event) => setCopies(event.target.value)} />
      </div>
      <Btn className="mt-2" onClick={() => {
        if (!title.trim()) return;
        void save({ type: "library.toggle", schoolId: school.id, title, author, copies: Number(copies) || 1 }).then(() => { setTitle(""); setAuthor(""); });
      }}>Add book</Btn>
    </>
  );
}

function RouteForm() {
  const { ws, school, save } = useCampus();
  const [name, setName] = useState("");
  const [stops, setStops] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [driver, setDriver] = useState("");
  const [routeId, setRouteId] = useState("");
  const [slip, setSlip] = useState("");
  if (!school) return null;
  return (
    <>
      {ws.routes.filter((route) => route.schoolId === school.id).map((route) => (
        <button key={route.id} type="button" className={`mt-2 block min-h-11 rounded-full border px-3 text-left text-sm ${routeId === route.id ? "border-green bg-mint" : "border-line"}`} onClick={() => setRouteId(route.id)}>
          {route.name}: {route.stops} ({route.vehicle})
        </button>
      ))}
      <div className="mt-3 grid gap-2">
        <Field label="Route name" value={name} onChange={(event) => setName(event.target.value)} />
        <Field label="Stops" value={stops} onChange={(event) => setStops(event.target.value)} />
        <Field label="Vehicle" value={vehicle} onChange={(event) => setVehicle(event.target.value)} />
      </div>
      <Btn className="mt-2" kind="line" onClick={() => void save({ type: "route.add", schoolId: school.id, name, stops, vehicle }).then(() => { setName(""); setStops(""); setVehicle(""); })}>Save route</Btn>
      <Field label="Driver name" value={driver} onChange={(event) => setDriver(event.target.value)} />
      <Btn className="mt-2" onClick={() => {
        if (!routeId || !driver.trim()) {
          toast.error("Save a route, select it, then name the driver.");
          return;
        }
        void save({ type: "driver.add", schoolId: school.id, name: driver, routeId }).then((result) => {
          if (result?.driverCode && result.tempPassword) setSlip(`Driver ID ${result.driverCode}\nTemporary password ${result.tempPassword}`);
        });
      }}>Create driver login</Btn>
      {slip ? <pre className="mt-2 whitespace-pre-wrap text-sm">{slip}</pre> : null}
    </>
  );
}
