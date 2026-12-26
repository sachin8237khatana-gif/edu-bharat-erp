import { useEffect, useState } from "react";
import { addBusStop, addCalendarItem, addConcession, campusHome, closeIncident, familyCampus, fileIncident, loanBook, markStaffDay, meritList, recordBoarding, returnBook, savePickup, saveRecognition } from "@/lib/edubharat/advanced-api";
import { Btn, Fold, Field, PageTitle, Waiting } from "./bits";
import { useCampus } from "./provider";
import { toast, tr } from "./words";

const HELP = [
  ["How does a school open?", "Send a request first. When Edu Bharat approves it, the office signs in with the Organization ID."],
  ["How does a parent see the child?", "The office makes a login code for that child under People. No other child's record opens."],
  ["Is the fee cut online?", "No. The school keeps the UPI number and the receipt. There is no payment gateway yet."],
  ["Does UDISE data go by itself?", "No. The principal downloads the CSV and puts it on the official site."],
] as const;

const CAREER = [
  "After class 10: a school stream (arts, commerce, science), ITI, or a diploma. These are options, not a decision.",
  "After class 12: a college course, university, or a skill course. Check the entrance exam's official website yourself.",
  "Look for a scholarship only from an official notice. AI does not decide any child's future.",
];

export function MoreDesk() {
  const { ws, school, learner } = useCampus();
  const role = ws.profile.activeRole;
  if (!school) return null;
  if (role === "parent" || role === "student") return <FamilyMore schoolId={school.id} learnerId={learner?.id ?? ""} />;
  return <OfficeMore schoolId={school.id} />;
}

function OfficeMore({ schoolId }: { schoolId: string }) {
  const { ws } = useCampus();
  const [home, setHome] = useState<Awaited<ReturnType<typeof campusHome>> | null>(null);
  const [klass, setKlass] = useState("8");
  const [merit, setMerit] = useState<{ rank: number; name: string; percent: number | null }[]>([]);
  const [find, setFind] = useState("");
  const staff = ws.staff.filter((row) => row.schoolId === schoolId);
  const students = ws.learners.filter((row) => row.schoolId === schoolId && row.name.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 30);

  async function load() {
    setHome(await campusHome({ data: { schoolId } }));
  }
  useEffect(() => { void load().catch((error) => toast.error(error instanceof Error ? error.message : "Could not open.")); }, [schoolId]);

  if (!home) return <Waiting label={tr("Opening campus tools")} />;
  return (
    <div>
      <PageTitle title={tr("Campus tools")} />
      <p className="mb-3 text-sm text-muted">{tr("Recognition number is what the school typed. It is not a government verification.")}</p>
      <Fold title={tr("Recognition")}>
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void saveRecognition({ data: { schoolId, recognitionNo: String(form.get("no") ?? ""), affiliation: String(form.get("aff") ?? ""), expires: String(form.get("exp") ?? "") } })
            .then(() => toast.success("Saved on this school only."))
            .catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."));
        }}>
          <input name="no" defaultValue={home.recognitionNo} placeholder={tr("Recognition number")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="aff" defaultValue={home.affiliation} placeholder={tr("Board or affiliation, as written by the school")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="exp" type="date" defaultValue={home.recognitionExpires} aria-label={tr("Recognition expiry")} className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>{tr("Save recognition")}</Btn>
        </form>
      </Fold>

      <Fold title={tr("Calendar")}>
        {home.calendar.map((item) => <p key={item.id} className="text-sm">{item.day} · {item.kind} · {item.title}</p>)}
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void addCalendarItem({ data: { schoolId, title: String(form.get("title") ?? ""), day: String(form.get("day") ?? ""), kind: String(form.get("kind") ?? "event") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not add."));
        }}>
          <input name="title" required placeholder={tr("Exam, holiday, or event")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="day" required type="date" aria-label={tr("Day")} className="min-h-11 rounded-xl border border-line px-3" />
          <select name="kind" className="min-h-11 rounded-xl border border-line px-3"><option value="event">{tr("Event")}</option><option value="exam">{tr("Exam")}</option><option value="holiday">{tr("Holiday")}</option></select>
          <Btn>{tr("Add to calendar")}</Btn>
        </form>
      </Fold>

      <Fold title={tr("Staff attendance today")} open>
        {staff.map((row) => {
          const mark = home.staffToday.find((item) => item.staffId === row.id);
          return (
            <div key={row.id} className="mt-2 grid grid-cols-[1fr_auto_auto] items-center gap-2">
              <span className="min-w-0"><span className="block leading-tight font-semibold">{row.name}</span>{mark ? <span className="text-sm text-muted first-letter:uppercase">{tr(mark.status)}</span> : null}</span>
              <Btn kind="line" onClick={() => void markStaffDay({ data: { schoolId, staffId: row.id, status: "present" } }).then(load)}>{tr("Present")}</Btn>
              <Btn kind="line" onClick={() => void markStaffDay({ data: { schoolId, staffId: row.id, status: "absent" } }).then(load)}>{tr("Absent")}</Btn>
            </div>
          );
        })}
        {!staff.length ? <p className="text-sm text-muted">{tr("No staff row yet. Add staff from Operations.")}</p> : null}
      </Fold>

      <Fold title={tr("Bus stop and boarding")}>
        <p className="text-sm text-muted">{home.lastPing ? tr("Last GPS ping: {0}", home.lastPing) : tr("No GPS ping yet. The driver posts location from the bus desk.")}</p>
        {home.stops.map((stop) => <p key={stop.id} className="text-sm">{stop.route}: {stop.name}</p>)}
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void addBusStop({ data: { schoolId, routeId: String(form.get("route") ?? ""), name: String(form.get("name") ?? "") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not add the stop."));
        }}>
          <select name="route" className="min-h-11 rounded-xl border border-line px-3">{home.routes.map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}</select>
          <input name="name" required placeholder={tr("Stop name")} className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>{tr("Add stop")}</Btn>
        </form>
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void recordBoarding({ data: { schoolId, learnerId: String(form.get("learner") ?? ""), routeId: String(form.get("route") ?? ""), kind: String(form.get("kind") ?? "board"), stopName: String(form.get("stop") ?? "") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not record."));
        }}>
          <input value={find} onChange={(event) => setFind(event.target.value)} placeholder={tr("Student name")} className="min-h-11 rounded-xl border border-line px-3" />
          <select name="learner" className="min-h-11 rounded-xl border border-line px-3">{students.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
          <select name="route" className="min-h-11 rounded-xl border border-line px-3">{home.routes.map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}</select>
          <select name="kind" className="min-h-11 rounded-xl border border-line px-3"><option value="board">{tr("Boarded")}</option><option value="drop">{tr("Dropped")}</option></select>
          <input name="stop" placeholder={tr("Stop")} className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>{tr("Record boarding")}</Btn>
        </form>
        {home.boardings.map((row) => <p key={row.id} className="text-sm">{row.name} · {row.kind} · {row.stop}</p>)}
      </Fold>

      <Fold title={tr("Library loans")}>
        {home.loans.map((loan) => (
          <div key={loan.id} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span>{tr("{0}: {1}, due {2}", loan.name, loan.book, loan.due)}</span>
            <Btn kind="line" onClick={() => void returnBook({ data: { schoolId, loanId: loan.id } }).then(load)}>{tr("Return")}</Btn>
          </div>
        ))}
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void loanBook({ data: { schoolId, bookId: String(form.get("book") ?? ""), learnerId: String(form.get("learner") ?? "") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not issue."));
        }}>
          <select name="book" className="min-h-11 rounded-xl border border-line px-3">{home.books.map((book) => <option key={book.id} value={book.id}>{book.title} ({book.copies})</option>)}</select>
          <input value={find} onChange={(event) => setFind(event.target.value)} placeholder={tr("Student name")} className="min-h-11 rounded-xl border border-line px-3" />
          <select name="learner" className="min-h-11 rounded-xl border border-line px-3">{students.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
          <Btn>{tr("Issue for 14 days")}</Btn>
        </form>
      </Fold>

      <Fold title={tr("Merit list")}>
        <Field label={tr("Class")} value={klass} onChange={(event) => setKlass(event.target.value)} />
        <Btn className="mt-2" kind="line" onClick={() => void meritList({ data: { schoolId, classLabel: klass } }).then(setMerit).catch((error) => toast.error(error instanceof Error ? error.message : "No merit list."))}>{tr("Show class")}</Btn>
        {merit.map((row) => <p key={row.rank} className="text-sm">{row.rank}. {row.name} {row.percent == null ? tr("no marks") : `${row.percent}%`}</p>)}
      </Fold>

      <Fold title={tr("Fee concession note")}>
        <form className="grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void addConcession({ data: { schoolId, learnerId: String(form.get("learner") ?? ""), title: String(form.get("title") ?? ""), rupees: Number(form.get("rupees") || 0) } }).then(() => toast.success("Concession noted. It does not change the invoice by itself.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."));
        }}>
          <input value={find} onChange={(event) => setFind(event.target.value)} placeholder={tr("Student name")} className="min-h-11 rounded-xl border border-line px-3" />
          <select name="learner" className="min-h-11 rounded-xl border border-line px-3">{students.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
          <input name="title" required placeholder={tr("Reason")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="rupees" inputMode="numeric" placeholder={tr("Rupees")} className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>{tr("Save concession")}</Btn>
        </form>
      </Fold>

      <Fold title={tr("Safety and complaints")}>
        {home.incidents.map((item) => (
          <div key={item.id} className="mt-2 text-sm">
            <p>{item.kind} · {item.status}: {item.body}</p>
            {item.status === "open" && home.canEdit ? <Btn kind="line" onClick={() => void closeIncident({ data: { schoolId, incidentId: item.id } }).then(load)}>{tr("Close")}</Btn> : null}
          </div>
        ))}
      </Fold>
      <Help />
    </div>
  );
}

function FamilyMore({ schoolId, learnerId }: { schoolId: string; learnerId: string }) {
  const [home, setHome] = useState<Awaited<ReturnType<typeof familyCampus>> | null>(null);
  useEffect(() => { void familyCampus().then(setHome).catch((error) => toast.error(error instanceof Error ? error.message : "Could not open.")); }, []);
  if (!home) return <Waiting label={tr("Opening")} />;
  if (!home.linked) return <p className="text-sm">{tr("This login is not linked to a child.")}</p>;
  return (
    <div>
      <PageTitle title={tr("Library, bus and help")} eyebrow={home.name} />
      <Fold title={tr("Report card")} open>
        {home.report.map((row) => <p key={row.title} className="text-sm">{tr(row.subject)}: {row.title} {row.marks}/{row.max}</p>)}
        {!home.report.length ? <p className="text-sm text-muted">{tr("No marks saved yet.")}</p> : null}
      </Fold>
      <Fold title={tr("Bus and library")}>
        <p className="text-sm">{home.boarding ? tr("Last record: {0} at {1}", home.boarding.kind, home.boarding.stop) : tr("No boarding record yet.")}</p>
        {home.loans.map((loan) => <p key={loan.book} className="text-sm">{tr("{0}, due {1}", loan.book, loan.due)}</p>)}
        {home.calendar.map((item) => <p key={item.title} className="text-sm">{item.day} · {item.title}</p>)}
      </Fold>
      <Fold title={tr("Who may pick the child")}>
        <form className="grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void savePickup({ data: { schoolId, learnerId, pickupName: String(form.get("name") ?? ""), pickupPhone: String(form.get("phone") ?? ""), note: String(form.get("note") ?? "") } }).then(() => toast.success("Pickup saved.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."));
        }}>
          <input name="name" defaultValue={home.pickupName} placeholder={tr("Pickup person")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="phone" defaultValue={home.pickupPhone} placeholder={tr("Mobile")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="note" defaultValue={home.pickupNote} placeholder={tr("Note")} className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>{tr("Save pickup")}</Btn>
        </form>
      </Fold>
      <Fold title={tr("Complaint or safety note")}>
        <form className="grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void fileIncident({ data: { schoolId, learnerId, kind: String(form.get("kind") ?? "complaint"), body: String(form.get("body") ?? "") } }).then(() => toast.success("Sent to this school only.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not send."));
        }}>
          <select name="kind" className="min-h-11 rounded-xl border border-line px-3"><option value="complaint">{tr("Complaint")}</option><option value="safety">{tr("Safety")}</option><option value="bullying">{tr("Bullying")}</option><option value="suggestion">{tr("Suggestion")}</option></select>
          <textarea name="body" required className="min-h-24 rounded-xl border border-line px-3 py-2" placeholder={tr("What happened")} />
          <Btn>{tr("Send to the school")}</Btn>
        </form>
      </Fold>
      <Fold title={tr("Career options")}>
        {CAREER.map((line) => <p key={line} className="mt-2 text-sm">{tr(line)}</p>)}
      </Fold>
      <Help />
    </div>
  );
}

function Help() {
  return (
    <Fold title={tr("Help")}>
      {HELP.map(([q, a]) => <p key={q} className="mt-2 text-sm"><span className="font-medium">{tr(q)}</span> {tr(a)}</p>)}
    </Fold>
  );
}
