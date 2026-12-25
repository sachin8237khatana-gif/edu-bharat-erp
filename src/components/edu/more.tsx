import { useEffect, useState } from "react";
import { toast } from "sonner";
import { addBusStop, addCalendarItem, addConcession, campusHome, closeIncident, familyCampus, fileIncident, loanBook, markStaffDay, meritList, recordBoarding, returnBook, savePickup, saveRecognition } from "@/lib/edubharat/advanced-api";
import { Btn, Card, Field, PageTitle } from "./bits";
import { useCampus } from "./provider";

const HELP = [
  ["School kaise khulega?", "Pehle request bhejo. Platform owner approve kare, tab Organization ID se office login hota hai."],
  ["Parent baccha kaise dekhe?", "School People desk se usi bacche ka parent invite banao. Doosre bacche ka data nahi khulega."],
  ["Fee online cut hoti hai?", "Nahi. School UPI note aur receipt rakhta hai. Payment gateway abhi nahi laga."],
  ["UDISE par data khud chala jata hai?", "Nahi. CSV download karke principal official site par khud daalta hai."],
];

const CAREER = [
  "Class 10 ke baad: school stream (arts, commerce, science), ITI, ya diploma. Yeh options hain, faisla nahi.",
  "Class 12 ke baad: college course, university, ya skill course. Entrance exam ki official website khud check karo.",
  "Scholarship sirf tab dikhao jab school ke paas official notice ho. AI kisi bacche ka future decide nahi karta.",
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

  if (!home) return <p className="text-sm text-muted">Opening campus tools…</p>;
  return (
    <div>
      <PageTitle title="Campus tools" />
      <p className="mb-3 text-sm text-muted">Recognition number is what the school typed. It is not a government verification. Payment gateway, live class video, and WhatsApp API are not connected.</p>
      <Card>
        <h2 className="font-display text-2xl">Recognition</h2>
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void saveRecognition({ data: { schoolId, recognitionNo: String(form.get("no") ?? ""), affiliation: String(form.get("aff") ?? ""), expires: String(form.get("exp") ?? "") } })
            .then(() => toast.success("Saved on this school only."))
            .catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."));
        }}>
          <input name="no" defaultValue={home.recognitionNo} placeholder="Recognition number" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="aff" defaultValue={home.affiliation} placeholder="Board or affiliation, as written by the school" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="exp" type="date" defaultValue={home.recognitionExpires} aria-label="Recognition expiry" className="min-h-11 rounded-2xl border border-line px-3" />
          <Btn>Save recognition</Btn>
        </form>
      </Card>

      <Card className="mt-3">
        <h2 className="font-display text-2xl">Calendar</h2>
        {home.calendar.map((item) => <p key={item.id} className="text-sm">{item.day} · {item.kind} · {item.title}</p>)}
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void addCalendarItem({ data: { schoolId, title: String(form.get("title") ?? ""), day: String(form.get("day") ?? ""), kind: String(form.get("kind") ?? "event") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not add."));
        }}>
          <input name="title" required placeholder="Exam, holiday, or event" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="day" required type="date" aria-label="Day" className="min-h-11 rounded-2xl border border-line px-3" />
          <select name="kind" className="min-h-11 rounded-2xl border border-line px-3"><option value="event">Event</option><option value="exam">Exam</option><option value="holiday">Holiday</option></select>
          <Btn>Add to calendar</Btn>
        </form>
      </Card>

      <Card className="mt-3">
        <h2 className="font-display text-2xl">Staff attendance today</h2>
        {staff.map((row) => {
          const mark = home.staffToday.find((item) => item.staffId === row.id);
          return (
            <div key={row.id} className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-sm">{row.name} {mark ? `· ${mark.status}` : ""}</span>
              <Btn kind="line" onClick={() => void markStaffDay({ data: { schoolId, staffId: row.id, status: "present" } }).then(load)}>Present</Btn>
              <Btn kind="line" onClick={() => void markStaffDay({ data: { schoolId, staffId: row.id, status: "absent" } }).then(load)}>Absent</Btn>
            </div>
          );
        })}
        {!staff.length ? <p className="text-sm text-muted">No staff row yet. Add staff from Operations.</p> : null}
      </Card>

      <Card className="mt-3">
        <h2 className="font-display text-2xl">Bus stop and boarding</h2>
        <p className="text-sm text-muted">{home.lastPing ? `Last GPS ping: ${home.lastPing}` : "No GPS ping yet. The driver posts location from the bus desk."}</p>
        {home.stops.map((stop) => <p key={stop.id} className="text-sm">{stop.route}: {stop.name}</p>)}
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void addBusStop({ data: { schoolId, routeId: String(form.get("route") ?? ""), name: String(form.get("name") ?? "") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not add the stop."));
        }}>
          <select name="route" className="min-h-11 rounded-2xl border border-line px-3">{home.routes.map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}</select>
          <input name="name" required placeholder="Stop name" className="min-h-11 rounded-2xl border border-line px-3" />
          <Btn>Add stop</Btn>
        </form>
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void recordBoarding({ data: { schoolId, learnerId: String(form.get("learner") ?? ""), routeId: String(form.get("route") ?? ""), kind: String(form.get("kind") ?? "board"), stopName: String(form.get("stop") ?? "") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not record."));
        }}>
          <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Student name" className="min-h-11 rounded-2xl border border-line px-3" />
          <select name="learner" className="min-h-11 rounded-2xl border border-line px-3">{students.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
          <select name="route" className="min-h-11 rounded-2xl border border-line px-3">{home.routes.map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}</select>
          <select name="kind" className="min-h-11 rounded-2xl border border-line px-3"><option value="board">Boarded</option><option value="drop">Dropped</option></select>
          <input name="stop" placeholder="Stop" className="min-h-11 rounded-2xl border border-line px-3" />
          <Btn>Record boarding</Btn>
        </form>
        {home.boardings.map((row) => <p key={row.id} className="text-sm">{row.name} · {row.kind} · {row.stop}</p>)}
      </Card>

      <Card className="mt-3">
        <h2 className="font-display text-2xl">Library loans</h2>
        {home.loans.map((loan) => (
          <div key={loan.id} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span>{loan.name}: {loan.book}, due {loan.due}</span>
            <Btn kind="line" onClick={() => void returnBook({ data: { schoolId, loanId: loan.id } }).then(load)}>Return</Btn>
          </div>
        ))}
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void loanBook({ data: { schoolId, bookId: String(form.get("book") ?? ""), learnerId: String(form.get("learner") ?? "") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not issue."));
        }}>
          <select name="book" className="min-h-11 rounded-2xl border border-line px-3">{home.books.map((book) => <option key={book.id} value={book.id}>{book.title} ({book.copies})</option>)}</select>
          <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Student name" className="min-h-11 rounded-2xl border border-line px-3" />
          <select name="learner" className="min-h-11 rounded-2xl border border-line px-3">{students.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
          <Btn>Issue for 14 days</Btn>
        </form>
      </Card>

      <Card className="mt-3">
        <h2 className="font-display text-2xl">Merit list</h2>
        <Field label="Class" value={klass} onChange={(event) => setKlass(event.target.value)} />
        <Btn className="mt-2" kind="line" onClick={() => void meritList({ data: { schoolId, classLabel: klass } }).then(setMerit).catch((error) => toast.error(error instanceof Error ? error.message : "No merit list."))}>Show class</Btn>
        {merit.map((row) => <p key={row.rank} className="text-sm">{row.rank}. {row.name} {row.percent == null ? "no marks" : `${row.percent}%`}</p>)}
      </Card>

      <Card className="mt-3">
        <h2 className="font-display text-2xl">Fee concession note</h2>
        <form className="grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void addConcession({ data: { schoolId, learnerId: String(form.get("learner") ?? ""), title: String(form.get("title") ?? ""), rupees: Number(form.get("rupees") || 0) } }).then(() => toast.success("Concession noted. It does not change the invoice by itself.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."));
        }}>
          <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Student name" className="min-h-11 rounded-2xl border border-line px-3" />
          <select name="learner" className="min-h-11 rounded-2xl border border-line px-3">{students.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
          <input name="title" required placeholder="Reason" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="rupees" inputMode="numeric" placeholder="Rupees" className="min-h-11 rounded-2xl border border-line px-3" />
          <Btn>Save concession</Btn>
        </form>
      </Card>

      <Card className="mt-3">
        <h2 className="font-display text-2xl">Safety and complaints</h2>
        {home.incidents.map((item) => (
          <div key={item.id} className="mt-2 text-sm">
            <p>{item.kind} · {item.status}: {item.body}</p>
            {item.status === "open" && home.canEdit ? <Btn kind="line" onClick={() => void closeIncident({ data: { schoolId, incidentId: item.id } }).then(load)}>Close</Btn> : null}
          </div>
        ))}
      </Card>
      <Help />
    </div>
  );
}

function FamilyMore({ schoolId, learnerId }: { schoolId: string; learnerId: string }) {
  const [home, setHome] = useState<Awaited<ReturnType<typeof familyCampus>> | null>(null);
  useEffect(() => { void familyCampus().then(setHome).catch((error) => toast.error(error instanceof Error ? error.message : "Could not open.")); }, []);
  if (!home) return <p className="text-sm text-muted">Opening…</p>;
  if (!home.linked) return <p className="text-sm">This login is not linked to a child.</p>;
  return (
    <div>
      <PageTitle title={home.name} />
      <Card>
        <h2 className="font-display text-2xl">Report card</h2>
        {home.report.map((row) => <p key={row.title} className="text-sm">{row.subject}: {row.title} {row.marks}/{row.max}</p>)}
        {!home.report.length ? <p className="text-sm text-muted">No marks saved yet.</p> : null}
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Bus and library</h2>
        <p className="text-sm">{home.boarding ? `Last record: ${home.boarding.kind} at ${home.boarding.stop}` : "No boarding record yet."}</p>
        {home.loans.map((loan) => <p key={loan.book} className="text-sm">{loan.book}, due {loan.due}</p>)}
        {home.calendar.map((item) => <p key={item.title} className="text-sm">{item.day} · {item.title}</p>)}
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Who may pick the child</h2>
        <form className="grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void savePickup({ data: { schoolId, learnerId, pickupName: String(form.get("name") ?? ""), pickupPhone: String(form.get("phone") ?? ""), note: String(form.get("note") ?? "") } }).then(() => toast.success("Pickup saved.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."));
        }}>
          <input name="name" defaultValue={home.pickupName} placeholder="Pickup person" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="phone" defaultValue={home.pickupPhone} placeholder="Mobile" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="note" defaultValue={home.pickupNote} placeholder="Note" className="min-h-11 rounded-2xl border border-line px-3" />
          <Btn>Save pickup</Btn>
        </form>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Complaint or safety note</h2>
        <form className="grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void fileIncident({ data: { schoolId, learnerId, kind: String(form.get("kind") ?? "complaint"), body: String(form.get("body") ?? "") } }).then(() => toast.success("Sent to this school only.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not send."));
        }}>
          <select name="kind" className="min-h-11 rounded-2xl border border-line px-3"><option value="complaint">Complaint</option><option value="safety">Safety</option><option value="bullying">Bullying</option><option value="suggestion">Suggestion</option></select>
          <textarea name="body" required className="min-h-24 rounded-2xl border border-line px-3 py-2" placeholder="What happened" />
          <Btn>Send to the school</Btn>
        </form>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Career options</h2>
        {CAREER.map((line) => <p key={line} className="mt-2 text-sm">{line}</p>)}
      </Card>
      <Help />
    </div>
  );
}

function Help() {
  return (
    <Card className="mt-3">
      <h2 className="font-display text-2xl">Help</h2>
      {HELP.map(([q, a]) => <p key={q} className="mt-2 text-sm"><span className="font-medium">{q}</span> {a}</p>)}
    </Card>
  );
}
