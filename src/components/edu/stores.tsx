import { Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { loanBook, returnBook } from "@/lib/edubharat/advanced-api";
import { addItem, addSpend, giveBed, moveStock, removeSpend, saveRoom, stores, visitor } from "@/lib/edubharat/erp-api";
import { whatsAppLink } from "@/lib/edubharat/office";
import { Badge, Btn, Card, Empty, Field, Fold, PageTitle, Pick, rupees, SectionTitle, shortDay, Stat, Tabs, Waiting } from "./bits";
import { FindChild } from "./find-child";
import { clock } from "./inbox";
import { useCampus } from "./provider";
import { useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

type Data = Awaited<ReturnType<typeof stores>>;
type Part = { data: Data; schoolId: string; act: (job: () => Promise<unknown>, said?: string) => Promise<boolean>; busy: boolean };

/** Library, hostel, stock, spending, visitors and transport. The transport form comes from the desk that opens this. */
export function StoresDesk({ transport }: { transport: ReactNode }) {
  const { ws, school } = useCampus();
  const { t } = useT();
  const schoolId = school?.id ?? "";
  const [tab, setTab] = useState("library");
  const [month, setMonth] = useState(ws.today.slice(0, 7));
  const { busy, run } = useBusy();
  const { data, error, reload } = useLoad(`${schoolId}-${month}`, () => stores({ data: { schoolId, month } }));
  const act: Part["act"] = (job, said) => run(async () => { await job(); if (said) toast.success(said); await reload(); });
  const part = data ? { data, schoolId, act, busy } : null;
  return (
    <div>
      <PageTitle title={t("Operations", "संचालन")} />
      <Tabs items={[["library", t("Library", "पुस्तकालय")], ["spend", t("Spending", "ख़र्च")], ["stock", t("Stock", "सामान")], ["hostel", t("Hostel", "छात्रावास")], ["visitors", t("Visitors", "आगंतुक")], ["transport", t("Transport", "बस")]]} value={tab} onChange={setTab} />
      {tab === "transport" ? transport : error ? <Empty>{error}</Empty> : !part ? <Waiting label={tr("Opening operations")} /> : (
        <>
          {tab === "library" ? <Library {...part} /> : null}
          {tab === "spend" ? <Spend {...part} month={month} setMonth={setMonth} /> : null}
          {tab === "stock" ? <Stock {...part} /> : null}
          {tab === "hostel" ? <Hostel {...part} /> : null}
          {tab === "visitors" ? <Visitors {...part} /> : null}
        </>
      )}
    </div>
  );
}

function Library({ data, schoolId, act, busy }: Part) {
  const { school, save } = useCampus();
  const { hi, t } = useT();
  const [bookId, setBookId] = useState("");
  const [childId, setChildId] = useState("");
  const [find, setFind] = useState("");
  const [form, setForm] = useState({ title: "", author: "", copies: "1" });
  const late = data.loans.filter((row) => row.late).length;
  const books = data.books.filter((row) => `${row.title} ${row.author}`.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label={t("Books", "किताबें")} value={data.books.length} />
        <Stat label={t("With students", "बच्चों के पास")} value={data.loans.length} tone="blue" />
        <Stat label={t("Late", "देर से")} value={late} tone={late ? "red" : "plain"} />
      </div>
      <Card>
        <h2 className="mb-2 text-lg">{t("Give a book", "किताब दें")}</h2>
        <Pick label={t("Book", "किताब")} items={[["", t("Choose", "चुनें")], ...data.books.filter((row) => row.copies > 0 && !row.oldHolder).map((row) => [row.id, `${row.title} (${row.copies})`] as const)]} value={bookId} onChange={setBookId} />
        <div className="mt-2"><FindChild value={childId} onChange={setChildId} /></div>
        <Btn className="mt-3 w-full" disabled={busy || !bookId || !childId} onClick={() => void act(() => loanBook({ data: { schoolId, bookId, learnerId: childId } }), t("Given for 14 days.", "14 दिन के लिए दी।")).then((ok) => { if (ok) { setBookId(""); setChildId(""); } })}>{t("Give for 14 days", "14 दिन के लिए दें")}</Btn>
      </Card>
      <SectionTitle title={t("With students", "बच्चों के पास")} />
      <div className="grid gap-2">
        {data.loans.map((row) => {
          const link = row.late ? whatsAppLink(row.phone, hi ? `${school?.name}: ${row.name} की किताब "${row.title}" ${row.due} तक लौटानी थी।` : `${school?.name}: ${row.name}'s library book "${row.title}" was due on ${row.due}.`) : null;
          return (
            <Card key={row.id}>
              <div className="flex items-start justify-between gap-3"><div><p className="leading-tight font-semibold">{row.title}</p><p className="text-sm text-muted">{row.name}, {t("class", "कक्षा")} {row.classLabel}</p></div><Badge tone={row.late ? "red" : "plain"}>{t("Due", "लौटानी")} {shortDay(row.due, hi)}</Badge></div>
              <div className="mt-2 flex gap-2"><Btn kind="line" disabled={busy} onClick={() => void act(() => returnBook({ data: { schoolId, loanId: row.id } }), t("Book is back.", "किताब वापस आई।"))}>{t("Returned", "लौटा दी")}</Btn>{link ? <a className="inline-flex min-h-11 items-center px-3 font-semibold text-blue" href={link} target="_blank" rel="noreferrer">{t("Remind", "याद दिलाएँ")}</a> : null}</div>
            </Card>
          );
        })}
        {data.books.filter((row) => row.oldHolder).map((row) => (
          <Card key={row.id} className="flex items-center justify-between gap-3"><span><span className="block leading-tight font-semibold">{row.title}</span><span className="text-sm text-muted">{row.oldHolder}</span></span><Btn kind="line" onClick={() => void act(() => save({ type: "library.toggle", schoolId, bookId: row.id }))}>{t("Returned", "लौटा दी")}</Btn></Card>
        ))}
        {!data.loans.length && !data.books.some((row) => row.oldHolder) ? <Empty>{t("Every book is in the library.", "सभी किताबें पुस्तकालय में हैं।")}</Empty> : null}
      </div>
      <Fold title={t("All books", "सभी किताबें")} hint={String(data.books.length)}>
        <Field label={t("Find a book", "किताब खोजें")} type="search" value={find} onChange={(event) => setFind(event.target.value)} />
        {books.slice(0, 40).map((row) => <p key={row.id} className="flex justify-between gap-3 border-b border-line py-2.5 last:border-0"><span>{row.title}{row.author ? <span className="block text-sm text-muted">{row.author}</span> : null}</span><span className="tabular-nums">{row.copies} {t("here", "यहाँ")}</span></p>)}
      </Fold>
      <Fold title={t("Add a book", "किताब जोड़ें")}>
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2"><Field label={t("Title", "नाम")} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></div>
          <Field label={t("Author", "लेखक")} value={form.author} onChange={(event) => setForm({ ...form, author: event.target.value })} />
          <Field label={t("Copies", "प्रतियाँ")} inputMode="numeric" value={form.copies} onChange={(event) => setForm({ ...form, copies: event.target.value })} />
        </div>
        <Btn className="mt-2" disabled={busy || !form.title.trim()} onClick={() => void act(() => save({ type: "library.toggle", schoolId, title: form.title.trim(), author: form.author.trim(), copies: Number(form.copies) || 1 }), t("Book added.", "किताब जुड़ी।")).then(() => setForm({ title: "", author: "", copies: "1" }))}>{t("Add book", "किताब जोड़ें")}</Btn>
      </Fold>
    </>
  );
}

const KINDS: [string, string][] = [["Stationery", "स्टेशनरी"], ["Electricity", "बिजली"], ["Repair", "मरम्मत"], ["Transport", "परिवहन"], ["Rent", "किराया"], ["Event", "कार्यक्रम"], ["Cleaning", "सफ़ाई"], ["Other", "अन्य"]];

function Spend({ data, schoolId, act, busy, month, setMonth }: Part & { month: string; setMonth: (month: string) => void }) {
  const { ws } = useCampus();
  const { hi, t } = useT();
  const [form, setForm] = useState({ category: "Stationery", rupees: "", note: "", on: ws.today });
  const total = data.spent.reduce((sum, row) => sum + row.amountPaise, 0);
  const label = (category: string) => (hi ? KINDS.find(([en]) => en === category)?.[1] ?? (category === "Salary" ? "वेतन" : category) : category);
  return (
    <>
      <Card>
        <h2 className="mb-2 text-lg">{t("Write a spending", "ख़र्च लिखें")}</h2>
        <div className="grid grid-cols-2 gap-2">
          <Pick label={t("What for", "किस पर")} items={KINDS.map(([en, name]) => [en, hi ? name : en] as const)} value={form.category} onChange={(category) => setForm({ ...form, category })} />
          <Field label={t("Rupees", "रुपये")} inputMode="decimal" value={form.rupees} onChange={(event) => setForm({ ...form, rupees: event.target.value })} />
          <Field label={t("Note", "नोट")} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
          <Field label={t("Date", "तारीख़")} type="date" max={ws.today} value={form.on} onChange={(event) => setForm({ ...form, on: event.target.value })} />
        </div>
        <Btn className="mt-3 w-full" disabled={busy || !Number(form.rupees)} onClick={() => void act(() => addSpend({ data: { schoolId, ...form, rupees: Number(form.rupees) } }), t("Saved in the cash book.", "कैश बुक में लिखा गया।")).then((ok) => { if (ok) setForm({ ...form, rupees: "", note: "" }); })}>{t("Save spending", "ख़र्च सहेजें")}</Btn>
      </Card>
      <div className="mt-3 grid grid-cols-2 items-end gap-2"><Field label={t("Month", "महीना")} type="month" value={month} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }} /><Stat label={t("Spent this month", "इस महीने का ख़र्च")} value={rupees(total)} tone="yellow" /></div>
      <Card className="mt-3">
        {data.spent.map((row) => (
          <div key={row.id} className="flex items-center gap-3 border-b border-line py-2.5 first:pt-0 last:border-0 last:pb-0">
            <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{label(row.category)}</span><span className="block text-sm text-muted">{shortDay(row.on, hi)}{row.note ? `, ${row.note}` : ""}</span></span>
            <strong className="tabular-nums">{rupees(row.amountPaise)}</strong>
            {row.category !== "Salary" ? <button type="button" aria-label={t(`Remove ${row.category} ${rupees(row.amountPaise)}`, `${label(row.category)} ${rupees(row.amountPaise)} हटाएँ`)} className="grid h-11 w-11 place-items-center text-muted" onClick={() => { if (window.confirm(t("Remove this spending?", "यह ख़र्च हटाएँ?"))) void act(() => removeSpend({ data: { schoolId, id: row.id } })); }}><Trash2 aria-hidden className="h-5 w-5" /></button> : null}
          </div>
        ))}
        {!data.spent.length ? <p className="text-sm text-muted">{t("Nothing written for this month.", "इस महीने कुछ नहीं लिखा।")}</p> : null}
      </Card>
    </>
  );
}

function Stock({ data, schoolId, act, busy }: Part) {
  const { hi, t } = useT();
  const [form, setForm] = useState({ name: "", qty: "", unit: "nos", reorderAt: "5" });
  const [open, setOpen] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const move = (sign: 1 | -1) => void act(() => moveStock({ data: { schoolId, itemId: open, change: sign * Number(amount), note } })).then((ok) => { if (ok) { setAmount(""); setNote(""); setOpen(""); } });
  return (
    <>
      <div className="overflow-hidden rounded-card bg-surface shadow-lift">
        {data.items.map((row) => (
          <div key={row.id} className="border-b border-line px-4 last:border-0">
            <button type="button" aria-expanded={open === row.id} onClick={() => { setOpen(open === row.id ? "" : row.id); setAmount(""); }} className="flex min-h-14 w-full items-center gap-3 text-left">
              <span className="min-w-0 flex-1 font-semibold">{row.name}</span>
              {row.low ? <Badge tone="red">{t("Buy soon", "जल्द ख़रीदें")}</Badge> : null}
              <span className="tabular-nums"><strong className="text-lg">{row.qty}</strong> {row.unit}</span>
            </button>
            {open === row.id ? (
              <div className="grid gap-2 pb-3">
                <div className="grid grid-cols-2 gap-2"><Field label={t("How many", "कितने")} inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} /><Field label={t("Note", "नोट")} value={note} onChange={(event) => setNote(event.target.value)} /></div>
                <div className="grid grid-cols-2 gap-2"><Btn disabled={busy || !Number(amount)} onClick={() => move(1)}>{t("Came in", "आया")}</Btn><Btn kind="line" disabled={busy || !Number(amount)} onClick={() => move(-1)}>{t("Given out", "दिया")}</Btn></div>
              </div>
            ) : null}
          </div>
        ))}
        {!data.items.length ? <p className="p-4 text-sm text-muted">{t("No item yet. Add chalk, registers or uniforms below.", "अभी कोई सामान नहीं। नीचे जोड़ें।")}</p> : null}
      </div>
      <Fold title={t("Add an item", "सामान जोड़ें")} open={!data.items.length}>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("Item", "सामान")} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Field label={t("How many now", "अभी कितने")} inputMode="numeric" value={form.qty} onChange={(event) => setForm({ ...form, qty: event.target.value })} />
          <Field label={t("Counted in", "किसमें गिनते हैं")} value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} />
          <Field label={t("Warn me at", "कितने पर बताएँ")} inputMode="numeric" value={form.reorderAt} onChange={(event) => setForm({ ...form, reorderAt: event.target.value })} />
        </div>
        <Btn className="mt-2" disabled={busy || !form.name.trim()} onClick={() => void act(() => addItem({ data: { schoolId, name: form.name, qty: Number(form.qty) || 0, unit: form.unit, reorderAt: Number(form.reorderAt) || 0 } })).then((ok) => { if (ok) setForm({ name: "", qty: "", unit: "nos", reorderAt: "5" }); })}>{t("Add item", "सामान जोड़ें")}</Btn>
      </Fold>
      {data.moves.length ? <Fold title={t("Last changes", "पिछले बदलाव")}>{data.moves.map((row, index) => <p key={index} className="flex justify-between gap-3 border-b border-line py-2 last:border-0"><span>{row.name}{row.note ? <span className="text-muted">, {row.note}</span> : null}</span><span className="tabular-nums">{row.change > 0 ? "+" : ""}{row.change}, {shortDay(row.at, hi)}</span></p>)}</Fold> : null}
    </>
  );
}

function Hostel({ data, schoolId, act, busy }: Part) {
  const { t } = useT();
  const [form, setForm] = useState({ no: "", beds: "4" });
  const [roomId, setRoomId] = useState("");
  const [childId, setChildId] = useState("");
  const free = (row: Data["rooms"][number]) => row.beds - row.kids.length;
  return (
    <>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label={t("Rooms", "कमरे")} value={data.rooms.length} />
        <Stat label={t("Students", "विद्यार्थी")} value={data.rooms.reduce((sum, row) => sum + row.kids.length, 0)} tone="blue" />
        <Stat label={t("Free beds", "ख़ाली बिस्तर")} value={data.rooms.reduce((sum, row) => sum + Math.max(0, free(row)), 0)} tone="green" />
      </div>
      {data.rooms.length ? (
        <Card className="mb-3">
          <h2 className="mb-2 text-lg">{t("Give a bed", "बिस्तर दें")}</h2>
          <FindChild value={childId} onChange={setChildId} />
          <div className="mt-2"><Pick label={t("Room", "कमरा")} items={[["", t("Choose", "चुनें")], ...data.rooms.filter((row) => free(row) > 0).map((row) => [row.id, t(`${row.no} (${free(row)} free)`, `${row.no} (${free(row)} ख़ाली)`)] as const)]} value={roomId} onChange={setRoomId} /></div>
          <Btn className="mt-3 w-full" disabled={busy || !childId || !roomId} onClick={() => void act(() => giveBed({ data: { schoolId, learnerId: childId, roomId } }), t("Bed given.", "बिस्तर दिया।")).then((ok) => { if (ok) { setChildId(""); setRoomId(""); } })}>{t("Give this bed", "यह बिस्तर दें")}</Btn>
        </Card>
      ) : null}
      {data.rooms.map((row) => (
        <Fold key={row.id} title={`${t("Room", "कमरा")} ${row.no}`} hint={t(`${row.kids.length} of ${row.beds} beds`, `${row.beds} में से ${row.kids.length} बिस्तर`)}>
          {row.kids.map((kid) => <div key={kid.id} className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0"><span>{kid.name} <span className="text-muted">{kid.classLabel}</span></span><Btn kind="ghost" disabled={busy} onClick={() => void act(() => giveBed({ data: { schoolId, learnerId: kid.id, roomId: "" } }))}>{t("Take back", "वापस लें")}</Btn></div>)}
          {!row.kids.length ? <p className="text-sm text-muted">{t("This room is empty.", "कमरा ख़ाली है।")}</p> : null}
        </Fold>
      ))}
      <Fold title={t("Add a room", "कमरा जोड़ें")} open={!data.rooms.length}>
        <div className="grid grid-cols-2 gap-2"><Field label={t("Room number", "कमरा नंबर")} value={form.no} onChange={(event) => setForm({ ...form, no: event.target.value })} /><Field label={t("Beds", "बिस्तर")} inputMode="numeric" value={form.beds} onChange={(event) => setForm({ ...form, beds: event.target.value })} /></div>
        <Btn className="mt-2" disabled={busy || !form.no.trim()} onClick={() => void act(() => saveRoom({ data: { schoolId, no: form.no, beds: Number(form.beds) } })).then((ok) => { if (ok) setForm({ no: "", beds: "4" }); })}>{t("Add room", "कमरा जोड़ें")}</Btn>
      </Fold>
    </>
  );
}

function Visitors({ data, schoolId, act, busy }: Part) {
  const { hi, t } = useT();
  const blank = { name: "", phone: "", purpose: "", meets: "" };
  const [form, setForm] = useState(blank);
  return (
    <>
      <Card>
        <h2 className="mb-2 text-lg">{t("Someone came", "कोई आया")}</h2>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("Name", "नाम")} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Field label={t("Mobile", "मोबाइल")} inputMode="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          <Field label={t("Why", "क्यों")} value={form.purpose} onChange={(event) => setForm({ ...form, purpose: event.target.value })} />
          <Field label={t("Meets whom", "किससे मिलना है")} value={form.meets} onChange={(event) => setForm({ ...form, meets: event.target.value })} />
        </div>
        <Btn className="mt-3 w-full" disabled={busy || form.name.trim().length < 2} onClick={() => void act(() => visitor({ data: { schoolId, id: "", ...form } })).then((ok) => { if (ok) setForm(blank); })}>{t("Write in the register", "रजिस्टर में लिखें")}</Btn>
      </Card>
      <SectionTitle title={t("Last two days", "पिछले दो दिन")} />
      <Card>
        {data.visitors.map((row) => (
          <div key={row.id} className="flex items-center gap-3 border-b border-line py-2.5 first:pt-0 last:border-0 last:pb-0">
            <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{row.name}</span><span className="block text-sm text-muted">{[row.purpose, row.meets].filter(Boolean).join(", ")}{row.purpose || row.meets ? ". " : ""}{clock(row.came.slice(0, 16), hi)}{row.gone ? ` – ${clock(row.gone.slice(0, 16), hi).split(",").pop()}` : ""}</span></span>
            {!row.gone ? <Btn kind="line" disabled={busy} onClick={() => void act(() => visitor({ data: { schoolId, id: row.id } }))}>{t("Left", "गए")}</Btn> : null}
          </div>
        ))}
        {!data.visitors.length ? <p className="text-sm text-muted">{t("Nobody is in the register.", "रजिस्टर में कोई नहीं है।")}</p> : null}
      </Card>
    </>
  );
}
