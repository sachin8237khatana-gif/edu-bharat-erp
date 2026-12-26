import { useState } from "react";
import { cashBook, classReport, dutyBoard, hallTicket, liveRoom, salaryFile, saveSubstitution, sendWhatsApp } from "@/lib/edubharat/advance-api";
import { Badge, Btn, Fold, PageTitle, Stat, Tabs } from "./bits";
import { useCampus } from "./provider";
import { toast, tr } from "./words";

function rupees(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN")}`;
}

export function AdvanceDesk() {
  const { school, ws } = useCampus();
  const labels = [...new Set(ws.learners.filter((learner) => learner.schoolId === school?.id).map((learner) => learner.classLabel))]
    .sort((left, right) => left.localeCompare(right, "en", { numeric: true }));
  const [klass, setKlass] = useState(() => (labels.includes("8") ? "8" : (labels[0] ?? "8")));
  const [report, setReport] = useState<Awaited<ReturnType<typeof classReport>>>([]);
  const [ticket, setTicket] = useState<Awaited<ReturnType<typeof hallTicket>> | null>(null);
  const [cash, setCash] = useState<Awaited<ReturnType<typeof cashBook>> | null>(null);
  const [duty, setDuty] = useState<Awaited<ReturnType<typeof dutyBoard>> | null>(null);
  const [room, setRoom] = useState("");
  if (!school) return null;
  const learners = ws.learners.filter((learner) => learner.schoolId === school.id && learner.classLabel === klass);
  return (
    <div>
      <PageTitle title={tr("Results and duty")} />
      <p className="mb-3 text-sm text-muted">{tr("Rank and hall ticket come from marks already saved. The cash book is fees marked paid minus expenses. The video room is a public Jitsi link, not a private school server. Salary is a file, not a bank transfer.")}</p>
      <Tabs items={labels.map((label) => [label, tr("Class {0}", label)] as const)} value={klass} onChange={(next) => { setKlass(next); setReport([]); setTicket(null); setDuty(null); setRoom(""); }} />
      <Fold title={tr("Report and hall ticket")} open>
        <Btn className="mt-2" onClick={() => void classReport({ data: { schoolId: school.id, classLabel: klass } }).then(setReport).catch((error) => toast.error(error instanceof Error ? error.message : "No report"))}>{tr("Class rank")}</Btn>
        {report.map((row) => (
          <div key={row.id} className="mt-2 flex items-center gap-3 border-t border-line pt-2">
            <span className="w-7 shrink-0 text-lg font-bold tabular-nums">{row.rank}</span>
            <span className="min-w-0 flex-1 leading-tight font-medium">{row.name}</span>
            <Badge tone="blue">{row.got}/{row.max || "–"}</Badge>
            <Btn kind="ghost" className="px-2" onClick={() => void hallTicket({ data: { schoolId: school.id, learnerId: row.id } }).then(setTicket).catch((error) => toast.error(error instanceof Error ? error.message : "No ticket"))}>{tr("Ticket")}</Btn>
          </div>
        ))}
        {ticket ? (
          <div className="mt-3 rounded-xl border border-line p-3 text-sm">
            <p className="font-medium">{ticket.school}</p>
            <p>{tr("{0} · Class {1} {2} · Roll {3}", ticket.name, ticket.classLabel, ticket.section, ticket.rollNo)}</p>
            {ticket.exams.map((exam) => <p key={exam.title}>{exam.subject}: {exam.title} ({exam.max})</p>)}
            {!ticket.exams.length ? <p>{tr("No exam has been created for this class.")}</p> : null}
            <Btn className="mt-2" kind="line" onClick={() => window.print()}>{tr("Print")}</Btn>
          </div>
        ) : null}
      </Fold>
      <Fold title={tr("Cash book")}>
        <Btn className="mt-2" kind="line" onClick={() => void cashBook({ data: { schoolId: school.id } }).then(setCash).catch((error) => toast.error(error instanceof Error ? error.message : "No cash book"))}>{tr("This month")}</Btn>
        {cash ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label={tr("Fees in")} value={rupees(cash.feePaise)} tone="green" />
            <Stat label={tr("Expenses")} value={rupees(cash.expensePaise)} tone="yellow" />
            <Stat label={tr("Left")} value={rupees(cash.feePaise - cash.expensePaise)} />
          </div>
        ) : null}
        {cash?.receipts.map((row) => <p key={`${row.receiptNo}-${row.name}`} className="text-sm">{row.paidOn} · {row.name} · {row.title} · {rupees(row.amountPaise)} · {row.receiptNo}</p>)}
      </Fold>
      <Fold title={tr("Salary file")}>
        <p className="text-sm text-muted">{tr("Suggested pay subtracts approved leave requests this month, using 26 working days. It does not file PF and it does not pay the bank.")}</p>
        <Btn className="mt-2" kind="line" onClick={() => void salaryFile({ data: { schoolId: school.id } }).then((file) => {
          const blob = new Blob([file.csv], { type: "text/csv" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "salary.csv";
          link.click();
          URL.revokeObjectURL(url);
        }).catch((error) => toast.error(error instanceof Error ? error.message : "No salary file"))}>{tr("Download CSV")}</Btn>
      </Fold>
      <Fold title={tr("Today's duty")}>
        <Btn className="mt-2" kind="line" onClick={() => void dutyBoard({ data: { schoolId: school.id, classLabel: klass } }).then(setDuty).catch((error) => toast.error(error instanceof Error ? error.message : "No timetable"))}>{tr("Show periods")}</Btn>
        {duty?.slots.map((slot) => <p key={slot.period} className="text-sm">P{slot.period} · {tr(slot.subject)} · {tr(slot.teacher)}</p>)}
        {duty ? <p className="mt-2 text-sm">{tr("Free periods: {0}", duty.free.join(", ") || tr("none"))}</p> : null}
        {duty?.swaps.map((swap) => <p key={swap.period} className="text-sm">{tr("P{0} substitute {1} for {2}", swap.period, swap.substitute, swap.absent)}</p>)}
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
          <input name="period" type="number" min={1} max={8} defaultValue={1} aria-label={tr("Period")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="absent" required placeholder={tr("Absent teacher")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="sub" required placeholder={tr("Substitute")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="subject" placeholder={tr("Subject")} className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>{tr("Save substitute")}</Btn>
        </form>
      </Fold>
      <Fold title={tr("Live class")}>
        <p className="text-sm text-muted">{tr("Anyone with the link can join. Do not put a private exam on this room.")}</p>
        <Btn className="mt-2" onClick={() => void liveRoom({ data: { schoolId: school.id, classLabel: klass } }).then((next) => setRoom(next.url)).catch((error) => toast.error(error instanceof Error ? error.message : "No room"))}>{tr("Open class {0}", klass)}</Btn>
        {room ? <a className="mt-2 block break-all font-semibold text-blue" href={room} target="_blank" rel="noreferrer">{room}</a> : null}
        <p className="mt-2 text-sm text-muted">{tr("{0} students in this class on the roll.", learners.length)}</p>
      </Fold>
      <Fold title={tr("WhatsApp")}>
        <p className="text-sm text-muted">{tr("Write to one parent of this school. It goes only when WhatsApp updates are on.")}</p>
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void sendWhatsApp({ data: { schoolId: school.id, phone: String(data.get("phone") ?? ""), text: String(data.get("text") ?? "") } }).then((result) => {
            if (result.status === "sent") toast.success("WhatsApp accepted the message.");
            else if (result.status === "waiting") toast.success("The message is in the line. It goes by itself.");
            else if (result.status === "no_phone") toast.error("Enter a 10-digit mobile number.");
            else if (result.status === "not_configured") toast.error("Switch on WhatsApp updates first.");
            else toast.error("WhatsApp did not take the message. See the reason under WhatsApp updates.");
          }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not send"));
        }}>
          <input name="phone" required placeholder={tr("Parent mobile")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="text" required placeholder={tr("Message")} className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>{tr("Send")}</Btn>
        </form>
      </Fold>
    </div>
  );
}
