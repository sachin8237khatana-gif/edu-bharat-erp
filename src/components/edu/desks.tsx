import { useEffect, useState } from "react";
import { decideAdmission, officeAdmissions, saveAdmissionSettings } from "@/lib/edubharat/platform-api";
import { platformBills, readVoiceSwitch, saveVoiceSwitch } from "@/lib/edubharat/voice-api";
import { CalendarX2, ChevronDown, Clock, Images, MessagesSquare, NotebookText, PenLine, Phone, ScanLine, Trophy, Video } from "lucide-react";
import { Area, Badge, Btn, Card, Empty, Field, Fold, Monogram, PageTitle, rupees, SceneHead, shortDay, SectionTitle, Stat, Tabs, toneOf, Welcome } from "./bits";
import { groupsFor } from "./nav";
import { RecentActivity } from "./command-center";
import { AttendanceStrip, LearnerSwitch, SampleBanner } from "./student";
import { useCampus } from "./provider";
import { WaOwnerDesk, WaParentSwitch, WaSchoolDesk } from "./whatsapp-desk";
import { AiSettings, AllPresent, AttendanceExtra, DataDesk, PaperVault, PhoneAlerts, PrintCenter, RegisterScan, SchoolPapers } from "./tools";
import { CampusAsk, DistrictPulse } from "./intelligence";
import { AdminCatalog, ClassBooks } from "./catalog";
import { AdvanceDesk } from "./advance";
import { ShelfDesk } from "./shelf";
import { DailyDesk } from "./daily";
import { OfficeNotices } from "./office-notices";
import { MoreDesk } from "./more";
import { AbsenceDesk, BatchDesk, PrincipalHome, SessionDesk, Tiles } from "./principal";
import { ExamsDesk, LeaveDesk, LiveDesk, PaperDesk, PhotosDesk } from "./class-desk";
import { CardsDesk, GovDesk } from "./gov";
import { AiControl, SchoolControls, ServiceKeys } from "./control";
import { FeesDesk, ParentFees } from "./money";
import { PlayDesk } from "./kids";
import { FamilyChat, InboxDesk } from "./inbox";
import { LoginCodes } from "./codes";
import { ClassLessons, LessonDesk } from "./lessons";
import { OmrDesk } from "./omr-desk";
import { PosterDesk } from "./posters";
import { SiteDesk } from "./site-desk";
import { MarksDesk } from "./marks";
import { ReportsDesk } from "./reports";
import { StaffDesk } from "./staff";
import { StoresDesk } from "./stores";
import { MyWork, TimetableDesk, WeekDesk } from "./timetable";
import { useCover } from "./use-cover";
import { formatOrgCode } from "@/lib/edubharat/org-code";
import { toast, tr, trLine } from "./words";

/** Desks that the office and the teachers share. The server decides which classes each login may open. */
function sharedDesk(section: string) {
  if (section === "absence") return <AbsenceDesk />;
  if (section === "live") return <LiveDesk />;
  if (section === "leave") return <LeaveDesk />;
  if (section === "exams") return <ExamsDesk />;
  if (section === "qpaper") return <PaperDesk />;
  if (section === "cards") return <CardsDesk />;
  if (section === "batches") return <BatchDesk />;
  if (section === "photos") return <PhotosDesk />;
  if (section === "play") return <PlayDesk />;
  if (section === "messages") return <InboxDesk />;
  if (section === "reports") return <ReportsDesk />;
  if (section === "board") return <LessonDesk key="board" kind="board" />;
  if (section === "slides") return <LessonDesk key="deck" kind="deck" />;
  if (section === "omr") return <OmrDesk />;
  return null;
}

export function ParentDesk({ section }: { section: string }) {
  const { ws, learner, school, setSection } = useCampus();
  const hi = ws.profile.language === "hi";
  const photo = useCover(school?.id);
  if (!school) return null;
  const child = learner;
  const invoices = ws.invoices.filter((row) => row.learnerId === child?.id);
  const scores = ws.scores.filter((row) => row.learnerId === child?.id);
  const notices = ws.notices.filter((row) => row.schoolId === school.id && (row.audience === "all" || row.audience === "parents"));
  if (section === "fees") return <ParentFees />;
  if (section === "leave") return <LeaveDesk />;
  if (section === "live") return <LiveDesk />;
  if (section === "exams") return <ExamsDesk />;
  if (section === "photos") return <PhotosDesk />;
  if (section === "play") return <PlayDesk />;
  if (section === "messages") return <FamilyChat />;
  if (section === "timetable") return <WeekDesk />;
  if (section === "lessons") return <ClassLessons />;
  if (section === "notices") {
    return (
      <div>
        <PageTitle title={tr("Notices")} />
        {notices.map((notice) => (
          <Card key={notice.id} className="mb-3">
            <h2 className="text-lg">{notice.title}</h2>
            <p className="mt-1">{notice.body}</p>
          </Card>
        ))}
        {!notices.length ? <Empty>{tr("No notice from the school yet.")}</Empty> : null}
        <SectionTitle title={tr("Calendar")} />
        <DayList rows={ws.events.filter((event) => event.schoolId === school.id)} />
      </div>
    );
  }
  if (section === "profile") {
    return (
      <div>
        <PageTitle title={tr("Child")} />
        <LearnerSwitch />
        {child ? (
          <Card className="mt-3">
            <p>{child.name}</p>
            <p className="text-sm text-muted">{tr("Guardian {0}", child.guardianName)}</p>
            <p className="text-sm">{tr("Consent on {0}", child.consentOn)}</p>
          </Card>
        ) : <p className="text-sm">{tr("No linked child on this account. Ask the school to make a parent invite that names this child.")}</p>}
        <WaParentSwitch />
      </div>
    );
  }
  if (section === "papers") {
    if (!child) return <p className="text-sm">{tr("No linked child yet. The school invite has to name this child before papers open.")}</p>;
    return <PaperVault learnerId={child.id} />;
  }
  if (section === "ask") return <CampusAsk />;
  if (section === "books") return <ClassBooks />;
  if (section === "more") return <MoreDesk />;
  if (section === "daily") return <DailyDesk />;
  const due = invoices.filter((row) => row.status !== "paid");
  const dueTotal = due.reduce((sum, row) => sum + row.amountPaise, 0);
  const homework = child ? ws.homework.filter((item) => item.schoolId === school.id && item.classLabel === child.classLabel) : [];
  if (!child) return <Empty>{tr("No linked child on this account. Ask the school to make a parent invite that names this child.")}</Empty>;
  return (
    <div>
      <h1 className="sr-only">{hi ? "घर" : "Home"}</h1>
      <Welcome scene="home" photo={photo} hi={hi} name={child.name} sub={school.appDisplayName || school.name} facts={[[hi ? "कक्षा" : "Class", `${child.classLabel} ${child.section}`], [hi ? "रोल नं." : "Roll no.", child.rollNo || "–"], [hi ? "बोर्ड" : "Board", child.boardId.toUpperCase()], [hi ? "सत्र" : "Session", school.academicYear]]} />
      <div className="mb-3 empty:hidden"><LearnerSwitch /></div>
      <div className={`flex items-center justify-between gap-3 rounded-card p-4 ${due.length ? "bg-yellow-tint" : "bg-mint"}`}>
        <div>
          <p className="text-sm">{due.length ? (hi ? "बाक़ी फीस" : "Fee to pay") : hi ? "फीस" : "Fees"}</p>
          <p className="text-2xl leading-tight font-bold tabular-nums">{due.length ? rupees(dueTotal) : hi ? "कुछ बाक़ी नहीं" : "Nothing due"}</p>
        </div>
        <Btn kind={due.length ? "primary" : "line"} onClick={() => setSection("fees")}>{hi ? "फीस देखें" : "See fees"}</Btn>
      </div>
      <Tiles items={[
        { id: "leave", label: hi ? "छुट्टी भेजें" : "Send leave", icon: CalendarX2, feature: "" },
        { id: "live", label: hi ? "लाइव कक्षा" : "Live classes", icon: Video, feature: "live" },
        { id: "exams", label: hi ? "रिपोर्ट कार्ड" : "Report card", icon: Trophy, feature: "" },
        { id: "photos", label: hi ? "स्कूल की तस्वीरें" : "School photos", icon: Images, feature: "photos" },
      ].filter((item) => !(ws.offFeatures ?? []).includes(item.feature))} />
      <Card>
        <h2 className="mb-2 text-lg">{hi ? "हाज़िरी" : "Attendance"}</h2>
        <AttendanceStrip learnerId={child.id} />
      </Card>
      {homework.length ? <SectionTitle title={hi ? "गृहकार्य" : "Homework"} /> : null}
      {homework.length ? (
        <Card>
          {homework.slice(0, 4).map((item) => {
            const sub = ws.submissions.find((entry) => entry.homeworkId === item.id && entry.learnerId === child.id);
            return (
              <div key={item.id} className="flex items-center justify-between gap-3 border-b border-line py-2.5 first:pt-0 last:border-0 last:pb-0">
                <div className="min-w-0">
                  <p className="leading-tight font-semibold">{item.title}</p>
                  <p className="text-sm text-muted">{tr("{0}, due {1}", tr(item.subject), shortDay(item.dueOn, ws.profile.language === "hi"))}</p>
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
  const hi = useCampus().ws.profile.language === "hi";
  if (!rows.length) return <Empty>{tr("Nothing on the calendar yet.")}</Empty>;
  return (
    <div className="rounded-card bg-surface px-4 shadow-lift">
      {rows.map((row) => {
        const day = new Date(`${row.day}T00:00:00`);
        return (
          <div key={row.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
            <span className="w-11 shrink-0 text-center leading-none">
              <span className="block text-2xl font-bold tabular-nums">{day.getDate()}</span>
              <span className="text-sm text-muted">{shortDay(row.day, hi).replace(/[0-9०-९]+/, "").trim()}</span>
            </span>
            <span className="min-w-0"><span className="block font-semibold">{tr(row.title)}</span>{row.place ? <span className="block text-sm text-muted">{row.place}</span> : null}</span>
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
  const photo = useCover(school?.id);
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
  const shared = sharedDesk(section);
  if (shared) return shared;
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
                      sent: "The parent's phone is being called now.",
                      failed: "The call did not go. Attendance is saved.",
                      no_phone: "This child has no parent mobile, so no call was made.",
                      not_configured: "The Fast2SMS key or approved voice file is missing. Attendance is saved.",
                      skipped: "This child's call already went today, or the parent has stopped calls.",
                      pending: "This child's call is already in progress.",
                      off: "Edu Bharat has switched calls off. Attendance is saved.",
                      paused: "Calls are paused this month. Attendance is saved.",
                      school_off: "This school has not turned calls on. Attendance is saved.",
                    }[result.call];
                    toast(note);
                    if (!result.sms || result.sms === "school_off") return;
                    const smsNote = {
                      sent: "The SMS went to the parent and is on today's bill.",
                      failed: "The SMS did not go. It is not on the bill.",
                      no_phone: "There is no parent mobile for the SMS.",
                      not_configured: "The SMS template is not set on Vercel.",
                      skipped: "This child's SMS already went today.",
                      pending: "The SMS is already going.",
                      off: "Edu Bharat has switched SMS off.",
                      paused: "SMS is paused this month.",
                      school_off: "This school has not turned SMS on.",
                    }[result.sms];
                    toast(smsNote);
                  }).catch(() => {
                    const key = "eb-attendance-queue";
                    const prev = JSON.parse(localStorage.getItem(key) || "[]") as unknown[];
                    prev.push({ type: "attendance", schoolId: school.id, learnerId: learner.id, day: ws.today, status });
                    localStorage.setItem(key, JSON.stringify(prev));
                    toast("Saved on this phone. It will sync when the network returns.");
                  })}
                  aria-label={`${learner.name} ${tr(status)}`}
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
        {!learners.length ? <Empty>{tr("No student in class {0}. The office adds students under People.", classLabel)}</Empty> : null}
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
        <Fold title={tr("Give new homework")} open={!ws.homework.some((item) => item.schoolId === school.id)}>
          <div className="grid gap-2 md:grid-cols-2">
            <Field label={tr("Title")} value={title} onChange={(event) => setTitle(event.target.value)} />
            <Field label={tr("Subject")} value={subject} onChange={(event) => setSubject(event.target.value)} />
            <ClassPick value={classLabel} onChange={setClassLabel} />
            <Field label={tr("Due")} type="date" value={due} onChange={(event) => setDue(event.target.value)} />
          </div>
          <Area label={tr("Instructions")} value={instructions} onChange={(event) => setInstructions(event.target.value)} />
          <Btn className="mt-2" onClick={() => void save({ type: "homework.create", schoolId: school.id, title, subject, classLabel, dueOn: due, instructions }).then(() => { setTitle(""); setInstructions(""); })}>{tr("Send to class {0}", classLabel)}</Btn>
        </Fold>
        {ws.homework.filter((item) => item.schoolId === school.id).map((item) => (
          <Card key={item.id} className="mt-3">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg">{item.title}</h2>
              <Badge tone="blue">{tr("Class {0}", item.classLabel)}</Badge>
            </div>
            <p className="text-sm text-muted">{tr("{0}, due {1}", tr(item.subject), shortDay(item.dueOn, ws.profile.language === "hi"))}</p>
            <p className="mt-2">{item.instructions}</p>
          </Card>
        ))}
        {subs.length ? <SectionTitle title={tr("Work from students")} /> : null}
        {subs.map((sub) => {
          const learner = ws.learners.find((item) => item.id === sub.learnerId);
          return (
            <Card key={sub.id} className="mt-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base">{learner?.name}</h3>
                <Badge tone={toneOf(sub.status)}>{sub.status}</Badge>
              </div>
              <p className="mt-1">{sub.note}</p>
              {sub.attachmentData ? <img src={sub.attachmentData} alt={tr("Homework photo")} className="mt-2 max-h-48 rounded-2xl" /> : null}
              <Field label={tr("Feedback")} value={feedback} onChange={(event) => setFeedback(event.target.value)} />
              <Btn className="mt-2" kind="line" onClick={() => void save({ type: "homework.review", schoolId: school.id, submissionId: sub.id, feedback, status: "accepted" })}>{tr("Accept")}</Btn>
            </Card>
          );
        })}
      </div>
    );
  }
  if (section === "marks") return <MarksDesk />;
  if (section === "mywork") return <MyWork />;
  const present = todayRows.filter((row) => row.status === "present" && ws.learners.some((learner) => learner.id === row.learnerId && learner.schoolId === school.id)).length;
  const mine = ws.learners.filter((learner) => learner.schoolId === school.id);
  const marked = todayRows.filter((row) => mine.some((learner) => learner.id === row.learnerId)).length;
  const waiting = ws.submissions.filter((item) => item.schoolId === school.id && item.status === "submitted").length;
  return (
    <div>
      <h1 className="sr-only">{hi ? "घर" : "Home"}</h1>
      <Welcome scene="teacher" photo={photo} hi={hi} name={ws.profile.displayName} sub={school.appDisplayName || school.name} facts={[[hi ? "विद्यार्थी" : "Students", String(ws.learners.filter((row) => row.schoolId === school.id).length)], [hi ? "कक्षाएँ" : "Classes", String(new Set(ws.learners.filter((row) => row.schoolId === school.id).map((row) => row.classLabel)).size)], [hi ? "सत्र" : "Session", school.academicYear]]} />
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
      <Tiles items={[
        { id: "live", label: hi ? "लाइव कक्षा" : "Live classes", icon: Video, feature: "live" },
        { id: "qpaper", label: hi ? "प्रश्न पत्र" : "Question paper", icon: NotebookText, feature: "papers" },
        { id: "exams", label: hi ? "रिपोर्ट कार्ड" : "Report cards", icon: Trophy, feature: "" },
        { id: "board", label: hi ? "व्हाइटबोर्ड" : "Whiteboard", icon: PenLine, feature: "" },
        { id: "omr", label: hi ? "ओएमआर शीट" : "OMR sheets", icon: ScanLine, feature: "" },
        { id: "messages", label: hi ? "अभिभावकों के संदेश" : "Parents' messages", icon: MessagesSquare, feature: "" },
        { id: "mywork", label: hi ? "मेरा काम" : "My periods and leave", icon: Clock, feature: "" },
        { id: "leave", label: hi ? "छुट्टी के नोट" : "Leave notes", icon: CalendarX2, feature: "" },
      ].filter((item) => !(ws.offFeatures ?? []).includes(item.feature))} />
      <SectionTitle title={hi ? "कक्षा के लिए नोट" : "Notes for the class"} />
      <Card>
        <ClassPick value={classLabel} onChange={setClassLabel} />
        <Area label={tr("What should class {0} read?", classLabel)} value={material} onChange={(event) => setMaterial(event.target.value)} />
        <Btn className="mt-2" disabled={!material.trim()} onClick={() => void save({ type: "material.add", schoolId: school.id, classLabel, subject, title: subject, body: material }).then(() => setMaterial(""))}>{tr("Share note")}</Btn>
        {ws.materials.filter((item) => item.schoolId === school.id).map((item) => (
          <p key={item.id} className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-2">
            <span>{item.title}</span>
            <Badge tone="blue">{tr("Class {0}", item.classLabel)}</Badge>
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
      <Stat label={tr("Present")} value={count("present")} tone="green" />
      <Stat label={tr("Absent")} value={count("absent")} tone="red" />
      <Stat label={tr("Late")} value={count("late")} tone="yellow" />
      <Stat label={tr("Not marked")} value={ids.length - rows.length} />
    </div>
  );
}

function classLabels(ws: { learners: { schoolId: string; classLabel: string }[] }, schoolId?: string) {
  return [...new Set(ws.learners.filter((learner) => learner.schoolId === schoolId).map((learner) => learner.classLabel))]
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

function ClassPick({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { ws, school } = useCampus();
  return <Tabs items={classLabels(ws, school?.id).map((label) => [label, tr("Class {0}", label)] as const)} value={value} onChange={onChange} />;
}

export function SchoolDesk({ section }: { section: string }) {
  const { ws, school, setSection } = useCampus();
  const hi = ws.profile.language === "hi";
  const photo = useCover(school?.id);
  if (!school) return null;
  const learners = ws.learners.filter((learner) => learner.schoolId === school.id);
  const invoices = ws.invoices.filter((row) => row.schoolId === school.id);
  const collected = invoices.filter((row) => row.status === "paid").reduce((sum, row) => sum + row.amountPaise, 0);
  const pending = invoices.filter((row) => row.status !== "paid").reduce((sum, row) => sum + row.amountPaise, 0);
  if (section === "people") return <People />;
  if (section === "admit") return <Admissions />;
  if (section === "ask") return <CampusAsk />;
  if (section === "gov") return <GovDesk />;
  if (section === "session") return <SessionDesk />;
  if (section === "timetable") return <TimetableDesk />;
  if (section === "marks") return <MarksDesk />;
  if (section === "staff") return <StaffDesk />;
  if (section === "website") return <SiteDesk />;
  if (section === "posters") return <PosterDesk />;
  const shared = sharedDesk(section);
  if (shared) return shared;
  if (section === "more") return <MoreDesk />;
  if (section === "daily") return <DailyDesk />;
  if (section === "books") return <ShelfDesk />;
  if (section === "results") return <AdvanceDesk />;
  if (section === "academics") return <TeacherDesk section="class" />;
  if (section === "fees") return <FeesDesk collected={collected} pending={pending} />;
  if (section === "whatsapp") return <WaSchoolDesk />;
  if (section === "ops") return <Ops />;
  if (section === "records") return <Records />;
  if (section === "data") return <DataDesk />;
  if (section === "papers") return <SchoolPapers />;
  if (section === "print") return <PrintCenter />;
  return (
    <div>
      <h1 className="sr-only">{hi ? "घर" : "Home"}</h1>
      <Welcome scene="school" photo={photo} hi={hi} name={school.name} sub={school.district} facts={[["ID", formatOrgCode(school.orgCode) || "–"], [hi ? "विद्यार्थी" : "Students", String(learners.length)], [hi ? "बोर्ड" : "Board", school.boardId.toUpperCase()], [hi ? "सत्र" : "Session", school.academicYear]]} />
      {school.sample && !school.sampleAck ? <SampleBanner /> : null}
      <OfficeNotices schoolId={school.id} unreadOnly />
      <PrincipalHome />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Btn onClick={() => setSection("academics")}>{hi ? "हाज़िरी लगाएँ" : "Take attendance"}</Btn>
        <Btn kind="line" onClick={() => setSection("people")}>{hi ? `${learners.length} विद्यार्थी` : `${learners.length} students`}</Btn>
      </div>
      {ws.openScans ? (
        <button type="button" onClick={() => setSection("people")} className="mt-3 flex min-h-12 w-full items-center justify-between rounded-card bg-yellow-tint px-4 text-left font-semibold text-marigold">{tr("{0} scanned names wait for a check", ws.openScans)}</button>
      ) : null}
      <WatchList />
      {learners.length < 5 ? (
        <Card className="mt-3">
          <h2 className="text-lg">{tr("Start your campus")}</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>{tr("In People, add the child with the guardian’s consent.")}</li>
            <li>{tr("In People, open Login codes and make one for each family.")}</li>
            <li>{tr("They sign in with your Organization ID, enter the code, and see only that child.")}</li>
          </ol>
          <Btn className="mt-3" onClick={() => setSection("people")}>{tr("Add a student")}</Btn>
        </Card>
      ) : null}
      <RecentActivity />
      <p className="mt-4 text-sm text-muted">{tr("Plan: {0}. Up to {1} students.", school.status, school.studentCap)}</p>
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
      <SectionTitle title={ws.profile.language === "hi" ? "इन्हें फ़ोन करें" : "Parents to call"} />
      <div className="rounded-card bg-surface px-4 shadow-lift">
        {rows.slice(0, 8).map((row) => (
          <div key={row.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="leading-tight font-semibold">{row.name} <span className="font-normal text-muted">{row.klass}</span></p>
              <p className="mt-1 flex flex-wrap gap-1.5">
                {row.away ? <Badge tone={toneOf(row.away)}>{row.away}</Badge> : null}
                {row.fee ? <Badge tone="yellow">{tr("{0} due", row.fee)}</Badge> : null}
              </p>
            </div>
            {row.phone ? <a href={`tel:${row.phone}`} aria-label={tr("Call the parent of {0}", row.name)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-mint text-green"><Phone aria-hidden className="h-5 w-5" /></a> : null}
          </div>
        ))}
      </div>
      {rows.length > 8 ? <p className="mt-2 text-sm text-muted">{tr("Showing 8 of {0}.", rows.length)}</p> : null}
    </>
  );
}

function People() {
  const { ws, school, save } = useCampus();
  const [form, setForm] = useState({ name: "", classLabel: "5", section: "A", rollNo: "", guardianName: "", guardianPhone: "", stream: "", consent: false });
  const [query, setQuery] = useState("");
  const [inviteLearner, setInviteLearner] = useState("");
  const [tab, setTab] = useState<"students" | "admit" | "invite">("students");
  const hi = ws.profile.language === "hi";
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  if (!school) return null;
  const people = ws.learners.filter((learner) => {
    if (learner.schoolId !== school.id) return false;
    const hay = `${learner.name} ${learner.classLabel} ${learner.section} ${learner.rollNo}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });
  return (
    <div>
      <div className="no-print"><PageTitle title={t("People", "लोग")} /></div>
      <Tabs items={[["students", t("Students", "विद्यार्थी")], ["admit", t("Add student", "नया जोड़ें")], ["invite", t("Login codes", "लॉगिन कोड")]] as const} value={tab} onChange={setTab} />
      {tab === "students" ? <Field label={t("Find a student", "विद्यार्थी खोजें")} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Name, class, or roll", "नाम, कक्षा या रोल नंबर")} /> : null}
      {tab === "students" ? (
        <>
          <p className="my-2 text-sm text-muted">{hi ? `${people.length} मिले${people.length > 40 ? "। पहले 40 दिख रहे हैं, बाक़ी नाम से खोजें" : ""}।` : `${people.length} found${people.length > 40 ? ". Showing the first 40, so search by name for the rest" : ""}.`}</p>
          <div className="overflow-hidden rounded-card bg-surface shadow-lift">
            {people.slice(0, 40).map((learner) => (
              <details key={learner.id} className="group border-b border-line last:border-0">
                <summary className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-sunk">
                  <Monogram name={learner.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block leading-tight font-semibold">{learner.name}</span>
                    <span className="block text-sm text-muted">{hi ? `कक्षा ${learner.classLabel}-${learner.section}, रोल ${learner.rollNo || "नहीं लिखा"}` : `Class ${learner.classLabel}-${learner.section}, roll ${learner.rollNo || "not set"}`}</span>
                  </span>
                  <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
                </summary>
                <div className="bg-sunk px-4 py-3 text-sm">
                  <p>{t("Guardian", "अभिभावक")}: {learner.guardianName || t("not set", "नहीं लिखा")}{learner.guardianPhone ? `, ${learner.guardianPhone}` : ""}</p>
                  <p className="text-muted">{t("Consent recorded on", "सहमति की तारीख़")} {learner.consentOn}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {learner.guardianPhone ? <a href={`tel:${learner.guardianPhone}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 font-semibold"><Phone aria-hidden className="h-4 w-4" />{t("Call", "फ़ोन करें")}</a> : null}
                    <Btn kind="line" onClick={() => { setInviteLearner(learner.id); setTab("invite"); }}>{t("Login code", "लॉगिन कोड")}</Btn>
                    <Btn kind="line" className="text-berry" onClick={() => {
                      if (!window.confirm(`Remove ${learner.name} from this school? Attendance, fees and marks of this child are removed too.`)) return;
                      void save({ type: "learner.remove", schoolId: school.id, learnerId: learner.id });
                    }}>{t("Remove", "हटाएँ")}</Btn>
                  </div>
                </div>
              </details>
            ))}
          </div>
          {!people.length ? <Empty>{t("No student matches this search.", "इस खोज से कोई विद्यार्थी नहीं मिला।")}</Empty> : null}
        </>
      ) : null}
      {tab === "admit" ? <>
      <Card>
        <h2 className="text-lg">{t("Admit", "प्रवेश")}</h2>
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          <Field label={t("Student", "विद्यार्थी का नाम")} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Field label={t("Class", "कक्षा")} value={form.classLabel} onChange={(event) => setForm({ ...form, classLabel: event.target.value })} />
          <Field label={t("Section", "वर्ग")} value={form.section} onChange={(event) => setForm({ ...form, section: event.target.value })} />
          <Field label={t("Roll", "रोल नंबर")} value={form.rollNo} onChange={(event) => setForm({ ...form, rollNo: event.target.value })} />
          <Field label={t("Guardian", "अभिभावक")} value={form.guardianName} onChange={(event) => setForm({ ...form, guardianName: event.target.value })} />
          <Field label={t("Phone", "मोबाइल")} value={form.guardianPhone} onChange={(event) => setForm({ ...form, guardianPhone: event.target.value })} />
        </div>
        <label className="mt-2 flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} />
          {t("Guardian has been told what the school stores and has agreed.", "अभिभावक को बताया है कि स्कूल क्या जानकारी रखता है और वे सहमत हैं।")}
        </label>
        <Btn className="mt-2" onClick={() => void save({ type: "learner.admit", schoolId: school.id, ...form })}>{t("Save student", "विद्यार्थी सहेजें")}</Btn>
      </Card>
      <RegisterScan />
      </> : null}
      {tab === "invite" ? <LoginCodes learnerId={inviteLearner} setLearnerId={setInviteLearner} /> : null}
    </div>
  );
}

const decisions = { approved: "Approve", pending: "Still checking", documents: "Ask for papers", waiting: "Waiting list", rejected: "Do not approve" } as const;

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
  if (!school || !rows) return <p className="text-sm text-muted">{tr("Opening admissions…")}</p>;
  return (
    <div>
      <PageTitle title={tr("Admissions")} />
      <p className="mb-3 text-sm text-muted">{tr("Parents apply from the public admission page. Approving adds the child to this school only.")}</p>
      <Fold title={tr("Admission settings")} hint={openOn && closeOn ? tr("Open {0} to {1}", openOn, closeOn) : tr("Set the dates, classes and seats")}>
        <div className="grid gap-2 md:grid-cols-2">
          <Field label={tr("Opens")} type="date" value={openOn} onChange={(event) => setOpenOn(event.target.value)} />
          <Field label={tr("Closes")} type="date" value={closeOn} onChange={(event) => setCloseOn(event.target.value)} />
          <Field label={tr("Classes, comma separated")} value={classes} onChange={(event) => setClasses(event.target.value)} />
          <Field label={tr("Seats per class")} value={seats} onChange={(event) => setSeats(event.target.value)} />
          <Field label={tr("Admission fee, rupees")} value={fee} onChange={(event) => setFee(event.target.value)} />
          <Field label={tr("Documents to ask for")} value={documents} onChange={(event) => setDocuments(event.target.value)} />
        </div>
        <Area label={tr("Instructions for parents")} value={instructions} onChange={(event) => setInstructions(event.target.value)} />
        <Btn className="mt-2" onClick={() => void saveAdmissionSettings({
          data: { schoolId: school.id, openOn, closeOn, classes, seats: Number(seats) || 0, feeRupees: Number(fee) || 0, instructions, documents },
        }).then(() => toast.success("Admission settings saved.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."))}>{tr("Save settings")}</Btn>
      </Fold>
      {rows.applications.map((item) => (
        <Card key={item.id} className="mt-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg">{item.studentName}</h2>
              <p className="text-sm text-muted">{tr("Class {0}, form {1}", item.applyingClass, item.number)}</p>
            </div>
            <Badge tone={toneOf(item.status)}>{item.status}</Badge>
          </div>
          <p className="mt-2 text-sm">{item.fatherName} / {item.motherName} · {item.phone}</p>
          <p className="text-sm">{item.address}</p>
          <p className="text-sm">{tr("Previous: {0} {1}", item.previousSchool || "—", item.previousClass)}</p>
          <p className="text-sm">{tr("Documents: {0}", item.documentNote || tr("Not listed"))}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["approved", "pending", "documents", "waiting", "rejected"] as const).map((status) => (
              <Btn key={status} kind="line" onClick={() => void decideAdmission({ data: { schoolId: school.id, applicationId: item.id, status } }).then(() => load(school.id)).catch((error) => toast.error(error instanceof Error ? error.message : "Could not update."))}>{tr(decisions[status])}</Btn>
            ))}
          </div>
        </Card>
      ))}
      {!rows.applications.length ? <div className="mt-3"><Empty>{tr("No application yet. Parents apply at /admit after you save the settings.")}</Empty></div> : null}
    </div>
  );
}

function Ops() {
  return <StoresDesk transport={<><Card><BusCard /></Card><Card className="mt-3"><RouteForm /></Card></>} />;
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
      <PageTitle title={tr("Certificates and notices")} />
      <Card>
        <h2 className="text-lg">{tr("Certificate")}</h2>
        <select className="mt-2 min-h-11 w-full rounded-xl border border-line px-3" value={learnerId} onChange={(event) => setLearnerId(event.target.value)}>
          <option value="">{tr("Student")}</option>
          {learners.map((learner) => <option key={learner.id} value={learner.id}>{learner.name}</option>)}
        </select>
        <div className="mt-2 flex gap-2">
          <Btn kind="line" onClick={() => void issue("bonafide")}>{tr("Bonafide")}</Btn>
          <Btn kind="line" onClick={() => void issue("tc")}>{tr("Transfer certificate")}</Btn>
        </div>
        {sheet ? <pre id="print-sheet" className="mt-3 whitespace-pre-wrap text-sm">{sheet}</pre> : null}
        <Btn className="mt-2" kind="ghost" onClick={() => window.print()}>{tr("Print")}</Btn>
      </Card>
      <Card className="mt-3">
        <h2 className="text-lg">{tr("Notice")}</h2>
        <Area label={tr("Text")} value={notice} onChange={(event) => setNotice(event.target.value)} />
        <Btn onClick={() => void save({ type: "notice.create", schoolId: school.id, title: "Campus notice", body: notice, audience: "all", urgent: false })}>{tr("Publish")}</Btn>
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
        <h2 className="text-lg">{tr("Export")}</h2>
        <Btn kind="line" onClick={() => downloadCsv(learners)}>{tr("Download student CSV")}</Btn>
        <p className="mt-2 text-xs text-muted">{tr("In-app notices are saved here. Phone push works only after the Firebase keys are set on Vercel. WhatsApp Business needs WHATSAPP_TOKEN and WHATSAPP_PHONE_ID.")}</p>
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
  const hi = ws.profile.language === "hi";
  if (!ws.profile.isPlatformAdmin) {
    return <p>{tr("This account is not a platform administrator.")}</p>;
  }
  if (section === "plans") {
    return (
      <div>
        <PageTitle title={tr("Plans")} />
        <p className="mb-3 text-sm text-muted">{tr("Student learning stays free. These prices are what a school pays. Third-party SMS or payment fees are not included.")}</p>
        {ws.plans.map((plan) => (
          <div key={plan.id} className="mb-2 flex flex-wrap items-end gap-2">
            <div>
              <p className="font-medium">{plan.name}</p>
              <p className="text-xs text-muted">{tr(plan.blurb)}</p>
            </div>
            <Field label={tr("₹ / month")} value={prices[plan.id] ?? String(plan.priceInr)} onChange={(event) => setPrices((prev) => ({ ...prev, [plan.id]: event.target.value }))} />
            <Btn kind="line" onClick={() => void save({ type: "plan.update", planId: plan.id, priceInr: Number(prices[plan.id] ?? plan.priceInr) })}>{tr("Save")}</Btn>
          </div>
        ))}
      </div>
    );
  }
  if (section === "schools") return <SchoolControls />;
  if (section === "whatsapp") return <WaOwnerDesk />;
  if (section === "ai") return <AiControl />;
  if (section === "keys") return <><ServiceKeys /><div className="mt-4"><CallSwitch /></div></>;
  if (section === "prompts") return <AiSettings />;
  if (section === "district") return <DistrictPulse />;
  if (section === "support") return <DailyDesk />;
  if (section === "content") return <AdminCatalog />;
  if (section === "safety") {
    return (
      <div>
        <PageTitle title={tr("Safety and health")} />
        <Card>
          <p className="text-sm">{tr("Database: {0}.", ws.dbSource === "neon" ? tr("hosted Postgres") : tr("local preview database"))}</p>
          <p className="mt-2 text-sm">{tr("Automated offsite backup is not configured in this build. Use School → Records to download a student CSV.")}</p>
          <p className="mt-2 text-sm">{tr("AI questions recorded across campuses: {0}. Each account is capped at {1} a day.", counts?.aiCalls ?? 0, ws.aiDailyCap)}</p>
          <p className="mt-2 text-sm">{tr("Edu Bharat does not sell student data and does not run ads to children. This screen is not a legal certification under the DPDP Act.")}</p>
        </Card>
        <Card className="mt-3">
          <h2 className="text-lg">{tr("Audit")}</h2>
          {ws.audits.map((row) => (
            <p key={row.id} className="text-sm">{row.action}: {row.detail}</p>
          ))}
        </Card>
      </div>
    );
  }
  return (
    <div>
      <h1 className="sr-only">{tr("Edu Bharat today")}</h1>
      <Welcome scene="platform" hi={hi} name={ws.profile.displayName} sub={hi ? "सारे स्कूल एक जगह" : "Every school in one place"} facts={[[hi ? "स्कूल" : "Schools", String(counts?.schools ?? 0)], [hi ? "विद्यार्थी" : "Students", String(counts?.learners ?? 0)], [hi ? "स्टाफ़" : "Staff", String(counts?.staff ?? 0)], [hi ? "शुरुआती" : "Founding", `${counts?.founding ?? 0}/10`]]} />
      <Tiles items={groupsFor("platform", hi ? "hi" : "en").flatMap((group) => group.items).filter((item) => item.id !== "overview")} />
    </div>
  );
}

function CallSwitch() {
  const [row, setRow] = useState<{ enabled: boolean; pausedUntil: string; fileId: string; keySet: boolean; callPaise: number; messagePaise: number; smsReady: boolean } | null>(null);
  const [fileId, setFileId] = useState("");
  const [callRupees, setCallRupees] = useState("0");
  const [messageRupees, setMessageRupees] = useState("0");
  const [bills, setBills] = useState<{ name: string; calls: number; messages: number; whatsapp: number; amountPaise: number }[]>([]);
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
      <h2 className="text-lg">{tr("Parent calls")}</h2>
      <p className="text-sm text-muted">{tr("A school is billed only for calls and SMS that Fast2SMS accepts, and only after that school turns the channel on. This is your rate. It does not collect the money.")}</p>
      {row ? (
        <p className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone={row.enabled ? (row.pausedUntil ? "yellow" : "green") : "red"}>{row.enabled ? (row.pausedUntil ? tr("Paused until {0}", shortDay(row.pausedUntil)) : tr("Service is on")) : tr("Service is off")}</Badge>
          <Badge tone={row.keySet ? "green" : "red"}>{row.keySet ? tr("Fast2SMS key saved") : tr("Fast2SMS key missing")}</Badge>
          <Badge tone={row.smsReady ? "green" : "red"}>{row.smsReady ? tr("SMS template saved") : tr("SMS template missing")}</Badge>
        </p>
      ) : null}
      <div className="mt-3"><Field label={tr("Approved voice file ID")} value={fileId} onChange={(event) => setFileId(event.target.value)} inputMode="numeric" /></div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Field label={tr("₹ per accepted call")} value={callRupees} onChange={(event) => setCallRupees(event.target.value)} inputMode="decimal" />
        <Field label={tr("₹ per accepted SMS")} value={messageRupees} onChange={(event) => setMessageRupees(event.target.value)} inputMode="decimal" />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Btn onClick={() => save(true, "")}>{tr("Service on")}</Btn>
        <Btn kind="line" onClick={() => save(false, "")}>{tr("Service off")}</Btn>
        <Btn kind="line" onClick={() => save(true, until)}>{tr("Pause for 30 days")}</Btn>
      </div>
      <h3 className="mt-4 text-lg">{tr("Today's school bills")}</h3>
      {bills.map((bill) => <p key={bill.name} className="text-sm">{tr("{0} · {1} calls · {2} SMS · ₹{3}", bill.name, bill.calls, bill.messages, (bill.amountPaise / 100).toFixed(2))}{bill.whatsapp ? `, WhatsApp ${bill.whatsapp}` : ""}</p>)}
      {!bills.length ? <p className="text-sm text-muted">{tr("No accepted call or SMS today.")}</p> : null}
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
  if (!buses.length) return <p className="mt-3 text-sm text-muted">{tr("No bus route yet. The office adds one under Operations.")}</p>;
  return (
    <div className="mt-3 space-y-2">
      {buses.map((bus) => (
        <Card key={bus.routeId}>
          <h2 className="text-lg">{bus.name}</h2>
          <p className="text-sm text-muted">{bus.vehicle} · {bus.stops}</p>
          {bus.lat != null && bus.lng != null ? (
            <>
              <iframe title={bus.name} loading="lazy" className="mt-2 h-52 w-full rounded-xl border border-line" src={`https://www.openstreetmap.org/export/embed.html?bbox=${bus.lng - 0.02}%2C${bus.lat - 0.02}%2C${bus.lng + 0.02}%2C${bus.lat + 0.02}&layer=mapnik&marker=${bus.lat}%2C${bus.lng}`} />
              <p className="mt-2 text-sm">{bus.recordedAt ? tr("Last ping {0} UTC. ETA needs stop coordinates, which are not saved yet.", bus.recordedAt.slice(11, 16)) : tr("Ping time was not saved.")}</p>
              <a className="inline-flex min-h-11 items-center font-semibold text-blue" href={mapLink(bus.lat, bus.lng)} target="_blank" rel="noreferrer">{tr("Open the map")}</a>
            </>
          ) : <p className="mt-2 text-sm">{tr("The driver has not shared a location yet.")}</p>}
        </Card>
      ))}
    </div>
  );
}

export function DriverDesk() {
  const { ws, school, save } = useCampus();
  const hi = ws.profile.language === "hi";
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
      <SceneHead scene="bus" title={hi ? "बस" : "Bus"}>{hi ? "गाड़ी चलते समय यह पेज खुला रखें।" : "Keep this page open while you drive."}</SceneHead>
      <Card>
        <p className="text-muted">{hi ? "कौन सी बस" : "Which bus"}</p>
        <div className="mt-1 grid gap-2">
          {ws.buses.filter((bus) => bus.schoolId === school.id).map((bus) => (
            <button key={bus.routeId} type="button" aria-pressed={routeId === bus.routeId} className={`flex min-h-14 items-center justify-between gap-3 rounded-xl border px-4 text-left ${routeId === bus.routeId ? "border-green bg-mint" : "border-line"}`} onClick={() => setRouteId(bus.routeId)}>
              <span className="font-semibold">{bus.name}</span><span className="text-muted">{bus.vehicle}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setSharing((on) => !on)} className={`mt-4 min-h-20 w-full rounded-card text-xl font-bold transition active:scale-[0.98] ${sharing ? "bg-[#c0273a] text-white" : "bg-green text-green-ink"}`}>{sharing ? (hi ? "जगह दिखाना बंद करें" : "Stop sharing") : hi ? "बस की जगह दिखाएँ" : "Start sharing location"}</button>
        <p role="status" className="mt-3 text-center tabular-nums">{trLine(status)}</p>
        <p className="mt-1 text-center text-sm text-muted">{hi ? "अभिभावकों को यही जगह नक़्शे पर दिखती है।" : "Parents see this same place on the map."}</p>
      </Card>
    </div>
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
        <Field label={tr("Route name")} value={name} onChange={(event) => setName(event.target.value)} />
        <Field label={tr("Stops")} value={stops} onChange={(event) => setStops(event.target.value)} />
        <Field label={tr("Vehicle")} value={vehicle} onChange={(event) => setVehicle(event.target.value)} />
      </div>
      <Btn className="mt-2" kind="line" onClick={() => void save({ type: "route.add", schoolId: school.id, name, stops, vehicle }).then(() => { setName(""); setStops(""); setVehicle(""); })}>{tr("Save route")}</Btn>
      <Field label={tr("Driver name")} value={driver} onChange={(event) => setDriver(event.target.value)} />
      <Btn className="mt-2" onClick={() => {
        if (!routeId || !driver.trim()) {
          toast.error("Save a route, select it, then name the driver.");
          return;
        }
        void save({ type: "driver.add", schoolId: school.id, name: driver, routeId }).then((result) => {
          if (result?.driverCode && result.tempPassword) setSlip(`Driver ID ${result.driverCode}\nTemporary password ${result.tempPassword}`);
        });
      }}>{tr("Create driver login")}</Btn>
      {slip ? <pre className="mt-2 whitespace-pre-wrap text-sm">{slip}</pre> : null}
    </>
  );
}
