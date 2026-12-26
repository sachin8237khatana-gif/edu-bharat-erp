import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { blankSite, mapLink, type Site } from "@/lib/edubharat/studio";
import { saveSite, siteDesk } from "@/lib/edubharat/studio-api";
import { Area, Badge, Btn, Card, Check, Empty, Field, Fold, PageTitle, Waiting } from "./bits";
import { useCampus } from "./provider";
import { useBusy, useFill, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

/** The office writes the school's own web page here. Nothing is public until it presses the publish button. */
export function SiteDesk() {
  const { school, setSection } = useCampus();
  const { t } = useT();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(schoolId, () => siteDesk({ data: { schoolId } }));
  const [form, setForm] = useState<Site>(blankSite);
  const [consent, setConsent] = useState(false);
  const { busy, run } = useBusy();
  useFill(data && { site: { ...data.site, phone: data.site.phone || data.phone }, consent: data.published && data.site.photos.length > 0 }, (now) => { setForm(now.site); setConsent(now.consent); });
  if (error) return <><PageTitle title={t("School website", "स्कूल की वेबसाइट")} /><Empty>{error}</Empty></>;
  if (!data) return <Waiting label={tr("Opening the website desk")} />;
  const set = (next: Partial<Site>) => setForm({ ...form, ...next });
  const link = `${window.location.origin}/school/${data.org.replace(/\D/g, "")}`;
  const send = (published: boolean) => run(async () => {
    if (form.map && !mapLink(form.map)) throw new Error(t("Paste a Google Maps link.", "गूगल मैप का लिंक डालें।"));
    await saveSite({ data: { schoolId, published, consent, body: JSON.stringify(form) } });
    toast.success(published ? t("Your page is on the internet.", "आपका पेज इंटरनेट पर है।") : t("Saved. The page is not public.", "सहेजा। पेज सार्वजनिक नहीं है।"));
    await reload();
  });
  return (
    <div>
      <PageTitle title={t("School website", "स्कूल की वेबसाइट")}><Badge tone={data.published ? "green" : "plain"}>{data.published ? t("On the internet", "इंटरनेट पर है") : t("Not public", "सार्वजनिक नहीं")}</Badge></PageTitle>
      {!data.live ? <p className="mb-3 rounded-card bg-yellow-tint p-4">{t("You can write the page now. It can go public after Edu Bharat approves this school and gives it an Organization ID.", "पेज अभी लिख सकते हैं। सार्वजनिक तब होगा जब Edu Bharat स्कूल को मंज़ूर करके आईडी देगा।")}</p> : null}
      {data.published ? (
        <Card className="mb-3">
          <p className="break-all select-all">{link}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <a className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-green px-4 font-semibold text-green-ink" href={link} target="_blank" rel="noreferrer">{t("Open the page", "पेज खोलें")}<ExternalLink aria-hidden className="h-4 w-4" /></a>
            <a className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold" href={`https://wa.me/?text=${encodeURIComponent(`${school!.name}\n${link}`)}`} target="_blank" rel="noreferrer">{t("Share on WhatsApp", "व्हाट्सऐप पर भेजें")}</a>
          </div>
        </Card>
      ) : null}
      <Card>
        <div className="grid gap-2">
          <Field label={t("One line under the school's name", "स्कूल के नाम के नीचे एक लाइन")} maxLength={140} value={form.line} placeholder={t("Good teaching close to home", "घर के पास अच्छी पढ़ाई")} onChange={(event) => set({ line: event.target.value })} />
          <Area label={t("About the school", "स्कूल के बारे में")} rows={5} maxLength={2000} value={form.about} onChange={(event) => set({ about: event.target.value })} />
          <Area label={t("Facilities, one on each line", "सुविधाएँ, हर लाइन में एक")} maxLength={1200} value={form.facilities} placeholder={t("Science lab\nBus from 12 villages", "विज्ञान लैब\n12 गाँवों से बस")} onChange={(event) => set({ facilities: event.target.value })} />
        </div>
      </Card>
      <Fold title={t("Principal's message", "प्रधानाचार्य का संदेश")} hint={form.principal}>
        <div className="grid gap-2"><Field label={t("Name", "नाम")} maxLength={80} value={form.principal} onChange={(event) => set({ principal: event.target.value })} /><Area label={t("Message", "संदेश")} rows={5} maxLength={1500} value={form.message} onChange={(event) => set({ message: event.target.value })} /></div>
      </Fold>
      <Fold title={t("Results and admission", "परिणाम और प्रवेश")}>
        <div className="grid gap-2">
          <Area label={t("Results, one on each line. Ask a child's family before you write a name.", "परिणाम, हर लाइन में एक। बच्चे का नाम लिखने से पहले परिवार से पूछें।")} maxLength={1200} value={form.results} placeholder={t("Class 10, 2026: all 42 students passed", "कक्षा 10, 2026: सभी 42 विद्यार्थी पास")} onChange={(event) => set({ results: event.target.value })} />
          <Check label={t("Admissions are open: show the form button", "प्रवेश खुला है: फ़ॉर्म का बटन दिखाएँ")} on={form.admission} onChange={(admission) => set({ admission })} />
          {form.admission ? <Field label={t("Admission note", "प्रवेश की सूचना")} maxLength={300} value={form.admissionNote} placeholder={t("Nursery to class 9, session 2027-28", "नर्सरी से कक्षा 9, सत्र 2027-28")} onChange={(event) => set({ admissionNote: event.target.value })} /> : null}
          <Check label={t("Show the last 5 notices sent to everyone", "सबको भेजी पिछली 5 सूचनाएँ दिखाएँ")} on={form.notices} onChange={(notices) => set({ notices })} />
        </div>
      </Fold>
      <Fold title={t("Address and contact", "पता और संपर्क")} hint={form.phone}>
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2"><Field label={t("Address", "पता")} maxLength={300} value={form.address} onChange={(event) => set({ address: event.target.value })} /></div>
          <Field label={t("Phone", "फ़ोन")} inputMode="tel" maxLength={20} value={form.phone} onChange={(event) => set({ phone: event.target.value })} />
          <Field label={t("Email", "ईमेल")} type="email" maxLength={120} value={form.email} onChange={(event) => set({ email: event.target.value })} />
          <Field label={t("School timings", "स्कूल का समय")} maxLength={200} value={form.timings} placeholder={t("8 am to 2 pm", "सुबह 8 से 2 बजे")} onChange={(event) => set({ timings: event.target.value })} />
          <Field label={t("Google Maps link", "गूगल मैप लिंक")} maxLength={400} value={form.map} onChange={(event) => set({ map: event.target.value })} />
        </div>
      </Fold>
      <Fold title={t("Photos for the page", "पेज की तस्वीरें")} hint={t(`${form.photos.length} chosen, up to 12`, `${form.photos.length} चुनी, 12 तक`)}>
        {data.photos.length ? (
          <>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {data.photos.map((photo) => {
                const on = form.photos.includes(photo.id);
                return <button key={photo.id} type="button" aria-pressed={on} aria-label={photo.title || t("School photo", "स्कूल की तस्वीर")} onClick={() => { set({ photos: on ? form.photos.filter((id) => id !== photo.id) : [...form.photos, photo.id].slice(0, 12) }); if (!on) setConsent(false); }} className={`relative aspect-square overflow-hidden rounded-lg ${on ? "ring-4 ring-green" : ""}`}><img src={photo.thumb} alt="" className="h-full w-full object-cover" />{on ? <span className="absolute top-1 right-1 grid h-7 w-7 place-items-center rounded-full bg-green font-bold text-green-ink">{form.photos.indexOf(photo.id) + 1}</span> : null}</button>;
              })}
            </div>
            {form.photos.length ? <Check label={t("The family of every child in these photos has said yes to the internet", "इन तस्वीरों के हर बच्चे के परिवार ने इंटरनेट पर डालने की हाँ कही है")} on={consent} onChange={setConsent} /> : null}
          </>
        ) : <Empty action={<Btn kind="line" onClick={() => setSection("photos")}>{t("Open school photos", "स्कूल की तस्वीरें खोलें")}</Btn>}>{t("Add photos to the school album first.", "पहले स्कूल के एल्बम में तस्वीरें जोड़ें।")}</Empty>}
      </Fold>
      <Card className="sticky bottom-20 z-10 mt-3 border border-line md:bottom-4">
        <Btn className="w-full" disabled={busy || !data.live || form.about.trim().length < 20 || (form.photos.length > 0 && !consent)} onClick={() => void send(true)}>{data.published ? t("Update the public page", "सार्वजनिक पेज अपडेट करें") : t("Put it on the internet", "इंटरनेट पर डालें")}</Btn>
        <Btn className="mt-2 w-full" kind="line" disabled={busy} onClick={() => void send(false)}>{data.published ? t("Take the page down", "पेज हटा लें") : t("Save for later", "बाद के लिए सहेजें")}</Btn>
      </Card>
    </div>
  );
}
