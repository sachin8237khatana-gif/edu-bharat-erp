import { useEffect, useState } from "react";
import { toast } from "sonner";
import { addPtmSlot, bookPtm, dailyHome, fileTicket, listTickets, closeTicket, makePickupCode, openSlots, practicePlan, verifyPickupCode } from "@/lib/edubharat/daily-api";
import { listAbsenceCalls, saveSchoolNotify, schoolUsage } from "@/lib/edubharat/voice-api";
import { postBillNotice } from "@/lib/edubharat/advance-api";
import { Badge, Btn, Card, Empty, Fold, PageTitle, toneOf, Waiting } from "./bits";
import { OfficeNotices } from "./office-notices";
import { useCampus } from "./provider";

export function DailyDesk() {
  const { ws, school, learner } = useCampus();
  const role = ws.profile.activeRole;
  if (role === "platform") return <Tickets />;
  if (!school) return null;
  if (role === "parent" || role === "student") return <FamilyDaily learnerId={learner?.id ?? ""} />;
  return <OfficeDaily schoolId={school.id} />;
}

function OfficeDaily({ schoolId }: { schoolId: string }) {
  const { ws } = useCampus();
  const [home, setHome] = useState<Awaited<ReturnType<typeof dailyHome>> | null>(null);
  const [calls, setCalls] = useState<Awaited<ReturnType<typeof listAbsenceCalls>>>([]);
  const [usage, setUsage] = useState<Awaited<ReturnType<typeof schoolUsage>> | null>(null);
  const [code, setCode] = useState("");
  async function load() {
    const [day, voice, bill] = await Promise.all([
      dailyHome({ data: { schoolId } }),
      listAbsenceCalls({ data: { schoolId } }),
      schoolUsage({ data: { schoolId } }),
    ]);
    setHome(day);
    setCalls(voice);
    setUsage(bill);
  }
  useEffect(() => { void load().catch((error) => toast.error(error instanceof Error ? error.message : "Could not open the day.")); }, [schoolId]);
  if (!home) return <Waiting label="Reading today's record" />;
  return (
    <div>
      <PageTitle title="Day report" />
      <p className="mb-3 text-sm text-muted">The evening note is not sent by itself. Parent SMS and calls go only if this school turned them on. Aadhaar is not stored.</p>
      <Card>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-mint p-2"><p className="text-2xl leading-tight font-bold text-green tabular-nums">{home.presentCount}</p><p className="text-sm">Present</p></div>
          <div className="rounded-xl bg-red-tint p-2"><p className="text-2xl leading-tight font-bold text-berry tabular-nums">{home.absentCount}</p><p className="text-sm">Absent</p></div>
          <div className="rounded-xl bg-yellow-tint p-2"><p className="text-2xl leading-tight font-bold text-marigold tabular-nums">{home.feeCount}</p><p className="text-sm">Fees due</p></div>
        </div>
        <p className="mt-3 text-sm">Fees worth ₹{home.feeRupees.toLocaleString("en-IN")} are pending. Student records are {home.readiness}% complete: phone, date of birth, class, district and UDISE code.</p>
        {home.absent.length ? <p className="mt-2 text-sm"><strong>Absent:</strong> {home.absent.map((row) => `${row.name} (${row.classLabel})`).join(", ")}</p> : null}
        <Btn className="mt-2" kind="line" onClick={() => void navigator.clipboard.writeText(home.summary).then(() => toast.success("Evening note copied."))}>Copy evening note</Btn>
      </Card>
      {ws.profile.activeRole === "school" ? <div className="mt-3"><OfficeNotices schoolId={schoolId} /></div> : null}
      <Card className="mt-3">
        <h2 className="text-lg">Today's call and SMS bill</h2>
        <p className="mt-1 flex items-baseline justify-between gap-3">
          <span>{usage?.calls ?? 0} calls and {usage?.messages ?? 0} SMS</span>
          <strong className="text-2xl tabular-nums">₹{((usage?.amountPaise ?? 0) / 100).toFixed(2)}</strong>
        </p>
        <p className="text-sm text-muted">Rate ₹{((usage?.callPaise ?? 0) / 100).toFixed(2)} per accepted call, ₹{((usage?.messagePaise ?? 0) / 100).toFixed(2)} per accepted SMS. Failed sends are not billed. This screen does not take payment.</p>
        {ws.profile.activeRole === "school" ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn kind={usage?.callsEnabled ? "primary" : "line"} onClick={() => void saveSchoolNotify({ data: { schoolId, calls: !usage?.callsEnabled, messages: usage?.messagesEnabled ?? false } }).then(load)}>
              Calls {usage?.callsEnabled ? "on" : "off"}
            </Btn>
            <Btn kind={usage?.messagesEnabled ? "primary" : "line"} onClick={() => void saveSchoolNotify({ data: { schoolId, calls: usage?.callsEnabled ?? false, messages: !usage?.messagesEnabled } }).then(load)}>
              Messages {usage?.messagesEnabled ? "on" : "off"}
            </Btn>
            <Btn kind="line" onClick={() => void postBillNotice({ data: { schoolId } }).then((note) => toast.success(note.body)).catch((error) => toast.error(error instanceof Error ? error.message : "Could not post the bill"))}>Post bill in office notices</Btn>
          </div>
        ) : <p className="mt-2 text-sm text-muted">The school office turns this on. Teachers can see the bill.</p>}
      </Card>
      <Fold title="Absent parent calls">
        <p className="text-sm text-muted">Absent mark karne par Fast2SMS us number par aapki approved recording bajata hai. Bacche ka naam recording mein apne aap nahi bolta. Super admin is call ko band ya 30 din ke liye pause kar sakta hai.</p>
        {calls.map((row) => <p key={`${row.name}-${row.classLabel}`} className="text-sm">{row.classLabel} · {row.name} · {row.status}{row.phoneTail ? ` · ${row.phoneTail}` : ""}</p>)}
        {!calls.length ? <p className="text-sm text-muted">No call recorded today.</p> : null}
      </Fold>
      <Fold title="Birthdays this month">
        {home.birthdays.map((row) => <p key={`${row.name}-${row.day}`} className="text-sm">{row.day} · {row.name} · {row.classLabel}</p>)}
        {!home.birthdays.length ? <p className="text-sm text-muted">No saved date of birth falls in this month.</p> : null}
      </Fold>
      <Fold title="Substitute">
        <p className="text-sm">Away: {home.away.join(", ") || "nobody marked absent"}</p>
        <p className="text-sm">Can cover: {home.cover.join(", ") || "mark staff attendance on More first"}</p>
      </Fold>
      <Fold title="Gate pickup code">
        <form className="flex gap-2" onSubmit={(event) => {
          event.preventDefault();
          void verifyPickupCode({ data: { schoolId, code } }).then((result) => toast.success(`Code matches ${result.student}`)).catch((error) => toast.error(error instanceof Error ? error.message : "No match"));
        }}>
          <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" placeholder="4 digit code" className="min-h-11 flex-1 rounded-xl border border-line px-3" />
          <Btn>Check</Btn>
        </form>
      </Fold>
      <Fold title="PTM slots">
        {home.slots.map((slot) => <p key={slot.id} className="text-sm">{slot.day} {slot.label} · {slot.status} {slot.student}</p>)}
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void addPtmSlot({ data: { schoolId, day: String(form.get("day") ?? ""), label: String(form.get("label") ?? "") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not add."));
        }}>
          <input name="day" type="date" required aria-label="PTM day" className="min-h-11 rounded-xl border border-line px-3" />
          <input name="label" required placeholder="4:00 PM" className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>Open slot</Btn>
        </form>
      </Fold>
      <TicketForm />
    </div>
  );
}

function FamilyDaily({ learnerId }: { learnerId: string }) {
  const { ws } = useCampus();
  const [plan, setPlan] = useState<{ name: string; lines: string[] } | null>(null);
  const [slots, setSlots] = useState<{ id: string; day: string; label: string }[]>([]);
  const [code, setCode] = useState("");
  const points = ws.submissions.filter((row) => row.learnerId === learnerId && row.status === "accepted").length;
  useEffect(() => {
    void practicePlan().then(setPlan).catch(() => setPlan(null));
    void openSlots().then(setSlots).catch(() => setSlots([]));
  }, []);
  return (
    <div>
      <PageTitle title={ws.profile.activeRole === "parent" ? "Pickup and PTM" : "Practice and PTM"} />
      <Card>
        <h2 className="text-lg">Practice</h2>
        <p className="text-sm">{points} accepted homework. {points >= 5 ? "Badge: steady." : "Five accepted homework tasks make a badge."}</p>
        {plan?.lines.map((line) => <p key={line} className="mt-2 text-sm">{line}</p>)}
      </Card>
      {ws.profile.activeRole === "parent" ? (
        <Card className="mt-3">
          <h2 className="text-lg">Pickup code</h2>
          <p className="text-sm text-muted">Tell this code at the gate. It works for 2 hours and one use.</p>
          {code ? <p className="mt-2 text-[1.75rem] font-bold tabular-nums">{code}</p> : null}
          <Btn className="mt-2" onClick={() => void makePickupCode().then((result) => setCode(result.code)).catch((error) => toast.error(error instanceof Error ? error.message : "Could not make a code."))}>Make code</Btn>
        </Card>
      ) : null}
      <Card className="mt-3">
        <h2 className="text-lg">PTM</h2>
        {slots.map((slot) => (
          <div key={slot.id} className="mt-2 flex items-center gap-2 text-sm">
            <span>{slot.day} {slot.label}</span>
            {ws.profile.activeRole === "parent" ? <Btn kind="line" onClick={() => void bookPtm({ data: { slotId: slot.id } }).then(() => toast.success("Booked.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not book."))}>Book</Btn> : null}
          </div>
        ))}
        {!slots.length ? <p className="text-sm text-muted">No open slot.</p> : null}
      </Card>
      <TicketForm />
    </div>
  );
}

function TicketForm() {
  const [text, setText] = useState("");
  return (
    <Card className="mt-3">
      <h2 className="text-lg">Support</h2>
      <textarea value={text} onChange={(event) => setText(event.target.value)} className="mt-2 min-h-20 w-full rounded-xl border border-line px-3 py-2" placeholder="What is stuck?" />
      <Btn className="mt-2" onClick={() => void fileTicket({ data: { body: text } }).then(() => { setText(""); toast.success("Ticket sent to the platform owner."); }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not send."))}>Send ticket</Btn>
    </Card>
  );
}

function Tickets() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listTickets>>>([]);
  function load() {
    void listTickets().then(setRows).catch((error) => toast.error(error instanceof Error ? error.message : "No tickets"));
  }
  useEffect(() => { load(); }, []);
  return (
    <div>
      <PageTitle title="Support tickets" />
      {rows.map((row) => (
        <Card key={row.id} className="mb-2">
          <div className="flex items-center justify-between gap-3"><h2 className="text-base">{row.school}</h2><Badge tone={toneOf(row.status)}>{row.status}</Badge></div>
          <p className="my-2">{row.body}</p>
          {row.status === "open" ? <Btn kind="line" onClick={() => void closeTicket({ data: { ticketId: row.id } }).then(load)}>Close</Btn> : null}
        </Card>
      ))}
      {!rows.length ? <Empty>No school has asked for help yet.</Empty> : null}
    </div>
  );
}
