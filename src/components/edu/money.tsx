import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { batchDesk, bulkFee, claimPayment, feeDesk, myClaims, myReceipt, receiptShare, refuseClaim, sendReceipt } from "@/lib/edubharat/power-api";
import { concession, partPay } from "@/lib/edubharat/erp-api";
import { classSort } from "@/lib/edubharat/power";
import { upiUri, whatsAppLink } from "@/lib/edubharat/office";
import { Badge, Btn, Card, Empty, Field, Fold, PageTitle, Pick, rupees, shortDay, Stat, Tabs, toneOf, Waiting } from "./bits";
import { useCampus } from "./provider";
import { Sheet } from "./sheet";
import { FeeTools } from "./tools";
import { fail, useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

const origin = () => window.location.origin;

export function FeesDesk({ collected, pending }: { collected: number; pending: number }) {
  const { ws, school, save } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const [tab, setTab] = useState("due");
  const [receiptId, setReceiptId] = useState("");
  const qc = useQueryClient();
  const { data, error, reload } = useLoad(schoolId, () => feeDesk({ data: { schoolId } }), "feeDesk");
  if (!school) return null;
  async function receive(invoiceId: string, method: string, referenceNo: string) {
    const result = await save({ type: "fee.pay", schoolId, invoiceId, method, referenceNo });
    if (!result) return;
    toast.success(t("Receipt is ready. Send it to the parent.", "रसीद बन गई। अब अभिभावक को भेजें।"));
    setReceiptId(invoiceId);
    await reload();
  }
  return (
    <div>
      <PageTitle title={t("Fees", "फीस")} />
      <div className="mb-3 grid grid-cols-2 gap-2">
        <Stat label={t("Pending", "बाक़ी")} value={rupees(pending)} tone={pending ? "yellow" : "plain"} />
        <Stat label={t("Collected", "जमा")} value={rupees(collected)} tone="green" />
      </div>
      <Tabs items={[["due", t("Due", "बाक़ी")], ["claims", `${t("To check", "जाँचें")}${data?.claims.length ? ` (${data.claims.length})` : ""}`], ["receipts", t("Receipts", "रसीदें")], ["make", t("Make a fee", "फीस बनाएँ")]]} value={tab} onChange={setTab} />
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening the fee book")} /> : null}
      {data && tab === "due" ? (
        <>
          {data.dues.map((row) => <DueRow key={row.learnerId} row={row} today={ws.today} onReceive={receive} onPart={(id) => { if (id) setReceiptId(id); else toast.success(t("Concession saved.", "छूट सहेजी।")); void reload(); void qc.invalidateQueries({ queryKey: ["ws"] }); }} />)}
          {!data.dues.length ? <Empty>{t("No fee is due.", "कोई फीस बाक़ी नहीं है।")}</Empty> : null}
        </>
      ) : null}
      {data && tab === "claims" ? (
        <>
          <p className="mb-3 text-sm text-muted">{t("The parent says this money was sent. Look for the reference in your bank or UPI app before you accept.", "अभिभावक कहते हैं पैसा भेज दिया। मानने से पहले अपने बैंक या UPI ऐप में यह नंबर देखें।")}</p>
          {data.claims.map((row) => (
            <Card key={row.id} className="mb-3">
              <div className="flex items-start justify-between gap-3">
                <div><h2 className="text-lg">{row.name} <span className="text-sm text-muted">{row.classLabel}</span></h2><p className="text-sm text-muted">{row.title}</p></div>
                <p className="text-xl font-bold tabular-nums">{rupees(row.amountPaise)}</p>
              </div>
              <p className="mt-2">{t("Reference", "नंबर")} <strong className="select-all">{row.reference}</strong></p>
              <div className="mt-2 flex gap-2">
                <Btn onClick={() => void receive(row.invoiceId, "UPI", row.reference)}>{t("Money came, make receipt", "पैसा आया, रसीद बनाएँ")}</Btn>
                <Btn kind="line" onClick={() => void refuseClaim({ data: { schoolId, claimId: row.id } }).then(reload).catch(fail)}>{t("Not found", "नहीं मिला")}</Btn>
              </div>
            </Card>
          ))}
          {!data.claims.length ? <Empty>{t("No payment is waiting for a check.", "जाँचने को कोई भुगतान नहीं है।")}</Empty> : null}
        </>
      ) : null}
      {data && tab === "receipts" ? (
        <Card>
          {data.paid.map((row) => (
            <div key={row.id} className="flex items-center gap-3 border-b border-line py-3 first:pt-0 last:border-0 last:pb-0">
              <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.name} <span className="font-normal text-muted">{row.classLabel}</span></span><span className="block text-sm text-muted">{row.title}, {shortDay(row.paidOn, hi)}</span></span>
              <strong className="tabular-nums">{rupees(row.amountPaise)}</strong>
              <Btn kind="line" onClick={() => setReceiptId(row.id)}>{t("Send", "भेजें")}</Btn>
            </div>
          ))}
          {!data.paid.length ? <p className="text-sm text-muted">{t("No receipt yet.", "अभी कोई रसीद नहीं।")}</p> : null}
        </Card>
      ) : null}
      {tab === "make" ? <><MakeFee onDone={reload} /><OneFee onDone={reload} /><FeeTools /></> : null}
      <Sheet open={Boolean(receiptId)} onOpenChange={(open) => { if (!open) setReceiptId(""); }} title={t("Send the receipt", "रसीद भेजें")}>
        {receiptId ? <SendReceipt schoolId={schoolId} invoiceId={receiptId} /> : null}
      </Sheet>
    </div>
  );
}

function DueRow({ row, today, onReceive, onPart }: { onPart: (receiptId: string) => void; row: Awaited<ReturnType<typeof feeDesk>>["dues"][number]; today: string; onReceive: (id: string, method: string, reference: string) => Promise<void> }) {
  const { ws, school, busy } = useCampus();
  const { hi, t } = useT();
  const [method, setMethod] = useState("Cash");
  const [reference, setReference] = useState("");
  const late = Boolean(row.dueOn) && row.dueOn < today;
  const [part, setPart] = useState<{ id: string; kind: "part" | "less"; rupees: string; reason: string } | null>(null);
  const { busy: working, run } = useBusy();
  const open = ws.invoices.filter((item) => item.learnerId === row.learnerId && item.status !== "paid");
  const reminder = whatsAppLink(row.phone, hi ? `${school?.name}: ${row.name} (कक्षा ${row.classLabel}) की ${rupees(row.totalPaise)} फीस बाक़ी है।${row.dueOn ? ` आख़िरी तारीख़ ${row.dueOn}।` : ""}` : `${school?.name}: ${rupees(row.totalPaise)} fee is due for ${row.name}, class ${row.classLabel}.${row.dueOn ? ` Last date ${row.dueOn}.` : ""}`);
  return (
    <details className="group mb-2 rounded-card bg-surface shadow-lift">
      <summary className="flex min-h-16 items-center gap-3 px-4 py-2">
        <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.name} <span className="font-normal text-muted">{row.classLabel}</span></span>{row.dueOn ? <span className={`text-sm ${late ? "font-semibold text-berry" : "text-muted"}`}>{late ? t("Date passed", "तारीख़ निकली") : t("Last date", "आख़िरी तारीख़")} {shortDay(row.dueOn, hi)}</span> : null}</span>
        <strong className="text-lg tabular-nums">{rupees(row.totalPaise)}</strong>
      </summary>
      <div className="px-4 pb-4">
        <div className="grid grid-cols-2 gap-2">
          <Pick label={t("Paid by", "किससे मिला")} items={[["Cash", t("Cash", "नकद")], ["UPI", tr("UPI")], ["Bank", t("Bank", "बैंक")], ["Cheque", t("Cheque", "चेक")]]} value={method} onChange={setMethod} />
          <Field label={t("Reference, if any", "नंबर, अगर है")} value={reference} onChange={(event) => setReference(event.target.value)} />
        </div>
        {open.map((item) => (
          <div key={item.id} className="mt-2 border-t border-line pt-2">
            <div className="flex items-center justify-between gap-3">
              <span>{item.title}<span className="block text-sm text-muted tabular-nums">{rupees(item.amountPaise)}</span></span>
              <Btn disabled={busy || working} onClick={() => void onReceive(item.id, method, reference)}>{t("Got it, make receipt", "मिला, रसीद बनाएँ")}</Btn>
            </div>
            <div className="flex gap-4">
              {(["part", "less"] as const).map((kind) => <button key={kind} type="button" aria-expanded={part?.id === item.id && part.kind === kind} className="min-h-11 font-semibold text-blue" onClick={() => setPart(part?.id === item.id && part.kind === kind ? null : { id: item.id, kind, rupees: "", reason: "" })}>{kind === "part" ? t("Paid only a part", "थोड़ी जमा की") : t("Give a concession", "छूट दें")}</button>)}
            </div>
            {part?.id === item.id ? (
              <div className="grid gap-2 rounded-xl bg-sunk p-3">
                <Field label={part.kind === "part" ? t("Rupees received", "कितने रुपये मिले") : t("Rupees to take off", "कितने रुपये कम करने हैं")} inputMode="decimal" value={part.rupees} onChange={(event) => setPart({ ...part, rupees: event.target.value })} />
                {part.kind === "less" ? <Field label={t("Reason", "कारण")} value={part.reason} onChange={(event) => setPart({ ...part, reason: event.target.value })} /> : null}
                {Number(part.rupees) > 0 && Number(part.rupees) * 100 < item.amountPaise ? <p className="text-sm">{t("Still due after this:", "इसके बाद बाक़ी:")} <strong>{rupees(item.amountPaise - Math.round(Number(part.rupees) * 100))}</strong></p> : null}
                <Btn disabled={busy || working || !Number(part.rupees) || (part.kind === "less" && part.reason.trim().length < 3)} onClick={() => void run(async () => {
                  const schoolId = school!.id;
                  if (part.kind === "part") onPart((await partPay({ data: { schoolId, invoiceId: item.id, rupees: Number(part.rupees), method, reference } })).invoiceId);
                  else { await concession({ data: { schoolId, invoiceId: item.id, rupees: Number(part.rupees), reason: part.reason } }); onPart(""); }
                  setPart(null);
                })}>{part.kind === "part" ? t("Make receipt for this part", "इतने की रसीद बनाएँ") : t("Save concession", "छूट सहेजें")}</Btn>
              </div>
            ) : null}
          </div>
        ))}
        {reminder ? <a className="mt-2 inline-flex min-h-11 items-center font-semibold text-blue" href={reminder} target="_blank" rel="noreferrer">{t("Remind on WhatsApp", "व्हाट्सऐप पर याद दिलाएँ")}</a> : null}
      </div>
    </details>
  );
}

function SendReceipt({ schoolId, invoiceId }: { schoolId: string; invoiceId: string }) {
  const { t } = useT();
  const { data, error } = useLoad(invoiceId, () => receiptShare({ data: { schoolId, invoiceId, origin: origin() } }));
  const { busy, run } = useBusy();
  const [done, setDone] = useState<"" | "waiting" | "sent">("");
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Making the receipt")} />;
  const look = "flex min-h-12 items-center justify-center rounded-xl px-4 font-semibold";
  return (
    <div className="grid grid-cols-1 gap-3">
      <p className="rounded-card bg-surface p-4 whitespace-pre-line break-words shadow-lift">{data.text}</p>
      {data.went || done ? <p role="status" className="rounded-xl bg-blue-tint px-4 py-3">{(done || data.went) === "waiting"
        ? t(`This receipt is in line for WhatsApp. It goes by itself to the number ending ${data.phoneTail}.`, `यह रसीद व्हाट्सऐप की लाइन में है। ${data.phoneTail} वाले नंबर पर अपने आप जाएगी।`)
        : t(`WhatsApp has sent this receipt to the number ending ${data.phoneTail}.`, `व्हाट्सऐप ने यह रसीद ${data.phoneTail} वाले नंबर पर भेज दी है।`)}</p>
        : data.direct ? <Btn disabled={busy} onClick={() => void run(async () => { const answer = await sendReceipt({ data: { schoolId, invoiceId, origin: origin() } }); setDone(answer.waiting ? "waiting" : "sent"); })}>{t(`Send to the number ending ${data.phoneTail}`, `${data.phoneTail} वाले नंबर पर भेजें`)}</Btn> : null}
      {data.whatsapp ? <a className={`${look} ${data.direct || data.went ? "border border-line bg-surface" : "bg-green text-green-ink"}`} href={data.whatsapp} target="_blank" rel="noreferrer">{t("Share on WhatsApp", "व्हाट्सऐप पर भेजें")}</a> : <p className="text-sm text-muted">{t("This child has no 10-digit parent mobile. Add it under Government data.", "इस बच्चे का 10 अंकों का मोबाइल नहीं है। सरकारी डेटा में जोड़ें।")}</p>}
      <a className={`${look} border border-line bg-surface`} href={data.path} target="_blank" rel="noreferrer">{t("Open and print", "खोलें और प्रिंट करें")}</a>
    </div>
  );
}

function MakeFee({ onDone }: { onDone: () => Promise<void> }) {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const schoolId = school?.id ?? "";
  const batches = useLoad(schoolId, () => batchDesk({ data: { schoolId } }), "batchDesk").data?.batches ?? [];
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const [who, setWho] = useState("");
  const [title, setTitle] = useState(() => new Date(`${ws.today}T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) + " fee");
  const [amount, setAmount] = useState("");
  const [parts, setParts] = useState("1");
  const [dueOn, setDueOn] = useState(() => { const day = new Date(`${ws.today}T00:00:00Z`); day.setUTCDate(day.getUTCDate() + 10); return day.toISOString().slice(0, 10); });
  const { busy, run } = useBusy();
  const batch = who.startsWith("b:") ? batches.find((row) => `b:${row.id}` === who) : undefined;
  const size = batch ? batch.members.length : ws.learners.filter((row) => row.schoolId === schoolId && `c:${row.classLabel}` === who).length;
  return (
    <Card>
      <h2 className="mb-2 text-lg">{t("Fee for a whole class", "पूरी कक्षा की फीस")}</h2>
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2"><Pick label={t("Class or batch", "कक्षा या बैच")} items={[["", t("Choose", "चुनें")], ...labels.map((label) => [`c:${label}`, hi ? `कक्षा ${label}` : `Class ${label}`] as const), ...batches.map((row) => [`b:${row.id}`, row.name] as const)]} value={who} onChange={(value) => { setWho(value); const next = batches.find((row) => `b:${row.id}` === value); if (next?.feePaise) setAmount(String(next.feePaise / 100)); }} /></div>
        <div className="col-span-2"><Field label={t("What for", "किसकी फीस")} value={title} onChange={(event) => setTitle(event.target.value)} /></div>
        <Field label={t("Rupees for each child", "हर बच्चे के रुपये")} inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} />
        <Field label={t("Last date", "आख़िरी तारीख़")} type="date" value={dueOn} onChange={(event) => setDueOn(event.target.value)} />
        <div className="col-span-2"><Pick label={t("How to pay", "कैसे देंगे")} items={[["1", t("All at once", "एक बार में")], ...[2, 3, 4, 6, 12].map((n) => [String(n), t(`${n} parts, one each month`, `${n} किस्त, हर महीने एक`)] as const)]} value={parts} onChange={setParts} /></div>
      </div>
      {Number(parts) > 1 && Number(amount) ? <p className="mt-2 rounded-xl bg-blue-tint p-3">{t(`About ${rupees(Math.floor(Number(amount) / Number(parts)) * 100)} each month. The first last date is ${shortDay(dueOn)}.`, `हर महीने लगभग ${rupees(Math.floor(Number(amount) / Number(parts)) * 100)}। पहली आख़िरी तारीख़ ${shortDay(dueOn, true)}।`)}</p> : null}
      <Btn className="mt-3 w-full" disabled={busy || !who || !Number(amount)} onClick={() => void run(async () => {
        const result = await bulkFee({ data: { schoolId, classLabel: who.startsWith("c:") ? who.slice(2) : "", batchId: batch?.id ?? "", title, rupees: Number(amount), dueOn, parts: Number(parts) } });
        toast.success(result.made ? (hi ? `${result.made} बच्चों की फीस बनी।` : `Fee made for ${result.made} ${result.made === 1 ? "student" : "students"}.`) : t("Everyone here already has this fee.", "सबकी यह फीस पहले से बनी है।"));
        await onDone(); await qc.invalidateQueries({ queryKey: ["ws"] });
      })}>{size && Number(amount) ? (hi ? `${size} बच्चों की फीस बनाएँ` : `Make the fee for ${size} ${size === 1 ? "student" : "students"}`) : t("Make the fee", "फीस बनाएँ")}</Btn>
      <p className="mt-2 text-sm text-muted">{t("A child who already has a fee with this name is left out, so pressing twice is safe.", "जिसकी इसी नाम की फीस है उसे छोड़ दिया जाता है, इसलिए दो बार दबाना सुरक्षित है।")}</p>
    </Card>
  );
}

function OneFee({ onDone }: { onDone: () => Promise<void> }) {
  const { ws, school, save, busy } = useCampus();
  const { t } = useT();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [query, setQuery] = useState("");
  const [learnerId, setLearnerId] = useState("");
  if (!school) return null;
  const chosen = ws.learners.find((row) => row.id === learnerId);
  const matches = query.trim() ? ws.learners.filter((row) => row.schoolId === school.id && `${row.name} ${row.classLabel}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8) : [];
  return (
    <Fold title={t("Fee for one student", "एक विद्यार्थी की फीस")}>
      <Field label={t("Find student", "विद्यार्थी खोजें")} value={query} onChange={(event) => setQuery(event.target.value)} />
      <div className="mt-2 flex flex-wrap gap-2">
        {matches.map((row) => <button key={row.id} type="button" className={`min-h-11 rounded-xl border px-3 text-sm ${learnerId === row.id ? "border-green bg-mint font-semibold" : "border-line"}`} onClick={() => setLearnerId(row.id)}>{row.name} {row.classLabel}-{row.section}</button>)}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Field label={t("What for", "किसकी फीस")} value={title} onChange={(event) => setTitle(event.target.value)} />
        <Field label={t("Rupees", "रुपये")} inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </div>
      <Btn className="mt-2" disabled={busy || !chosen || !title.trim() || !Number(amount)} onClick={() => void save({ type: "fee.create", schoolId: school.id, learnerId, title, amountRupees: Math.round(Number(amount)) }).then((result) => { if (result) { setTitle(""); setAmount(""); toast.success(t("Fee made.", "फीस बनी।")); } return onDone(); })}>{t("Make the fee", "फीस बनाएँ")}{chosen ? `: ${chosen.name}` : ""}</Btn>
    </Fold>
  );
}

/** A parent pays the school directly by UPI, then sends the reference. Only the office can turn that into a receipt. */
export function ParentFees() {
  const { ws, school, learner } = useCampus();
  const { hi, t } = useT();
  const claims = useLoad(learner?.id ?? "", () => myClaims(), "myClaims");
  if (!school || !learner) return null;
  const rows = ws.invoices.filter((row) => row.learnerId === learner.id).sort((a, b) => Number(a.status === "paid") - Number(b.status === "paid"));
  return (
    <div>
      <PageTitle title={t("Fees", "फीस")} eyebrow={learner.name} />
      {rows.map((row) => <ParentFee key={row.id} row={row} claim={claims.data?.filter((item) => item.invoiceId === row.id).at(-1)} upi={school.upiId ? upiUri(school.upiId, school.upiName || school.name, row.amountPaise / 100, row.title) : null} onSent={claims.reload} hi={hi} />)}
      {!rows.length ? <Empty>{t("No fee is recorded for this child.", "इस बच्चे की कोई फीस दर्ज नहीं है।")}</Empty> : null}
      <p className="mt-3 text-sm text-muted">{t("The money goes straight to the school. Edu Bharat does not take or hold it.", "पैसा सीधे स्कूल को जाता है। एडु भारत पैसा नहीं लेता।")}</p>
    </div>
  );
}

function ParentFee({ row, claim, upi, onSent, hi }: { row: { id: string; title: string; amountPaise: number; status: string; receiptNo: string | null; dueOn: string | null }; claim?: { reference: string; status: string }; upi: string | null; onSent: () => Promise<void>; hi: boolean }) {
  const { t } = useT();
  const [reference, setReference] = useState("");
  const { busy, run } = useBusy();
  const paid = row.status === "paid";
  return (
    <Card className="mb-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg">{row.title}</h2>
          <p className="text-sm text-muted">{paid ? `${t("Receipt", "रसीद")} ${row.receiptNo ?? ""}` : row.dueOn ? `${t("Last date", "आख़िरी तारीख़")} ${shortDay(row.dueOn, hi)}` : ""}</p>
        </div>
        <div className="text-right"><p className="text-xl font-bold tabular-nums">{rupees(row.amountPaise)}</p><Badge tone={toneOf(row.status)}>{paid ? t("Paid", "जमा") : t("Due", "बाक़ी")}</Badge></div>
      </div>
      {paid ? <Btn className="mt-3" kind="line" disabled={busy} onClick={() => void run(async () => { const { path } = await myReceipt({ data: { invoiceId: row.id } }); window.location.assign(path); })}>{t("Open receipt", "रसीद खोलें")}</Btn> : claim?.status === "pending" ? (
        <p className="mt-3 rounded-xl bg-yellow-tint p-3 text-sm">{t(`Reference ${claim.reference} is with the office. The receipt comes after they check it.`, `नंबर ${claim.reference} दफ़्तर के पास है। जाँच के बाद रसीद आएगी।`)}</p>
      ) : (
        <>
          {claim?.status === "refused" ? <p className="mt-3 rounded-xl bg-red-tint p-3 text-sm">{t(`The office did not find ${claim.reference}. Check the number and send it again.`, `दफ़्तर को ${claim.reference} नहीं मिला। नंबर देखकर फिर भेजें।`)}</p> : null}
          {upi ? <a className="mt-3 flex min-h-12 items-center justify-center rounded-xl bg-green font-semibold text-green-ink" href={upi}>{t("Pay the school with UPI", "स्कूल को UPI से दें")}</a> : <p className="mt-3 text-sm text-muted">{t("Pay at the school office.", "स्कूल दफ़्तर में जमा करें।")}</p>}
          <div className="mt-2 flex items-end gap-2">
            <div className="min-w-0 flex-1"><Field label={t("Already paid? UPI reference number", "दे दिया? UPI नंबर लिखें")} value={reference} onChange={(event) => setReference(event.target.value)} /></div>
            <Btn kind="line" disabled={busy || reference.trim().length < 6} onClick={() => void run(async () => { await claimPayment({ data: { invoiceId: row.id, reference } }); setReference(""); toast.success(t("Sent to the office.", "दफ़्तर को भेजा।")); await onSent(); })}>{t("Send", "भेजें")}</Btn>
          </div>
        </>
      )}
    </Card>
  );
}
