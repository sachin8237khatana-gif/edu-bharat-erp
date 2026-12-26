import { Download, ImagePlus, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { drawPoster, FESTIVALS, POSTERS, SIZES, type Festival, type PosterInput, type PosterKind, type PosterSize, type PosterText } from "@/lib/edubharat/poster";
import { Area, Btn, Card, Check, Field, PageTitle, Pick, Tabs } from "./bits";
import { leaveDraft } from "./social-draft";
import { useCampus } from "./provider";
import { useBusy, useT } from "./use-load";
import { toast, tr } from "./words";

const COLORS = ["#145a41", "#22346f", "#8a1f3a", "#b45309", "#5b2a86", "#0b6b7a"];

function starter(kind: PosterKind, festival: Festival, hi: boolean, year: string, phone: string): PosterText {
  const foot = phone ? (hi ? `संपर्क ${phone}` : `Call ${phone}`) : "";
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  if (kind === "admission") return { heading: t("Admission open", "प्रवेश प्रारंभ"), name: t(`Session ${year}`, `सत्र ${year}`), big: "", lines: t("Nursery to class 12\nLimited seats", "नर्सरी से कक्षा 12\nसीमित सीटें"), foot };
  if (kind === "topper") return { heading: t("Class 10 board result", "कक्षा 10 बोर्ड परिणाम"), name: "", big: "", lines: t("Hearty congratulations from the whole school", "पूरे विद्यालय की ओर से हार्दिक बधाई"), foot };
  if (kind === "exam") return { heading: t("Exam dates", "परीक्षा तिथियाँ"), name: "", big: "", lines: "", foot };
  if (kind === "holiday") return { heading: t("School holiday", "विद्यालय में अवकाश"), name: "", big: "", lines: "", foot };
  if (kind === "event") return { heading: t("Parents' meeting", "अभिभावक बैठक"), name: "", big: "", lines: t("Please come on time", "कृपया समय पर पधारें"), foot };
  const wish: Record<Festival, [string, string]> = { tricolour: ["Happy Republic Day", "गणतंत्र दिवस की शुभकामनाएँ"], diwali: ["Happy Diwali", "शुभ दीपावली"], holi: ["Happy Holi", "होली की शुभकामनाएँ"], eid: ["Eid Mubarak", "ईद मुबारक"], christmas: ["Merry Christmas", "क्रिसमस की शुभकामनाएँ"], rangoli: ["Warm wishes", "हार्दिक शुभकामनाएँ"] };
  return { heading: t(...wish[festival]), name: "", big: "", lines: t("From all of us at the school", "समस्त विद्यालय परिवार की ओर से"), foot };
}

async function picture(source: string | File): Promise<ImageBitmap | null> {
  try { return await createImageBitmap(typeof source === "string" ? await (await fetch(source)).blob() : source, { imageOrientation: "from-image" }); } catch { return null; }
}

/** Posters in the school's own name, drawn on this phone. A photo used here is never uploaded. */
export function PosterDesk() {
  const { ws, school, setSection } = useCampus();
  const { hi, t } = useT();
  const year = school?.academicYear ?? "";
  const phone = school?.phone ?? "";
  const [kind, setKind] = useState<PosterKind>("admission");
  const [festival, setFestival] = useState<Festival>("tricolour");
  const [size, setSize] = useState<PosterSize>("post");
  const [color, setColor] = useState(COLORS.includes((school?.primaryColor ?? "").toLowerCase()) ? school!.primaryColor.toLowerCase() : COLORS[0]!);
  const [lang, setLang] = useState(hi ? "hi" : "en");
  const [text, setText] = useState(() => starter("admission", "tricolour", hi, year, phone));
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const [consent, setConsent] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { busy, run } = useBusy();
  const input: PosterInput = { kind, festival, size, color, school: school?.appDisplayName || school?.name || "", place: [school?.district, school?.stateName].filter(Boolean).join(", "), text, logo: null, photo };
  const latest = useRef(input);
  latest.current = input;
  useEffect(() => {
    let stop = false;
    void document.fonts?.load("800 60px Anek", "अa").catch(() => undefined).then(() => { if (!stop && canvas.current) drawPoster(canvas.current, latest.current); });
    return () => { stop = true; };
  }, [kind, festival, size, color, text, photo, school]);
  const pick = (next: PosterKind, fest = festival, language = lang) => { setKind(next); setFestival(fest); setText(starter(next, fest, language === "hi", year, phone)); if (next !== kind) { setPhoto(null); setConsent(false); if (next === "admission") void picture("/photos/yellow-room.webp").then(setPhoto); } };
  useEffect(() => { void picture("/photos/yellow-room.webp").then(setPhoto); }, []);
  const names: Record<PosterKind, string> = { admission: t("Admission", "प्रवेश"), topper: t("Topper", "टॉपर"), exam: t("Exam", "परीक्षा"), holiday: t("Holiday", "छुट्टी"), festival: t("Festival", "त्योहार"), event: t("Event", "कार्यक्रम") };
  const festNames: Record<Festival, string> = { tricolour: t("National day", "राष्ट्रीय पर्व"), diwali: t("Diwali", "दीपावली"), holi: t("Holi", "होली"), eid: t("Eid", "ईद"), christmas: t("Christmas", "क्रिसमस"), rangoli: t("Any festival", "कोई भी त्योहार") };
  const child = kind === "topper";
  const blocked = child && (!text.name.trim() || !consent);
  async function file(): Promise<File> {
    const big = document.createElement("canvas");
    drawPoster(big, latest.current, size === "a4" ? 2 : 1);
    const blob = await new Promise<Blob | null>((done) => big.toBlob(done, "image/png"));
    if (!blob) throw new Error(t("The poster could not be made on this phone.", "इस फ़ोन पर पोस्टर नहीं बना।"));
    return new File([blob], `${kind}-${ws.today}.png`, { type: "image/png" });
  }
  const download = () => run(async () => { const made = await file(); const url = URL.createObjectURL(made); const link = document.createElement("a"); link.href = url; link.download = made.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); });
  const share = () => run(async () => {
    const made = await file();
    if (!navigator.canShare?.({ files: [made] })) { toast(t("This browser cannot share a picture. Download it and send it.", "यह ब्राउज़र तस्वीर शेयर नहीं करता। डाउनलोड करके भेजें।")); return; }
    await navigator.share({ files: [made] }).catch((error: Error) => { if (error.name !== "AbortError") throw error; });
  });
  const post = () => run(async () => {
    const made = document.createElement("canvas");
    drawPoster(made, latest.current);
    leaveDraft([text.heading, text.name, text.big].filter(Boolean).join(", "), made.toDataURL("image/jpeg", 0.82));
    setSection("social");
  });
  const set = (next: Partial<PosterText>) => setText({ ...text, ...next });
  return (
    <div>
      <PageTitle title={t("Posters", "पोस्टर")} eyebrow={t("For WhatsApp, status and print", "व्हाट्सऐप, स्टेटस और प्रिंट के लिए")} />
      <Tabs items={POSTERS.map((id) => [id, names[id]] as const)} value={kind} onChange={(next) => pick(next)} />
      <div className="md:grid md:grid-cols-[minmax(0,22rem)_1fr] md:gap-6">
        <canvas ref={canvas} role="img" aria-label={`${names[kind]}: ${text.heading}`} className="mx-auto max-h-[62dvh] w-auto max-w-full rounded-xl shadow-lift md:max-h-none md:w-full" style={{ aspectRatio: `${SIZES[size][0]} / ${SIZES[size][1]}` }} />
        <Card className="mt-3 self-start md:mt-0">
          <div className="grid grid-cols-2 gap-2">
            {kind === "festival" ? <div className="col-span-2"><Pick label={t("Which festival", "कौन सा त्योहार")} items={FESTIVALS.map((id) => [id, festNames[id]] as const)} value={festival} onChange={(next) => pick("festival", next as Festival)} /></div> : null}
            <div className="col-span-2"><Field label={t("Heading", "शीर्षक")} maxLength={60} value={text.heading} onChange={(event) => set({ heading: event.target.value })} /></div>
            {kind === "topper" || kind === "admission" || kind === "exam" ? <Field label={child ? t("Student's name", "विद्यार्थी का नाम") : kind === "exam" ? t("Class", "कक्षा") : t("Session", "सत्र")} maxLength={50} value={text.name} onChange={(event) => set({ name: event.target.value })} /> : null}
            {kind === "topper" || kind === "holiday" || kind === "event" ? <Field label={child ? t("Marks", "अंक") : t("Date and time", "तारीख़ और समय")} maxLength={40} value={text.big} placeholder={child ? "96%" : ""} onChange={(event) => set({ big: event.target.value })} /> : null}
            <div className="col-span-2"><Area label={kind === "exam" ? t("One paper on each line, like: Hindi - 12 January", "हर लाइन में एक पेपर, जैसे: हिन्दी - 12 जनवरी") : t("Other lines", "बाक़ी बातें")} maxLength={500} value={text.lines} onChange={(event) => set({ lines: event.target.value })} /></div>
            <div className="col-span-2"><Field label={t("Bottom line", "नीचे की लाइन")} maxLength={60} value={text.foot} onChange={(event) => set({ foot: event.target.value })} /></div>
            <Pick label={t("Size", "साइज़")} items={[["post", t("WhatsApp post", "व्हाट्सऐप पोस्ट")], ["status", t("Status", "स्टेटस")], ["a4", t("A4 paper", "A4 काग़ज़")]]} value={size} onChange={(next) => setSize(next as PosterSize)} />
            <Pick label={t("Words in", "भाषा")} items={[["hi", "हिन्दी"], ["en", tr("English")]]} value={lang} onChange={(next) => { setLang(next); pick(kind, festival, next); }} />
          </div>
          {kind !== "holiday" && kind !== "festival" ? <div role="radiogroup" aria-label={t("Colour", "रंग")} className="mt-2 flex">{COLORS.map((value) => <button key={value} type="button" role="radio" aria-checked={color === value} aria-label={value} onClick={() => setColor(value)} className="grid h-11 w-11 place-items-center"><span className={`block h-8 w-8 rounded-full ${color === value ? "ring-2 ring-blue ring-offset-2 ring-offset-surface" : ""}`} style={{ background: value }} /></button>)}</div> : null}
          {child || kind === "admission" ? (
            <label className="relative mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 font-semibold"><ImagePlus aria-hidden className="h-5 w-5" />{child ? t("Student's photo", "विद्यार्थी की फ़ोटो") : t("School's photo", "स्कूल की फ़ोटो")}
              <input type="file" accept="image/*" aria-label={t("Poster photo", "पोस्टर की फ़ोटो")} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(event) => { const chosen = event.target.files?.[0]; event.target.value = ""; if (chosen) void picture(chosen).then((made) => { if (made) setPhoto(made); else toast.error(t("This photo could not be read.", "यह फ़ोटो नहीं खुली।")); }); }} />
            </label>
          ) : null}
          {child ? <Check label={t("The family has said yes to this poster", "परिवार ने इस पोस्टर के लिए हाँ कही है")} on={consent} onChange={setConsent} /> : null}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Btn disabled={busy || blocked} onClick={() => void share()}><Share2 aria-hidden className="h-5 w-5" />{t("Share", "भेजें")}</Btn>
            <Btn kind="line" disabled={busy || blocked} onClick={() => void download()}><Download aria-hidden className="h-5 w-5" />{t("Download", "डाउनलोड")}</Btn>
            <Btn kind="line" className="col-span-2" disabled={busy || blocked} onClick={() => void post()}>{t("Post on social media", "सोशल मीडिया पर पोस्ट करें")}</Btn>
          </div>
          {blocked ? <p className="mt-2 text-sm text-muted">{t("Write the student's name and tick the family's permission first.", "पहले विद्यार्थी का नाम लिखें और परिवार की अनुमति पर निशान लगाएँ।")}</p> : null}
        </Card>
      </div>
    </div>
  );
}
