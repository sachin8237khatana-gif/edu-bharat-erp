import { useState } from "react";
import { toast } from "sonner";
import { cashBook, classReport, dutyBoard, hallTicket, liveRoom, salaryFile, saveSubstitution, sendWhatsApp } from "@/lib/edubharat/advance-api";
import { Btn, Card, PageTitle } from "./bits";
import { useCampus } from "./provider";

function rupees(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`;
}

export function AdvanceDesk() {
  const { school, ws } = useCampus();
  const [klass, setKlass] = useState("8");
  const [report, setReport] = useState<Awaited<ReturnType<typeof classReport>>>([]);
  const [ticket, setTicket] = useState<Awaited<ReturnType<typeof hallTicket>> | null>(null);
  const [cash, setCash] = useState<Awaited<ReturnType<typeof cashBook>> | null>(null);
  const [duty, setDuty] = useState<Awaited<ReturnType<typeof dutyBoard>> | null>(null);
  const [room, setRoom] = useState("");
  if (!school) return null;
  const learners = ws.learners.filter((learner) => learner.schoolId === school.id && learner.classLabel === klass);
  return (
    <div>
      <PageTitle title="School desk" />
      <p className="mb-3 text-sm text-muted">Rank and hall ticket come from marks already saved. The cash book is fees marked paid minus expenses. The video room is a public Jitsi link, not a private school server. Salary is a file, not a bank transfer.</p>
      <input value={klass} onChange={(event) => setKlass(event.target.value)} aria-label="Class" className="mb-3 min-h-11 w-24 rounded-2xl border border-line px-3" />
      <Card>
        <h2 className="font-display text-2xl">Report and hall ticket</h2>
        <Btn className="mt-2" onClick={() => void classReport({ data: { schoolId: school.id, classLabel: klass } }).then(setReport).catch((error) => toast.error(error instanceof Error ? error.message : "No report"))}>Class rank</Btn>
        {report.map((row) => (
          <p key={row.id} className="mt-2 text-sm">{row.rank}. {row.name} · {row.got}/{row.max || "–"}
            <button type="button" className="ml-2 text-green" onClick={() => void hallTicket({ data: { schoolId: school.id, learnerId: row.id } }).then(setTicket)}>Ticket</button>
          </p>
        ))}
        {ticket ? (
          <div className="mt-3 rounded-2xl border border-line p-3 text-sm">
            <p className="font-medium">{ticket.school}</p>
            <p>{ticket.name} · Class {ticket.classLabel} {ticket.section} · Roll {ticket.rollNo}</p>
            {ticket.exams.map((exam) => <p key={exam.title}>{exam.subject}: {exam.title} ({exam.max})</p>)}
            {!ticket.exams.length ? <p>No exam has been created for this class.</p> : null}
            <Btn className="mt-2" kind="line" onClick={() => window.print()}>Print</Btn>
          </div>
        ) : null}
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Cash book</h2>
        <Btn className="mt-2" kind="line" onClick={() => void cashBook({ data: { schoolId: school.id } }).then(setCash).catch((error) => toast.error(error instanceof Error ? error.message : "No cash book"))}>This month</Btn>
        {cash ? <p className="mt-2 text-sm">Fees in {rupees(cash.feePaise)} · Expenses {rupees(cash.expensePaise)} · Left {rupees(cash.feePaise - cash.expensePaise)}</p> : null}
        {cash?.receipts.map((row) => <p key={`${row.receiptNo}-${row.name}`} className="text-sm">{row.paidOn} · {row.name} · {row.title} · {rupees(row.amountPaise)} · {row.receiptNo}</p>)}
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Salary file</h2>
        <p className="text-sm text-muted">Suggested pay subtracts approved leave requests this month, using 26 working days. It does not file PF and it does not pay the bank.</p>
        <Btn className="mt-2" kind="line" onClick={() => void salaryFile({ data: { schoolId: school.id } }).then((file) => {
          const blob = new Blob([file.csv], { type: "text/csv" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "salary.csv";
          link.click();
          URL.revokeObjectURL(url);
        }).catch((error) => toast.error(error instanceof Error ? error.message : "No salary file"))}>Download CSV</Btn>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Today's duty</h2>
        <Btn className="mt-2" kind="line" onClick={() => void dutyBoard({ data: { schoolId: school.id, classLabel: klass } }).then(setDuty).catch((error) => toast.error(error instanceof Error ? error.message : "No timetable"))}>Show periods</Btn>
        {duty?.slots.map((slot) => <p key={slot.period} className="text-sm">P{slot.period} · {slot.subject} · {slot.teacher}</p>)}
        {duty ? <p className="mt-2 text-sm">Free periods: {duty.free.join(", ") || "none"}</p> : null}
        {duty?.swaps.map((swap) => <p key={swap.period} className="text-sm">P{swap.period} substitute {swap.substitute} for {swap.absent}</p>)}
        <form className="mt-3 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          void saveSubstitution({ data: {
            schoolId: school.id,
            classLabel: klass,
            periodNo: Number(data.get("period") ?? 1),
            absentName: String(data.get("absent") ?? ""),
            substituteName: String(data.get("sub") ?? ""),
            subject: String(data.get("subject") ?? ""),
          } }).then(() => { form.reset(); return dutyBoard({ data: { schoolId: school.id, classLabel: klass } }); }).then(setDuty).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save"));
        }}>
          <input name="period" type="number" min={1} max={8} defaultValue={1} aria-label="Period" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="absent" required placeholder="Absent teacher" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="sub" required placeholder="Substitute" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="subject" placeholder="Subject" className="min-h-11 rounded-2xl border border-line px-3" />
          <Btn>Save substitute</Btn>
        </form>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Live class</h2>
        <p className="text-sm text-muted">Anyone with the link can join. Do not put a private exam on this room.</p>
        <Btn className="mt-2" onClick={() => void liveRoom({ data: { schoolId: school.id, classLabel: klass } }).then((next) => setRoom(next.url)).catch((error) => toast.error(error instanceof Error ? error.message : "No room"))}>Open class {klass}</Btn>
        {room ? <a className="mt-2 block text-green" href={room} target="_blank" rel="noreferrer">{room}</a> : null}
        <p className="mt-2 text-sm text-muted">{learners.length} students in this class on the roll.</p>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">WhatsApp</h2>
        <p className="text-sm text-muted">This sends only when WHATSAPP_TOKEN and WHATSAPP_PHONE_ID are set. Otherwise it says not configured. A link is not counted as sent.</p>
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void sendWhatsApp({ data: { schoolId: school.id, phone: String(data.get("phone") ?? ""), text: String(data.get("text") ?? "") } }).then((result) => {
            if (result.status === "sent") toast.success("WhatsApp accepted the message.");
            else if (result.status === "not_configured") toast.error("WhatsApp Business is not configured on Vercel.");
            else toast.error("WhatsApp did not accept the message. A business template may be required.");
          }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not send"));
        }}>
          <input name="phone" required placeholder="Parent mobile" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="text" required placeholder="Message" className="min-h-11 rounded-2xl border border-line px-3" />
          <Btn>Send</Btn>
        </form>
      </Card>
    </div>
  );
}
