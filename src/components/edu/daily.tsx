import { useEffect, useState } from "react";
import { toast } from "sonner";
import { addPtmSlot, bookPtm, dailyHome, fileTicket, listTickets, closeTicket, makePickupCode, openSlots, practicePlan, verifyPickupCode } from "@/lib/edubharat/daily-api";
import { listAbsenceCalls, saveSchoolNotify, schoolUsage } from "@/lib/edubharat/voice-api";
import { postBillNotice } from "@/lib/edubharat/advance-api";
import { Btn, Card, PageTitle } from "./bits";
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
  if (!home) return <p className="text-sm text-muted">Reading today's record…</p>;
  return (
    <div>
      <PageTitle title="Today" />
      <p className="mb-3 text-sm text-muted">The evening note is not sent by itself. Parent SMS and calls go only if this school turned them on. Aadhaar is not stored.</p>
      <Card>
        <p className="text-sm">Present {home.presentCount} · Absent {home.absentCount}</p>
        <p className="text-sm">Pending fees {home.feeCount} invoices · ₹{home.feeRupees}</p>
        <p className="text-sm">Data readiness {home.readiness}%. Phone, date of birth, class, district, and UDISE code. Not Aadhaar.</p>
        {home.absent.map((row) => <p key={`${row.name}-${row.classLabel}`} className="text-sm">{row.classLabel} · {row.name}</p>)}
        <Btn className="mt-2" kind="line" onClick={() => void navigator.clipboard.writeText(home.summary).then(() => toast.success("Evening note copied."))}>Copy evening note</Btn>
      </Card>
      {ws.profile.activeRole === "school" ? <div className="mt-3"><OfficeNotices schoolId={schoolId} /></div> : null}
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Today's call and SMS bill</h2>
        <p className="text-sm">Calls {usage?.calls ?? 0} · SMS {usage?.messages ?? 0} · ₹{((usage?.amountPaise ?? 0) / 100).toFixed(2)}</p>
        <p className="text-sm text-muted">Rate ₹{((usage?.callPaise ?? 0) / 100).toFixed(2)} per accepted call, ₹{((usage?.messagePaise ?? 0) / 100).toFixed(2)} per accepted SMS. Failed sends are not billed. This screen does not take payment.</p>
        {ws.profile.activeRole === "school" ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn kind={usage?.callsEnabled ? "primary" : "line"} onClick={() => void saveSchoolNotify({ data: { schoolId, calls: !usage?.callsEnabled, messages: usage?.messagesEnabled ?? false } }).then(load)}>
              Calls {usage?.callsEnabled ? "on" : "off"}
            </Btn>
            <Btn kind={usage?.messagesEnabled ? "primary" : "line"} onClick={() => void saveSchoolNotify({ data: { schoolId, calls: usage?.callsEnabled ?? false, messages: !usage?.messagesEnabled } }).then(load)}>
              Messages {usage?.messagesEnabled ? "on" : "off"}
            </Btn>
            {ws.profile.activeRole === "school" ? <Btn kind="line" onClick={() => void postBillNotice({ data: { schoolId } }).then((note) => toast.success(note.body)).catch((error) => toast.error(error instanceof Error ? error.message : "Could not post the bill"))}>Post bill in office notices</Btn> : null}
          </div>
        ) : <p className="mt-2 text-sm text-muted">The school office turns this on. Teachers can see the bill.</p>}
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Absent parent calls</h2>
        <p className="text-sm text-muted">Absent mark karne par Fast2SMS us number par aapki approved recording bajata hai. Bacche ka naam recording mein apne aap nahi bolta. Super admin is call ko band ya 30 din ke liye pause kar sakta hai.</p>
        {calls.map((row) => <p key={`${row.name}-${row.classLabel}`} className="text-sm">{row.classLabel} · {row.name} · {row.status}{row.phoneTail ? ` · ${row.phoneTail}` : ""}</p>)}
        {!calls.length ? <p className="text-sm text-muted">No call recorded today.</p> : null}
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Birthdays this month</h2>
        {home.birthdays.map((row) => <p key={`${row.name}-${row.day}`} className="text-sm">{row.day} · {row.name} · {row.classLabel}</p>)}
        {!home.birthdays.length ? <p className="text-sm text-muted">No saved date of birth falls in this month.</p> : null}
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Substitute</h2>
        <p className="text-sm">Away: {home.away.join(", ") || "nobody marked absent"}</p>
        <p className="text-sm">Can cover: {home.cover.join(", ") || "mark staff attendance on More first"}</p>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Gate pickup code</h2>
        <form className="flex gap-2" onSubmit={(event) => {
          event.preventDefault();
          void verifyPickupCode({ data: { schoolId, code } }).then((result) => toast.success(`Code matches ${result.student}`)).catch((error) => toast.error(error instanceof Error ? error.message : "No match"));
        }}>
          <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" placeholder="4 digit code" className="min-h-11 flex-1 rounded-2xl border border-line px-3" />
          <Btn>Check</Btn>
        </form>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">PTM slots</h2>
        {home.slots.map((slot) => <p key={slot.id} className="text-sm">{slot.day} {slot.label} · {slot.status} {slot.student}</p>)}
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void addPtmSlot({ data: { schoolId, day: String(form.get("day") ?? ""), label: String(form.get("label") ?? "") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not add."));
        }}>
          <input name="day" type="date" required aria-label="PTM day" className="min-h-11 rounded-2xl border border-line px-3" />
          <input name="label" required placeholder="4:00 PM" className="min-h-11 rounded-2xl border border-line px-3" />
          <Btn>Open slot</Btn>
        </form>
      </Card>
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
      <PageTitle title="Today" />
      <Card>
        <h2 className="font-display text-2xl">Practice</h2>
        <p className="text-sm">{points} accepted homework. {points >= 5 ? "Badge: steady." : "Five accepted homework tasks make a badge."}</p>
        {plan?.lines.map((line) => <p key={line} className="mt-2 text-sm">{line}</p>)}
      </Card>
      {ws.profile.activeRole === "parent" ? (
        <Card className="mt-3">
          <h2 className="font-display text-2xl">Pickup code</h2>
          <p className="text-sm text-muted">Tell this code at the gate. It works for 2 hours and one use.</p>
          {code ? <p className="mt-2 font-display text-4xl tabular-nums">{code}</p> : null}
          <Btn className="mt-2" onClick={() => void makePickupCode().then((result) => setCode(result.code)).catch((error) => toast.error(error instanceof Error ? error.message : "Could not make a code."))}>Make code</Btn>
        </Card>
      ) : null}
      <Card className="mt-3">
        <h2 className="font-display text-2xl">PTM</h2>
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
      <h2 className="font-display text-2xl">Support</h2>
      <textarea value={text} onChange={(event) => setText(event.target.value)} className="mt-2 min-h-20 w-full rounded-2xl border border-line px-3 py-2" placeholder="What is stuck?" />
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
          <p className="text-sm">{row.school} · {row.status}</p>
          <p className="text-sm">{row.body}</p>
          {row.status === "open" ? <Btn kind="line" onClick={() => void closeTicket({ data: { ticketId: row.id } }).then(load)}>Close</Btn> : null}
        </Card>
      ))}
      {!rows.length ? <p className="text-sm text-muted">No ticket yet.</p> : null}
    </div>
  );
}
