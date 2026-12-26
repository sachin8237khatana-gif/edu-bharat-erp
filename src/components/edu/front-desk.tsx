import { useState } from "react";
import { ImagePlus, Phone, X } from "lucide-react";
import { frontDesk, markAsk, saveFront, saveFrontPhoto } from "@/lib/edubharat/front-api";
import { PLAN_IDS, type FrontSettings } from "@/lib/edubharat/front";
import { Area, Badge, Btn, Card, Empty, Field, Fold, PageTitle, SectionTitle, shortDay, Waiting } from "./bits";
import { shrink, useBusy, useLoad, useT } from "./use-load";
import { toast } from "./words";

/** The platform owner's desk for the first page: who asked for a demo, and everything on the page that only the owner can decide. */
export function FrontDesk() {
  const { t } = useT();
  const { data, error, reload } = useLoad("front-desk", () => frontDesk(), "frontDesk");
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening the first page's desk", "पहले पेज की डेस्क खुल रही है")} />;
  return <Desk key={JSON.stringify(data.front)} data={data} reload={reload} />;
}

function Desk({ data, reload }: { data: Awaited<ReturnType<typeof frontDesk>>; reload: () => Promise<void> }) {
  const { hi, t } = useT();
  const { busy, run } = useBusy();
  const [front, setFront] = useState<FrontSettings>(data.front);
  const set = (next: Partial<FrontSettings>) => setFront({ ...front, ...next });
  const names = { basic: t("Basic", "बेसिक"), standard: t("Standard", "स्टैंडर्ड"), premium: t("Premium", "प्रीमियम") };
  const save = () => run(async () => { await saveFront({ data: { whatsapp: front.whatsapp, phone: front.phone, email: front.email, address: front.address, prices: front.prices, quotes: front.quotes } }); toast.success("Saved."); await reload(); });
  return (
    <div>
      <PageTitle title={t("First page and calls asked for", "पहला पेज और फ़ोन के अनुरोध")} />
      <SectionTitle title={t("Who asked for a call", "फ़ोन के लिए किसने कहा")} />
      {data.asks.length ? (
        <Card>{data.asks.map((row) => (
          <div key={row.id} className="border-b border-line py-3 first:pt-0 last:border-0 last:pb-0">
            <div className="flex items-start gap-3">
              <span className="min-w-0 flex-1 leading-tight"><span className="block font-semibold">{row.school}</span><span className="text-sm text-muted">{[row.name, row.city, row.students ? t(`${row.students} students`, `${row.students} विद्यार्थी`) : "", shortDay(row.at, hi)].filter(Boolean).join(", ")}</span></span>
              {row.done ? <Badge tone="green">{t("Done", "हो गया")}</Badge> : null}
              <a href={`tel:+91${row.phone}`} aria-label={`${t("Call", "फ़ोन करें")} ${row.school}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-mint text-green"><Phone className="h-5 w-5" /></a>
            </div>
            {row.message ? <p className="mt-1.5">{row.message}</p> : null}
            <Btn kind="ghost" className="px-0" disabled={busy} onClick={() => void run(async () => { await markAsk({ data: { id: row.id, done: !row.done } }); await reload(); })}>{row.done ? t("Not done yet", "अभी बाक़ी है") : t("Mark as done", "हो गया लिखें")}</Btn>
          </div>
        ))}</Card>
      ) : <Empty>{t("Nobody has asked yet. Requests from the first page come here.", "अभी किसी ने नहीं माँगा। पहले पेज के अनुरोध यहाँ आएँगे।")}</Empty>}

      <SectionTitle title={t("What the page shows", "पेज पर क्या दिखे")} />
      <Card>
        <h3 className="text-lg font-semibold">{t("Contact", "संपर्क")}</h3>
        <p className="text-sm text-muted">{t("An empty box stays off the page. The WhatsApp button shows after you write a number.", "ख़ाली छोड़ी चीज़ पेज पर नहीं दिखती। नंबर लिखते ही WhatsApp बटन आ जाता है।")}</p>
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          <Field label={t("WhatsApp number", "WhatsApp नंबर")} inputMode="tel" value={front.whatsapp} onChange={(event) => set({ whatsapp: event.target.value })} />
          <Field label={t("Phone number", "फ़ोन नंबर")} inputMode="tel" value={front.phone} onChange={(event) => set({ phone: event.target.value })} />
          <Field label={t("Email", "ईमेल")} type="email" value={front.email} onChange={(event) => set({ email: event.target.value })} />
          <Field label={t("Office address", "दफ़्तर का पता")} value={front.address} onChange={(event) => set({ address: event.target.value })} />
        </div>
        <h3 className="mt-5 text-lg font-semibold">{t("Prices", "क़ीमत")}</h3>
        <p className="text-sm text-muted">{t("Until you write one, the page says “Ask for the price”.", "जब तक नहीं लिखेंगे, पेज पर “क़ीमत पूछें” दिखेगा।")}</p>
        {PLAN_IDS.map((id) => (
          <div key={id} className="mt-2 grid grid-cols-2 gap-2">
            <Field label={names[id]} placeholder="₹" value={front.prices[id].price} onChange={(event) => set({ prices: { ...front.prices, [id]: { ...front.prices[id], price: event.target.value } } })} />
            <Field label={t("Line below it", "नीचे की लाइन")} placeholder={t("a month", "हर महीने")} value={front.prices[id].note} onChange={(event) => set({ prices: { ...front.prices, [id]: { ...front.prices[id], note: event.target.value } } })} />
          </div>
        ))}
        <Btn className="mt-4 w-full" disabled={busy} onClick={() => void save()}>{t("Save", "सहेजें")}</Btn>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-3">
        {([["school", t("School building", "स्कूल की इमारत")], ["teacher", t("Teacher with a tablet", "टैबलेट वाली शिक्षिका")]] as const).map(([name, label]) => (
          <Card key={name}>
            <h3 className="leading-tight font-semibold">{label}</h3>
            {data.front.photos[name] ? <div className="relative mt-2"><img src={data.front.photos[name]} alt={label} className="aspect-[4/3] w-full rounded-xl object-cover" /><button type="button" aria-label={`${t("Remove", "हटाएँ")} ${label}`} disabled={busy} onClick={() => void run(async () => { await saveFrontPhoto({ data: { name, image: "" } }); await reload(); })} className="absolute top-1.5 right-1.5 grid h-10 w-10 place-items-center rounded-full bg-black/65 text-white"><X className="h-4 w-4" /></button></div> : null}
            <label className="relative mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line px-2 font-semibold"><ImagePlus aria-hidden className="h-5 w-5" />{t("Photo", "फ़ोटो")}
              <input type="file" accept="image/*" aria-label={label} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void run(async () => { await saveFrontPhoto({ data: { name, image: await shrink(file, 1400, 680_000) } }); toast.success("Saved."); await reload(); }); }} />
            </label>
          </Card>
        ))}
      </div>

      <Fold title={t("Schools' own words", "स्कूलों की अपनी बात")} hint={t("Only what a school really wrote, with its permission", "सिर्फ़ वही जो स्कूल ने सच में लिखा, उसकी अनुमति से")}>
        {front.quotes.map((quote, index) => {
          const change = (next: Partial<typeof quote>) => set({ quotes: front.quotes.map((row, at) => (at === index ? { ...row, ...next } : row)) });
          return <div key={index} className="mb-4 grid gap-2 border-b border-line pb-4"><Area label={t("What they said", "क्या कहा")} maxLength={320} value={quote.words} onChange={(event) => change({ words: event.target.value })} /><div className="grid grid-cols-2 gap-2"><Field label={t("Name", "नाम")} value={quote.name} onChange={(event) => change({ name: event.target.value })} /><Field label={t("Post", "पद")} value={quote.role} onChange={(event) => change({ role: event.target.value })} /></div><Field label={t("School", "स्कूल")} value={quote.school} onChange={(event) => change({ school: event.target.value })} /><Btn kind="ghost" className="justify-self-start px-0" onClick={() => set({ quotes: front.quotes.filter((_, at) => at !== index) })}>{t("Remove", "हटाएँ")}</Btn></div>;
        })}
        <div className="grid grid-cols-2 gap-2"><Btn kind="line" disabled={front.quotes.length >= 6} onClick={() => set({ quotes: [...front.quotes, { words: "", name: "", role: "", school: "" }] })}>{t("Add one", "एक जोड़ें")}</Btn><Btn disabled={busy} onClick={() => void save()}>{t("Save", "सहेजें")}</Btn></div>
      </Fold>
    </div>
  );
}
