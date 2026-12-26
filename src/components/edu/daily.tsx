import { useEffect, useState } from "react";
import { addPtmSlot, bookPtm, dailyHome, fileTicket, listTickets, closeTicket, makePickupCode, openSlots, practicePlan, verifyPickupCode } from "@/lib/edubharat/daily-api";
import { listAbsenceCalls, saveSchoolNotify, schoolUsage } from "@/lib/edubharat/voice-api";
import { postBillNotice } from "@/lib/edubharat/advance-api";
import { Badge, Btn, Card, Empty, Fold, PageTitle, shortDay, toneOf, Waiting } from "./bits";
import { OfficeNotices } from "./office-notices";
import { useCampus } from "./provider";
import { toast, tr, trLine } from "./words";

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
  const hi = ws.profile.language === "hi";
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
  if (!home) return <Waiting label={tr("Reading today's record")} />;
  return (
    <div>
      <PageTitle title={tr("Day report")} />
      <p className="mb-3 text-sm text-muted">{tr("The evening note is not sent by itself. Parent SMS and calls go only if this school turned them on. Aadhaar is not stored.")}</p>
      <Card>
        <div className="grid auto-cols-fr grid-flow-col gap-2 text-center">
          <div className="rounded-xl bg-mint p-2"><p className="text-2xl leading-tight font-bold text-green tabular-nums">{home.presentCount}</p><p className="text-sm">{tr("Present")}</p></div>
          <div className="rounded-xl bg-red-tint p-2"><p className="text-2xl leading-tight font-bold text-berry tabular-nums">{home.absentCount}</p><p className="text-sm">{tr("Absent")}</p></div>
          {home.feeCount != null ? <div className="rounded-xl bg-yellow-tint p-2"><p className="text-2xl leading-tight font-bold text-marigold tabular-nums">{home.feeCount}</p><p className="text-sm">{tr("Fees due")}</p></div> : null}
        </div>
        <p className="mt-3 text-sm">{home.feeCount != null ? `${tr("Fees worth ₹{0} are pending.", home.feeRupees.toLocaleString("en-IN"))} ` : ""}{tr("Student records are {0}% complete: phone, date of birth, class, district and UDISE code.", home.readiness)}</p>
        {home.absent.length ? <p className="mt-2 text-sm"><strong>{tr("Absent:")}</strong> {home.absent.map((row) => `${row.name} (${row.classLabel})`).join(", ")}</p> : null}
        <Btn className="mt-2" kind="line" onClick={() => void navigator.clipboard.writeText(home.summary).then(() => toast.success("Evening note copied."))}>{tr("Copy evening note")}</Btn>
      </Card>
      {ws.profile.activeRole === "school" ? <div className="mt-3"><OfficeNotices schoolId={schoolId} /></div> : null}
      <Card className="mt-3">
        <h2 className="text-lg">{tr("Today's call and SMS bill")}</h2>
        <p className="mt-1 flex items-baseline justify-between gap-3">
          <span>{tr("{0} calls and {1} SMS", usage?.calls ?? 0, usage?.messages ?? 0)}{usage?.whatsapp ? `, WhatsApp ${usage.whatsapp}` : ""}</span>
          <strong className="text-2xl tabular-nums">₹{((usage?.amountPaise ?? 0) / 100).toFixed(2)}</strong>
        </p>
        <p className="text-sm text-muted">{tr("Rate ₹{0} per accepted call, ₹{1} per accepted SMS. Failed sends are not billed. This screen does not take payment.", ((usage?.callPaise ?? 0) / 100).toFixed(2), ((usage?.messagePaise ?? 0) / 100).toFixed(2))}</p>
        {ws.profile.activeRole === "school" ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn kind={usage?.callsEnabled ? "primary" : "line"} onClick={() => void saveSchoolNotify({ data: { schoolId, calls: !usage?.callsEnabled, messages: usage?.messagesEnabled ?? false } }).then(load)}>{tr("Calls {0}", usage?.callsEnabled ? tr("on") : tr("off"))}</Btn>
            <Btn kind={usage?.messagesEnabled ? "primary" : "line"} onClick={() => void saveSchoolNotify({ data: { schoolId, calls: usage?.callsEnabled ?? false, messages: !usage?.messagesEnabled } }).then(load)}>{tr("Messages {0}", usage?.messagesEnabled ? tr("on") : tr("off"))}</Btn>
            <Btn kind="line" onClick={() => void postBillNotice({ data: { schoolId } }).then((note) => toast.success(note.body)).catch((error) => toast.error(error instanceof Error ? error.message : "Could not post the bill"))}>{tr("Post bill in office notices")}</Btn>
          </div>
        ) : <p className="mt-2 text-sm text-muted">{tr("The school office turns this on. Teachers can see the bill.")}</p>}
      </Card>
      <Fold title={tr("Absent parent calls")}>
        <p className="text-sm text-muted">{tr("When a child is marked absent, Fast2SMS plays your approved recording to that number. The recording does not say the child's name. Edu Bharat can switch these calls off or pause them for 30 days.")}</p>
        {calls.map((row) => <p key={`${row.name}-${row.classLabel}`} className="text-sm">{row.classLabel} · {row.name} · {row.status}{row.phoneTail ? ` · ${row.phoneTail}` : ""}</p>)}
        {!calls.length ? <p className="text-sm text-muted">{tr("No call recorded today.")}</p> : null}
      </Fold>
      <Fold title={tr("Birthdays this month")}>
        {home.birthdays.map((row) => <p key={`${row.name}-${row.day}`} className="text-sm">{row.day} · {row.name} · {row.classLabel}</p>)}
        {!home.birthdays.length ? <p className="text-sm text-muted">{tr("No saved date of birth falls in this month.")}</p> : null}
      </Fold>
      <Fold title={tr("Substitute")}>
        <p className="text-sm">{tr("Away: {0}", home.away.join(", ") || tr("nobody marked absent"))}</p>
        <p className="text-sm">{tr("Can cover: {0}", home.cover.join(", ") || tr("mark staff attendance on More first"))}</p>
      </Fold>
      <Fold title={tr("Gate pickup code")}>
        <form className="flex gap-2" onSubmit={(event) => {
          event.preventDefault();
          void verifyPickupCode({ data: { schoolId, code } }).then((result) => toast.success(`Code matches ${result.student}`)).catch((error) => toast.error(error instanceof Error ? error.message : "No match"));
        }}>
          <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" placeholder={tr("4 digit code")} className="min-h-11 flex-1 rounded-xl border border-line px-3" />
          <Btn>{tr("Check")}</Btn>
        </form>
      </Fold>
      <Fold title={tr("PTM slots")}>
        {home.slots.map((slot) => <p key={slot.id} className="text-sm">{shortDay(slot.day, hi)}, {slot.label}. {tr(slot.status)} {slot.student}</p>)}
        <form className="mt-2 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void addPtmSlot({ data: { schoolId, day: String(form.get("day") ?? ""), label: String(form.get("label") ?? "") } }).then(load).catch((error) => toast.error(error instanceof Error ? error.message : "Could not add."));
        }}>
          <input name="day" type="date" required aria-label={tr("PTM day")} className="min-h-11 rounded-xl border border-line px-3" />
          <input name="label" required placeholder={tr("4:00 PM")} className="min-h-11 rounded-xl border border-line px-3" />
          <Btn>{tr("Open slot")}</Btn>
        </form>
      </Fold>
      <TicketForm />
    </div>
  );
}

function FamilyDaily({ learnerId }: { learnerId: string }) {
  const { ws } = useCampus();
  const hi = ws.profile.language === "hi";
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
      <PageTitle title={ws.profile.activeRole === "parent" ? tr("Pickup and PTM") : tr("Practice and PTM")} />
      <Card>
        <h2 className="text-lg">{tr("Practice")}</h2>
        <p className="text-sm">{tr("{0} accepted homework. {1}", points, points >= 5 ? tr("Badge: steady.") : tr("Five accepted homework tasks make a badge."))}</p>
        {plan?.lines.map((line) => <p key={line} className="mt-2 text-sm">{trLine(line)}</p>)}
      </Card>
      {ws.profile.activeRole === "parent" ? (
        <Card className="mt-3">
          <h2 className="text-lg">{tr("Pickup code")}</h2>
          <p className="text-sm text-muted">{tr("Tell this code at the gate. It works for 2 hours and one use.")}</p>
          {code ? <p className="mt-2 text-[1.75rem] font-bold tabular-nums">{code}</p> : null}
          <Btn className="mt-2" onClick={() => void makePickupCode().then((result) => setCode(result.code)).catch((error) => toast.error(error instanceof Error ? error.message : "Could not make a code."))}>{tr("Make code")}</Btn>
        </Card>
      ) : null}
      <Card className="mt-3">
        <h2 className="text-lg">{tr("PTM")}</h2>
        {slots.map((slot) => (
          <div key={slot.id} className="mt-2 flex items-center gap-2 text-sm">
            <span>{shortDay(slot.day, hi)}, {slot.label}</span>
            {ws.profile.activeRole === "parent" ? <Btn kind="line" onClick={() => void bookPtm({ data: { slotId: slot.id } }).then(() => toast.success("Booked.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not book."))}>{tr("Book")}</Btn> : null}
          </div>
        ))}
        {!slots.length ? <p className="text-sm text-muted">{tr("No open slot.")}</p> : null}
      </Card>
      <TicketForm />
    </div>
  );
}

function TicketForm() {
  const [text, setText] = useState("");
  return (
    <Card className="mt-3">
      <h2 className="text-lg">{tr("Support")}</h2>
      <textarea value={text} onChange={(event) => setText(event.target.value)} className="mt-2 min-h-20 w-full rounded-xl border border-line px-3 py-2" placeholder={tr("What is stuck?")} />
      <Btn className="mt-2" onClick={() => void fileTicket({ data: { body: text } }).then(() => { setText(""); toast.success("Ticket sent to the platform owner."); }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not send."))}>{tr("Send ticket")}</Btn>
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
      <PageTitle title={tr("Support tickets")} />
      {rows.map((row) => (
        <Card key={row.id} className="mb-2">
          <div className="flex items-center justify-between gap-3"><h2 className="text-base">{row.school}</h2><Badge tone={toneOf(row.status)}>{row.status}</Badge></div>
          <p className="my-2">{row.body}</p>
          {row.status === "open" ? <Btn kind="line" onClick={() => void closeTicket({ data: { ticketId: row.id } }).then(load)}>{tr("Close")}</Btn> : null}
        </Card>
      ))}
      {!rows.length ? <Empty>{tr("No school has asked for help yet.")}</Empty> : null}
    </div>
  );
}
