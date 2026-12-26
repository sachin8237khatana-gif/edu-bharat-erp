import { useQueryClient } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { useState } from "react";
import { markStaffDay } from "@/lib/edubharat/advanced-api";
import { decideStaffLeave, giveLeave, makeSlips, paySlip, resetStaff, saveStaff, staffDesk, staffLeft } from "@/lib/edubharat/erp-api";
import { whatsAppLink } from "@/lib/edubharat/office";
import { formatOrgCode } from "@/lib/edubharat/org-code";
import { classSort } from "@/lib/edubharat/power";
import { Badge, Btn, Card, Check, Empty, Field, Fold, Monogram, PageTitle, Pick, rupees, shortDay, Stat, Tabs, toneOf, Waiting } from "./bits";
import { useCampus } from "./provider";
import { Sheet } from "./sheet";
import { useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

type Desk = Awaited<ReturnType<typeof staffDesk>>;
type Person = Desk["staff"][number];
type Issued = { name: string; loginId: string; password: string };

export function StaffDesk() {
  const { ws, school } = useCampus();
  const { t } = useT();
  const schoolId = school?.id ?? "";
  const [tab, setTab] = useState("people");
  const [month, setMonth] = useState(ws.today.slice(0, 7));
  const [edit, setEdit] = useState<Person | "new" | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const qc = useQueryClient();
  const { data, error, reload } = useLoad(`${schoolId}-${month}`, () => staffDesk({ data: { schoolId, month } }), "staffDesk");
  const refresh = async () => { await reload(); await qc.invalidateQueries({ queryKey: ["ws"] }); };
  const waiting = data?.leaves.filter((row) => row.status === "pending").length ?? 0;
  return (
    <div>
      <PageTitle title={t("Staff and salary", "स्टाफ़ और वेतन")} />
      <Tabs items={[["people", t("Staff", "स्टाफ़")], ["pay", t("Salary", "वेतन")], ["leave", `${t("Leave", "छुट्टी")}${waiting ? ` (${waiting})` : ""}`]]} value={tab} onChange={setTab} />
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening the staff list")} /> : tab === "people" ? (
        <People rows={data.staff.filter((row) => !row.left)} onEdit={setEdit} onChanged={refresh} />
      ) : tab === "pay" ? <Pay key={month} data={data} month={month} setMonth={setMonth} onChanged={refresh} /> : <Leaves data={data} onChanged={refresh} />}
      <Sheet open={Boolean(edit)} onOpenChange={(open) => { if (!open) setEdit(null); }} title={edit === "new" ? t("Add a staff member", "नया स्टाफ़ जोड़ें") : edit ? edit.name : ""}>
        {edit ? <StaffForm person={edit === "new" ? null : edit} onIssued={setIssued} onDone={async () => { setEdit(null); await refresh(); }} /> : null}
      </Sheet>
      <Sheet open={Boolean(issued)} onOpenChange={(open) => { if (!open) setIssued(null); }} title={t("New login", "नया लॉगिन")}>
        {issued ? <LoginSlip issued={issued} /> : null}
      </Sheet>
    </div>
  );
}

function LoginSlip({ issued }: { issued: Issued }) {
  const { school } = useCampus();
  const { t } = useT();
  const org = formatOrgCode(school?.orgCode ?? "");
  const words = `${school?.name}\nOrganization ID: ${org}\nID: ${issued.loginId}\nPassword: ${issued.password}\n${window.location.origin}/login`;
  return (
    <div className="grid gap-3">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-card bg-surface p-4 shadow-lift">
        <dt className="text-muted">{t("Name", "नाम")}</dt><dd className="font-semibold">{issued.name}</dd>
        <dt className="text-muted">{t("Organization ID", "ऑर्ग. आईडी")}</dt><dd className="font-semibold select-all">{org}</dd>
        <dt className="text-muted">{t("Login ID", "लॉगिन आईडी")}</dt><dd className="font-semibold select-all">{issued.loginId}</dd>
        <dt className="text-muted">{t("Password", "पासवर्ड")}</dt><dd className="text-lg font-bold select-all">{issued.password}</dd>
      </dl>
      <p className="text-sm text-muted">{t("Shown only now. They set their own password after signing in.", "यह अभी ही दिखेगा। लॉगिन के बाद वे अपना पासवर्ड बनाएँगे।")}</p>
      <a className="flex min-h-12 items-center justify-center rounded-xl bg-green font-semibold text-green-ink" href={`https://wa.me/?text=${encodeURIComponent(words)}`} target="_blank" rel="noreferrer">{t("Share on WhatsApp", "व्हाट्सऐप पर भेजें")}</a>
    </div>
  );
}

function People({ rows, onEdit, onChanged }: { rows: Person[]; onEdit: (person: Person | "new") => void; onChanged: () => Promise<void> }) {
  const { school } = useCampus();
  const { t } = useT();
  const { busy, run } = useBusy();
  const mark = (person: Person, status: "present" | "absent") => void run(async () => { await markStaffDay({ data: { schoolId: school!.id, staffId: person.id, status } }); await onChanged(); });
  return (
    <>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label={t("On the staff", "कुल स्टाफ़")} value={rows.length} />
        <Stat label={t("Present today", "आज आए")} value={rows.filter((row) => row.today === "present").length} tone="green" />
        <Stat label={t("Absent today", "आज नहीं आए")} value={rows.filter((row) => row.today === "absent").length} tone="red" />
      </div>
      <Btn className="mb-3 w-full" onClick={() => onEdit("new")}>{t("Add a staff member", "नया स्टाफ़ जोड़ें")}</Btn>
      <div className="overflow-hidden rounded-card bg-surface shadow-lift">
        {rows.map((person) => (
          <div key={person.id} className="border-b border-line px-4 py-3 last:border-0">
            <div className="flex items-center gap-3">
              <Monogram name={person.name} />
              <button type="button" onClick={() => onEdit(person)} className="min-h-11 min-w-0 flex-1 text-left">
                <span className="block leading-tight font-semibold">{person.name}</span>
                <span className="block text-sm text-muted">{tr(person.role)}{person.subjects ? `, ${person.subjects.split(",").map((item) => tr(item.trim())).join(", ")}` : ""}{person.loginId ? `, ${person.loginId}` : ""}</span>
              </button>
              {person.phone ? <a href={`tel:${person.phone}`} aria-label={t(`Call ${person.name}`, `${person.name} को फ़ोन करें`)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-mint text-green"><Phone aria-hidden className="h-5 w-5" /></a> : null}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(["present", "absent"] as const).map((status) => <button key={status} type="button" disabled={busy} aria-pressed={person.today === status} aria-label={`${person.name}: ${tr(status)}`} onClick={() => mark(person, status)} className={`min-h-11 rounded-xl border text-sm font-semibold ${person.today === status ? (status === "present" ? "border-green bg-mint text-green" : "border-berry bg-red-tint text-berry") : "border-line text-muted"}`}>{status === "present" ? t("Present", "उपस्थित") : t("Absent", "अनुपस्थित")}</button>)}
              <button type="button" onClick={() => onEdit(person)} className="min-h-11 rounded-xl border border-line text-sm font-semibold">{t("Edit", "बदलें")}</button>
            </div>
          </div>
        ))}
        {!rows.length ? <p className="p-4 text-sm text-muted">{t("Nobody is on the staff list yet.", "स्टाफ़ सूची अभी ख़ाली है।")}</p> : null}
      </div>
    </>
  );
}

function StaffForm({ person, onIssued, onDone }: { person: Person | null; onIssued: (issued: Issued) => void; onDone: () => Promise<void> }) {
  const { ws, school, save } = useCampus();
  const { t } = useT();
  const schoolId = school!.id;
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const [kind, setKind] = useState("teacher");
  const [form, setForm] = useState({ name: person?.name ?? "", role: person?.role ?? "Teacher", subjects: person?.subjects ?? "", phone: person?.phone ?? "", joined: person?.joined ?? "", monthly: person?.monthlyPaise ? String(person.monthlyPaise / 100) : "" });
  const [classes, setClasses] = useState<string[]>(person && person.classes !== "*" ? person.classes.split(",") : []);
  const [every, setEvery] = useState(!person || person.classes === "*");
  const { busy, run } = useBusy();
  const teaches = person ? Boolean(person.loginId) && person.role !== "Driver" : kind === "teacher";
  const set = (next: Partial<typeof form>) => setForm({ ...form, ...next });
  async function submit() {
    if (!every && teaches && !classes.length) throw new Error(t("Choose at least one class.", "कम से कम एक कक्षा चुनें।"));
    const picked = every ? [] : classes;
    if (!person && kind === "teacher") {
      const made = await save({ type: "staff.add", schoolId, name: form.name.trim(), roleTitle: form.role.trim() || "Teacher", subjects: form.subjects.trim() || "All subjects", assignedClasses: picked.join(",") || "*" });
      if (!made?.teacherCode || !made.tempPassword) return;
      onIssued({ name: form.name, loginId: made.teacherCode, password: made.tempPassword });
      const list = await staffDesk({ data: { schoolId, month: ws.today.slice(0, 7) } });
      const fresh = list.staff.find((row) => row.loginId === made.teacherCode);
      if (fresh) await saveStaff({ data: { schoolId, staffId: fresh.id, name: form.name, role: form.role, subjects: form.subjects, classes: picked, phone: form.phone, joined: form.joined, monthly: Number(form.monthly) || 0 } });
    } else await saveStaff({ data: { schoolId, staffId: person?.id ?? "", name: form.name, role: form.role, subjects: form.subjects, classes: picked, phone: form.phone, joined: form.joined, monthly: Number(form.monthly) || 0 } });
    toast.success(t("Saved.", "सहेजा गया।"));
    await onDone();
  }
  return (
    <div className="grid gap-3">
      {!person ? <Pick label={t("Who is this", "कौन है")} items={[["teacher", t("Teacher, with a login", "शिक्षक, लॉगिन के साथ")], ["other", t("Other staff, no login", "अन्य स्टाफ़, बिना लॉगिन")]]} value={kind} onChange={(next) => { setKind(next); set({ role: next === "teacher" ? "Teacher" : "Clerk" }); }} /> : null}
      <div className="grid grid-cols-2 gap-2">
        <Field label={t("Name", "नाम")} value={form.name} onChange={(event) => set({ name: event.target.value })} />
        <Field label={t("Post", "पद")} disabled={person?.role === "Driver"} value={form.role} onChange={(event) => set({ role: event.target.value })} />
        <Field label={t("Mobile", "मोबाइल")} inputMode="tel" value={form.phone} onChange={(event) => set({ phone: event.target.value })} />
        <Field label={t("Joined on", "कब जुड़े")} type="date" value={form.joined} onChange={(event) => set({ joined: event.target.value })} />
        <Field label={t("Monthly salary, rupees", "महीने का वेतन, रुपये")} inputMode="numeric" value={form.monthly} onChange={(event) => set({ monthly: event.target.value })} />
        {teaches ? <Field label={t("Subjects", "विषय")} value={form.subjects} placeholder={t("Maths, Science", "गणित, विज्ञान")} onChange={(event) => set({ subjects: event.target.value })} /> : null}
      </div>
      {teaches ? (
        <fieldset>
          <legend className="text-sm text-muted">{t("Classes this teacher can open", "यह शिक्षक कौन सी कक्षाएँ खोल सकता है")}</legend>
          <Check label={t("Every class", "सभी कक्षाएँ")} on={every} onChange={setEvery} />
          {!every ? <div className="grid grid-cols-3 gap-x-2">{labels.map((label) => <Check key={label} label={`${t("Class", "कक्षा")} ${label}`} on={classes.includes(label)} onChange={(on) => setClasses(on ? [...classes, label] : classes.filter((item) => item !== label))} />)}</div> : null}
        </fieldset>
      ) : null}
      <Btn disabled={busy || form.name.trim().length < 2} onClick={() => void run(submit)}>{person ? t("Save changes", "बदलाव सहेजें") : kind === "teacher" ? t("Add and make a login", "जोड़ें और लॉगिन बनाएँ") : t("Add to staff", "स्टाफ़ में जोड़ें")}</Btn>
      {person?.loginId ? <Btn kind="line" disabled={busy} onClick={() => { if (window.confirm(t(`Give ${person.name} a new password? The old one stops at once.`, `${person.name} को नया पासवर्ड दें? पुराना तुरंत बंद होगा।`))) void run(async () => { onIssued(await resetStaff({ data: { schoolId, staffId: person.id } })); await onDone(); }); }}>{t("Forgot password: give a new one", "पासवर्ड भूल गए: नया दें")}</Btn> : null}
      {person ? <Btn kind="ghost" className="text-berry!" disabled={busy} onClick={() => { if (window.confirm(t(`Has ${person.name} left the school? Their login closes now. Old records stay.`, `क्या ${person.name} ने स्कूल छोड़ दिया? लॉगिन अभी बंद होगा। पुराने रिकॉर्ड रहेंगे।`))) void run(async () => { await staffLeft({ data: { schoolId, staffId: person.id } }); await onDone(); }); }}>{t("This person has left", "स्कूल छोड़ दिया")}</Btn> : null}
    </div>
  );
}

function Pay({ data, month, setMonth, onChanged }: { data: Desk; month: string; setMonth: (month: string) => void; onChanged: () => Promise<void> }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school!.id;
  const [method, setMethod] = useState("Bank");
  const [cuts, setCuts] = useState<Record<string, { cut: string; note: string }>>({});
  const [slip, setSlip] = useState<Person | null>(null);
  const { busy, run } = useBusy();
  const rows = data.staff.filter((row) => row.monthlyPaise > 0 || row.slip);
  const without = data.staff.filter((row) => !row.monthlyPaise && !row.slip && !row.left);
  const open = rows.filter((row) => row.slip?.status !== "paid" && row.monthlyPaise > 0);
  const cutOf = (row: Person) => cuts[row.id] ?? (row.slip ? { cut: String((row.slip.grossPaise - row.slip.netPaise) / 100), note: row.slip.note } : { cut: String(Math.round((row.monthlyPaise / 100 / 30) * row.unpaid)), note: row.unpaid ? t(`${row.unpaid} ${row.unpaid === 1 ? "day" : "days"} absent without leave`, `${row.unpaid} दिन बिना छुट्टी अनुपस्थित`) : "" });
  const name = new Date(`${month}-01T00:00:00`).toLocaleDateString(hi ? "hi-IN" : "en-IN", { month: "long", year: "numeric" });
  return (
    <>
      <Field label={t("Month", "महीना")} type="month" value={month} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }} />
      <div className="my-3 grid grid-cols-2 gap-2">
        <Stat label={t("Paid", "दिया")} value={rupees(rows.reduce((sum, row) => sum + (row.slip?.status === "paid" ? row.slip.netPaise : 0), 0))} tone="green" />
        <Stat label={t("Still to pay", "देना बाक़ी")} value={rupees(open.reduce((sum, row) => sum + Math.max(0, row.monthlyPaise - Math.round(Number(cutOf(row).cut || 0) * 100)), 0))} tone="yellow" />
      </div>
      <p className="mb-3 text-sm text-muted">{t("The suggested cut is one thirtieth of the salary for each day marked absent without approved leave. You can change it. The app records pay; it does not send money.", "सुझाई कटौती: बिना मंज़ूर छुट्टी हर अनुपस्थित दिन पर वेतन का तीसवाँ हिस्सा। आप बदल सकते हैं। ऐप पैसा नहीं भेजता, सिर्फ़ हिसाब रखता है।")}</p>
      {open.length ? <div className="mb-3"><Pick label={t("Paid by", "कैसे दिया")} items={[["Bank", t("Bank", "बैंक")], ["Cash", t("Cash", "नकद")], ["UPI", tr("UPI")], ["Cheque", t("Cheque", "चेक")]]} value={method} onChange={setMethod} /></div> : null}
      {rows.map((row) => {
        const cut = cutOf(row);
        const paid = row.slip?.status === "paid";
        const net = paid ? row.slip!.netPaise : Math.max(0, row.monthlyPaise - Math.round(Number(cut.cut || 0) * 100));
        return (
          <Card key={row.id} className="mb-2">
            <div className="flex items-start justify-between gap-3">
              <div><p className="leading-tight font-semibold">{row.name}</p><p className="text-sm text-muted">{tr(row.role)}. {t(`Came ${row.came}, absent ${row.away}`, `आए ${row.came}, अनुपस्थित ${row.away}`)}</p></div>
              <div className="text-right"><p className="text-lg font-bold tabular-nums">{rupees(net)}</p>{paid ? <Badge tone="green">{t("Paid", "दिया")} {shortDay(row.slip!.paidOn, hi)}</Badge> : null}</div>
            </div>
            {!paid ? (
              <div className="mt-2 grid grid-cols-[6rem_1fr] gap-2">
                <Field label={t("Cut, rupees", "कटौती")} aria-label={`${row.name}: ${t("cut in rupees", "कटौती रुपये")}`} inputMode="numeric" value={cut.cut} onChange={(event) => setCuts({ ...cuts, [row.id]: { ...cut, cut: event.target.value } })} />
                <Field label={t("Reason", "कारण")} value={cut.note} onChange={(event) => setCuts({ ...cuts, [row.id]: { ...cut, note: event.target.value } })} />
              </div>
            ) : null}
            <div className="mt-2 flex gap-2">
              {!paid ? <Btn disabled={busy} onClick={() => void run(async () => {
                await makeSlips({ data: { schoolId, month, rows: [{ staffId: row.id, cut: Number(cut.cut) || 0, note: cut.note }] } });
                const fresh = (await staffDesk({ data: { schoolId, month } })).staff.find((item) => item.id === row.id)?.slip;
                if (!fresh) throw new Error(t("The slip was not made. Try again.", "पर्ची नहीं बनी। फिर कोशिश करें।"));
                await paySlip({ data: { schoolId, slipId: fresh.id, method } });
                toast.success(t(`${row.name}: marked paid.`, `${row.name}: वेतन दर्ज हुआ।`));
                await onChanged();
              })}>{t("Mark paid", "दे दिया")}</Btn> : <Btn kind="line" onClick={() => setSlip(row)}>{t("Salary slip", "वेतन पर्ची")}</Btn>}
            </div>
          </Card>
        );
      })}
      {!rows.length ? <Empty>{t("Write each person's monthly salary under Staff, Edit. Then this list fills itself.", "स्टाफ़ में बदलें दबाकर हर एक का वेतन लिखें। फिर यह सूची अपने आप भरेगी।")}</Empty> : null}
      {rows.length && without.length ? <p className="mt-2 text-sm text-muted">{t("No salary written for:", "इनका वेतन नहीं लिखा:")} {without.map((row) => row.name).join(", ")}</p> : null}
      <Sheet open={Boolean(slip)} onOpenChange={(next) => { if (!next) setSlip(null); }} title={t("Salary slip", "वेतन पर्ची")}>
        {slip?.slip ? (
          <div className="grid gap-3">
            <article className="rounded-card border border-line bg-white p-4 text-[#17224d]">
              <h2 className="text-center text-lg">{school!.name}</h2>
              <p className="text-center">{t("Salary slip", "वेतन पर्ची")}, {name}</p>
              <dl className="mt-3 grid grid-cols-2 gap-y-2">
                <dt>{t("Name", "नाम")}</dt><dd className="text-right font-semibold">{slip.name}</dd>
                <dt>{t("Post", "पद")}</dt><dd className="text-right">{tr(slip.role)}</dd>
                <dt>{t("Monthly salary", "महीने का वेतन")}</dt><dd className="text-right tabular-nums">{rupees(slip.slip.grossPaise)}</dd>
                <dt>{t("Cut", "कटौती")}{slip.slip.note ? <span className="block text-sm">{slip.slip.note}</span> : null}</dt><dd className="text-right tabular-nums">{rupees(slip.slip.grossPaise - slip.slip.netPaise)}</dd>
                <dt className="border-t pt-2 font-bold">{t("Paid", "मिला")}</dt><dd className="border-t pt-2 text-right text-lg font-bold tabular-nums">{rupees(slip.slip.netPaise)}</dd>
                <dt>{t("Date", "तारीख़")}</dt><dd className="text-right">{shortDay(slip.slip.paidOn, hi)}, {slip.slip.method}</dd>
              </dl>
            </article>
            {whatsAppLink(slip.phone, "x") ? <a className="flex min-h-12 items-center justify-center rounded-xl bg-green font-semibold text-green-ink" target="_blank" rel="noreferrer" href={whatsAppLink(slip.phone, `${school!.name}\n${name}\n${slip.name}: ${rupees(slip.slip.netPaise)} (${slip.slip.method}, ${slip.slip.paidOn})`)!}>{t("Send on WhatsApp", "व्हाट्सऐप पर भेजें")}</a> : null}
            <Btn kind="line" onClick={() => window.print()}>{t("Print", "प्रिंट")}</Btn>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

function Leaves({ data, onChanged }: { data: Desk; onChanged: () => Promise<void> }) {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school!.id;
  const staff = data.staff.filter((row) => !row.left);
  const [form, setForm] = useState({ staffId: "", from: ws.today, to: ws.today, reason: "" });
  const { busy, run } = useBusy();
  const decide = (leaveId: string, yes: boolean) => void run(async () => { await decideStaffLeave({ data: { schoolId, leaveId, yes } }); await onChanged(); });
  return (
    <>
      {data.leaves.map((row) => (
        <Card key={row.id} className="mb-2">
          <div className="flex items-start justify-between gap-3">
            <div><p className="leading-tight font-semibold">{row.name}</p><p className="text-sm text-muted">{shortDay(row.from, hi)}{row.to !== row.from ? ` – ${shortDay(row.to, hi)}` : ""}. {row.reason}</p></div>
            <Badge tone={toneOf(row.status)}>{row.status === "approved" ? t("Approved", "मंज़ूर") : row.status === "rejected" ? t("Not approved", "नामंज़ूर") : t("Waiting", "इंतज़ार")}</Badge>
          </div>
          {row.status === "pending" ? <div className="mt-2 flex gap-2"><Btn disabled={busy} onClick={() => decide(row.id, true)}>{t("Approve", "मंज़ूर करें")}</Btn><Btn kind="line" disabled={busy} onClick={() => decide(row.id, false)}>{t("Refuse", "मना करें")}</Btn></div> : null}
        </Card>
      ))}
      {!data.leaves.length ? <Empty>{t("No staff leave yet. Teachers ask from My work.", "अभी कोई छुट्टी नहीं। शिक्षक मेरा काम से माँगते हैं।")}</Empty> : null}
      <Fold title={t("Write a leave for someone", "किसी की छुट्टी लिखें")}>
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2"><Pick label={t("Staff member", "स्टाफ़")} items={[["", t("Choose", "चुनें")], ...staff.map((row) => [row.id, row.name] as const)]} value={form.staffId} onChange={(staffId) => setForm({ ...form, staffId })} /></div>
          <Field label={t("From", "से")} type="date" value={form.from} onChange={(event) => setForm({ ...form, from: event.target.value, to: event.target.value > form.to ? event.target.value : form.to })} />
          <Field label={t("To", "तक")} type="date" min={form.from} value={form.to} onChange={(event) => setForm({ ...form, to: event.target.value })} />
          <div className="col-span-2"><Field label={t("Reason", "कारण")} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></div>
        </div>
        <Btn className="mt-2" disabled={busy || !form.staffId || form.reason.trim().length < 3} onClick={() => void run(async () => { await giveLeave({ data: { schoolId, ...form } }); setForm({ ...form, staffId: "", reason: "" }); toast.success(t("Leave saved.", "छुट्टी सहेजी।")); await onChanged(); })}>{t("Save leave", "छुट्टी सहेजें")}</Btn>
      </Fold>
    </>
  );
}
