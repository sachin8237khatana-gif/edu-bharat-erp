import { ArrowLeft, Camera, ImagePlus, Printer, ScanLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { bubbleAt, codeCells, MAX_QUESTIONS, readSheets, scoreOf, SHEET, type Read } from "@/lib/edubharat/omr";
import { classSort, percent } from "@/lib/edubharat/power";
import { omrList, omrToMarks, openOmr, removeOmr, saveOmrAnswers, saveOmrTest } from "@/lib/edubharat/studio-api";
import { Badge, Btn, Card, Check, Empty, Field, Fold, PageTitle, Pick, shortDay, Stat, Tabs, Waiting } from "./bits";
import { useCampus } from "./provider";
import { Sheet } from "./sheet";
import { fail, useBusy, useLoad, useT } from "./use-load";
import { toast, tr } from "./words";

type Open = Awaited<ReturnType<typeof openOmr>>;
type Row = Open["sheets"][number];

/** Tests on paper bubbles: print a sheet for each child, scan them with the phone, and send the marks to the register. */
export function OmrDesk() {
  const { ws, school } = useCampus();
  const { hi, t } = useT();
  const schoolId = school?.id ?? "";
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const [open, setOpen] = useState("");
  const [form, setForm] = useState({ title: "", subject: "", classLabel: labels.at(-1) ?? "", questions: "30", right: "1", minus: "0" });
  const { busy, run } = useBusy();
  const { data, error, reload } = useLoad(schoolId, () => omrList({ data: { schoolId } }), "omrList");
  if (open) return <OmrTest id={open} onBack={() => { setOpen(""); void reload(); }} />;
  return (
    <div>
      <PageTitle title={t("OMR answer sheets", "ओएमआर शीट")} eyebrow={t("Print on plain paper, check with this phone", "सादे काग़ज़ पर प्रिंट, इसी फ़ोन से जाँच")} />
      <Fold title={t("Make a new test", "नई परीक्षा बनाएँ")} open={data?.length === 0}>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("Test name", "परीक्षा का नाम")} value={form.title} placeholder={t("Weekly test 4", "साप्ताहिक टेस्ट 4")} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          <Field label={t("Subject", "विषय")} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
          <Pick label={t("Class", "कक्षा")} items={labels.map((label) => [label, label] as const)} value={form.classLabel} onChange={(classLabel) => setForm({ ...form, classLabel })} />
          <Field label={t(`Questions, up to ${MAX_QUESTIONS}`, `प्रश्न, ${MAX_QUESTIONS} तक`)} inputMode="numeric" value={form.questions} onChange={(event) => setForm({ ...form, questions: event.target.value })} />
          <Pick label={t("Marks for a right answer", "सही जवाब के अंक")} items={["1", "2", "3", "4", "5"].map((n) => [n, n] as const)} value={form.right} onChange={(right) => setForm({ ...form, right })} />
          <Pick label={t("Cut for a wrong answer", "ग़लत पर कटौती")} items={[["0", t("Nothing", "कुछ नहीं")], ["0.25", t("One fourth", "एक चौथाई")], ["0.33", t("One third", "एक तिहाई")], ["0.5", t("Half", "आधा")], ["1", t("Full", "पूरा")]]} value={form.minus} onChange={(minus) => setForm({ ...form, minus })} />
        </div>
        <Btn className="mt-3 w-full" disabled={busy || !form.title.trim() || !form.subject.trim() || !form.classLabel || !Number(form.questions)} onClick={() => void run(async () => {
          const made = await saveOmrTest({ data: { schoolId, title: form.title, subject: form.subject, classLabel: form.classLabel, questions: Number(form.questions), right: Number(form.right), minus: Number(form.minus), key: "" } });
          setOpen(made.id);
        })}>{t("Make the test", "परीक्षा बनाएँ")}</Btn>
      </Fold>
      {error ? <div className="mt-3"><Empty>{error}</Empty></div> : !data ? <div className="mt-3"><Waiting label={tr("Opening tests")} /></div> : (
        <div className="mt-3 grid gap-2">
          {data.map((row) => (
            <button key={row.id} type="button" onClick={() => setOpen(row.id)} className="flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 text-left shadow-lift active:bg-sunk">
              <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{tr(row.subject)}, {row.title}</span><span className="block text-sm text-muted">{t("Class", "कक्षा")} {row.classLabel}, {row.questions} {t("questions", "प्रश्न")}, {shortDay(row.at, hi)}</span></span>
              {row.key.includes("?") ? <Badge tone="yellow">{t("Key needed", "उत्तर कुंजी भरें")}</Badge> : <Badge tone={row.scanned ? "green" : "plain"}>{row.scanned} {t("scanned", "जाँची")}</Badge>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function OmrTest({ id, onBack }: { id: string; onBack: () => void }) {
  const { school } = useCampus();
  const { hi, t } = useT();
  const qc = useQueryClient();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(id, () => openOmr({ data: { schoolId, id } }));
  const [tab, setTab] = useState("key");
  const [key, setKey] = useState("");
  const [edit, setEdit] = useState<Row | null>(null);
  const [tell, setTell] = useState(false);
  const { busy, run } = useBusy();
  const savedKey = data?.test.key ?? "";
  useEffect(() => { setKey(savedKey); }, [savedKey]);
  const back = <button type="button" onClick={onBack} className="no-print mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-blue"><ArrowLeft aria-hidden className="h-5 w-5" />{t("All tests", "सभी परीक्षाएँ")}</button>;
  if (error) return <>{back}<Empty>{error}</Empty></>;
  if (!data) return <>{back}<Waiting label={tr("Opening the test")} /></>;
  const { test, sheets } = data;
  const done = sheets.filter((row) => row.answers);
  const doubt = done.filter((row) => !row.checked);
  const missing = [...key].filter((char) => char === "?").length;
  const wrongs = Array.from({ length: test.questions }, (_, index) => done.filter((row) => row.answers[index] !== key[index] && key[index] !== "x").length);
  return (
    <div>
      {back}
      <div className="no-print">
        <PageTitle title={`${tr(test.subject)}, ${test.title}`} eyebrow={`${t("Class", "कक्षा")} ${test.classLabel}, ${test.questions} ${t("questions", "प्रश्न")}, ${test.max} ${t("marks", "अंक")}${test.minus ? `, ${t("wrong answer cuts", "ग़लत पर")} ${test.minus * test.right}` : ""}`} />
        <Tabs items={[["key", t("1. Answer key", "1. उत्तर कुंजी")], ["print", t("2. Print", "2. प्रिंट")], ["scan", t("3. Scan", "3. स्कैन")], ["marks", t("4. Marks", "4. अंक")]]} value={tab} onChange={setTab} />
      </div>
      {tab === "key" ? (
        <>
          <p className="mb-2 text-sm text-muted">{t("Tap the right letter. Use the cross for a question you drop: everyone gets its marks.", "सही अक्षर दबाएँ। कोई प्रश्न हटाना हो तो क्रॉस दबाएँ, सबको उसके अंक मिलेंगे।")}</p>
          <div className="grid gap-x-6 rounded-card bg-surface px-3 py-1 shadow-lift sm:grid-cols-2">
            {[...key].map((mark, index) => (
              <div key={index} role="radiogroup" aria-label={t(`Question ${index + 1}`, `प्रश्न ${index + 1}`)} className="flex min-h-13 items-center gap-1.5 border-b border-line py-1 last:border-0">
                <span className="w-8 shrink-0 font-semibold tabular-nums">{index + 1}</span>
                {["A", "B", "C", "D", "x"].map((option) => (
                  <button key={option} type="button" role="radio" aria-checked={mark === option} aria-label={option === "x" ? t("Drop this question", "यह प्रश्न हटाएँ") : option} onClick={() => setKey(key.slice(0, index) + option + key.slice(index + 1))} className={`h-11 flex-1 rounded-full border font-semibold ${mark === option ? (option === "x" ? "border-berry bg-red-tint text-berry" : "border-navy bg-navy text-white") : "border-line text-muted"}`}>{option === "x" ? "✕" : option}</button>
                ))}
              </div>
            ))}
          </div>
          <Card className="sticky bottom-20 z-10 mt-3 border border-line md:bottom-4">
            <Btn className="w-full" disabled={busy || key === savedKey} onClick={() => void run(async () => { await saveOmrTest({ data: { schoolId, id, key } }); await reload(); toast.success(t("Answer key saved.", "उत्तर कुंजी सहेजी।")); if (!missing) setTab("print"); })}>{missing ? t(`Save, ${missing} still empty`, `सहेजें, ${missing} बाक़ी`) : t("Save answer key", "उत्तर कुंजी सहेजें")}</Btn>
          </Card>
        </>
      ) : tab === "print" ? <PrintSheets data={data} /> : tab === "scan" ? (
        <Scanner data={data} onSaved={reload} />
      ) : (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2">
            <Stat label={t("Scanned", "जाँची")} value={`${done.length}/${sheets.length}`} />
            <Stat label={t("Average", "औसत")} value={done.length ? `${percent(done.reduce((sum, row) => sum + Math.max(0, row.score ?? 0), 0) / done.length, test.max)}%` : "–"} tone="blue" />
            <Stat label={t("Look again", "फिर देखें")} value={doubt.length} tone={doubt.length ? "yellow" : "plain"} />
          </div>
          <div className="overflow-hidden rounded-card bg-surface shadow-lift">
            {[...sheets].sort((a, b) => Number(Boolean(b.answers && !b.checked)) - Number(Boolean(a.answers && !a.checked)) || (b.score ?? -999) - (a.score ?? -999)).map((row) => (
              <button key={row.learnerId} type="button" onClick={() => setEdit(row)} className="flex min-h-14 w-full items-center gap-3 border-b border-line px-4 py-2 text-left last:border-0 active:bg-sunk">
                <span className="w-7 shrink-0 text-sm text-muted tabular-nums">{row.rollNo}</span>
                <span className="min-w-0 flex-1 leading-tight font-medium">{row.name}</span>
                {row.answers && !row.checked ? <Badge tone="yellow">{t("Two marks in a row", "एक में दो निशान")}</Badge> : null}
                <strong className="tabular-nums">{row.score ?? "–"}</strong>
              </button>
            ))}
          </div>
          {done.length > 2 ? (
            <Fold title={t("Hardest questions", "सबसे कठिन प्रश्न")} hint={t("Most of the class got these wrong. Teach them again.", "ज़्यादातर बच्चों से ग़लत हुए। इन्हें फिर पढ़ाएँ।")}>
              {wrongs.map((n, index) => ({ n, index })).filter((row) => row.n > 0).sort((a, b) => b.n - a.n).slice(0, 6).map(({ n, index }) => (
                <div key={index} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0"><span className="w-24 shrink-0">{t("Question", "प्रश्न")} {index + 1}</span><span aria-hidden className="h-2.5 flex-1 overflow-hidden rounded-full bg-sunk"><span className="block h-full rounded-full bg-berry" style={{ width: `${percent(n, done.length)}%` }} /></span><span className="w-20 text-right text-sm tabular-nums">{n} {t("of", "/")} {done.length}</span></div>
              ))}
            </Fold>
          ) : null}
          <Card className="mt-3">
            <Check label={t("Tell the parents that marks are ready", "अभिभावकों को बताएँ कि अंक आ गए")} on={tell} onChange={setTell} />
            <Btn className="mt-1 w-full" disabled={busy || !done.length || Boolean(missing)} onClick={() => void run(async () => { const result = await omrToMarks({ data: { schoolId, id, tell } }); await qc.invalidateQueries({ queryKey: ["ws"] }); toast.success(hi ? `${result.saved} बच्चों के अंक रजिस्टर में गए।` : `${result.saved} marks are in the register.`); })}>{t("Send marks to the register", "अंक रजिस्टर में डालें")}</Btn>
            <p className="mt-2 text-sm text-muted">{missing ? t("Fill the whole answer key first.", "पहले पूरी उत्तर कुंजी भरें।") : t("The register keeps whole marks, so 11.5 becomes 12. A score below zero becomes 0.", "रजिस्टर में पूरे अंक रहते हैं: 11.5 का 12। शून्य से कम का 0।")}</p>
          </Card>
          <Btn className="mt-2 text-berry!" kind="ghost" disabled={busy} onClick={() => { if (window.confirm(t("Remove this test and its scanned sheets? Marks already in the register stay.", "यह परीक्षा और जाँची शीटें हटाएँ? रजिस्टर के अंक रहेंगे।"))) void run(async () => { await removeOmr({ data: { schoolId, id } }); onBack(); }); }}>{t("Remove this test", "यह परीक्षा हटाएँ")}</Btn>
        </>
      )}
      <Sheet open={Boolean(edit)} onOpenChange={(next) => { if (!next) setEdit(null); }} title={edit?.name ?? ""}>
        {edit ? <Answers row={edit} data={data} onDone={async () => { setEdit(null); await reload(); }} /> : null}
      </Sheet>
    </div>
  );
}

/** One child's answers, to correct by hand what the camera could not decide. */
function Answers({ row, data, onDone }: { row: Row; data: Open; onDone: () => Promise<void> }) {
  const { school } = useCampus();
  const { t } = useT();
  const { test } = data;
  const [answers, setAnswers] = useState(row.answers || "-".repeat(test.questions));
  const { busy, run } = useBusy();
  const result = scoreOf(answers, test.key, test.right, test.minus);
  return (
    <div>
      <p className="mb-2">{t(`${result.good} right, ${result.bad} wrong, ${result.blank} empty`, `${result.good} सही, ${result.bad} ग़लत, ${result.blank} ख़ाली`)}. <strong>{result.score} / {test.max}</strong></p>
      <div className="rounded-card bg-surface px-3">
        {[...answers].map((mark, index) => (
          <div key={index} className={`flex min-h-12 items-center gap-1.5 border-b border-line last:border-0 ${mark === "*" ? "bg-yellow-tint" : ""}`}>
            <span className="w-8 shrink-0 tabular-nums">{index + 1}</span>
            {[..."ABCD"].map((option) => <button key={option} type="button" aria-pressed={mark === option} aria-label={`${index + 1} ${option}`} onClick={() => setAnswers(answers.slice(0, index) + (mark === option ? "-" : option) + answers.slice(index + 1))} className={`h-10 flex-1 rounded-full border font-semibold ${mark === option ? (test.key[index] === option || test.key[index] === "x" ? "border-green bg-mint text-green" : "border-berry bg-red-tint text-berry") : test.key[index] === option ? "border-green text-green" : "border-line text-muted"}`}>{option}</button>)}
          </div>
        ))}
      </div>
      <Btn className="mt-3 w-full" disabled={busy} onClick={() => void run(async () => { await saveOmrAnswers({ data: { schoolId: school!.id, id: test.id, rows: [{ no: row.no, answers, checked: true }] } }); await onDone(); })}>{t("These answers are right", "ये जवाब सही हैं")}</Btn>
    </div>
  );
}

function PrintSheets({ data }: { data: Open }) {
  const { t } = useT();
  const { test, sheets, school } = data;
  return (
    <>
      <Card className="no-print mb-3">
        <h2 className="text-lg">{t(`${sheets.length} sheets, two on each page`, `${sheets.length} शीट, एक पेज पर दो`)}</h2>
        <p className="mt-1 text-sm text-muted">{t("Each sheet has the child's own name and code. Print at 100% size on A4, then cut along the middle. Children fill the circle fully with a blue or black pen.", "हर शीट पर बच्चे का अपना नाम और कोड है। A4 पर 100% साइज़ में प्रिंट करें और बीच से काटें। बच्चे नीले या काले पेन से गोला पूरा भरें।")}</p>
        <Btn className="mt-3 w-full" disabled={!sheets.length} onClick={() => window.print()}><Printer aria-hidden className="h-5 w-5" />{t("Print the sheets", "शीट प्रिंट करें")}</Btn>
      </Card>
      {!sheets.length ? <Empty>{t("No student is in this class.", "इस कक्षा में कोई विद्यार्थी नहीं है।")}</Empty> : null}
      <div className="omr-pages grid gap-3">
        {sheets.map((row) => <Paper key={row.learnerId} row={row} school={school} title={`${test.subject}, ${test.title}`} classLabel={test.classLabel} tag={test.tag} questions={test.questions} />)}
      </div>
    </>
  );
}

/** The printed sheet. Every black square, code box and circle comes from the same numbers the reader uses. */
function Paper({ row, school, title, classLabel, tag, questions }: { row: Row; school: string; title: string; classLabel: string; tag: number; questions: number }) {
  const { w, h, square, bubble } = SHEET;
  return (
    <svg viewBox={`-6 -6 ${w + 12} ${h + 12}`} role="img" aria-label={`${row.name}, ${title}`} className="omr-sheet w-full rounded-xl bg-white" fontFamily="Anek, sans-serif" fill="#111">
      {[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => <rect key={`${x}-${y}`} x={x! - square / 2} y={y! - square / 2} width={square} height={square} />)}
      <text x="8" y="2.4" fontSize="4.6" fontWeight="700">{school.slice(0, 48)}</text>
      <text x={w - 8} y="2.4" fontSize="4" textAnchor="end">{title.slice(0, 40)}</text>
      <text x="8" y="12.6" fontSize="6" fontWeight="700">{row.name.slice(0, 32)}</text>
      <text x={w - 8} y="12.6" fontSize="4.6" textAnchor="end">{tr("Class {0}{1}   Roll {2}", classLabel, row.section ? `-${row.section}` : "", row.rollNo || "–")}</text>
      <text x="2" y="25.2" fontSize="3">{tr("Fill one circle")}</text>
      <text x={w - 2} y="25.2" fontSize="3" textAnchor="end">{tr("Do not write here")}</text>
      {codeCells(tag, row.no).map((cell, index) => (cell.on ? <rect key={index} x={cell.x - cell.size / 2} y={cell.y - cell.size / 2} width={cell.size} height={cell.size} /> : null))}
      {Array.from({ length: questions }, (_, question) => {
        const first = bubbleAt(question, 0);
        return (
          <g key={question}>
            <text x={first.x - 5} y={first.y + 1.3} fontSize="3.8" fontWeight="600" textAnchor="end">{question + 1}</text>
            {[..."ABCD"].map((letter, option) => { const at = bubbleAt(question, option); return <g key={letter}><circle cx={at.x} cy={at.y} r={bubble / 2 - 0.12} fill="none" stroke="#444" strokeWidth="0.24" /><text x={at.x} y={at.y + 1} fontSize="2.8" textAnchor="middle" fill="#9a9a9a">{letter}</text></g>; })}
          </g>
        );
      })}
    </svg>
  );
}

/** The photo as grey dots, small enough to read in a moment on an old phone. */
function grayOf(source: CanvasImageSource, width: number, height: number, side = 1300) {
  const ratio = Math.min(1, side / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const draw = canvas.getContext("2d", { willReadFrequently: true })!;
  draw.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = draw.getImageData(0, 0, canvas.width, canvas.height);
  const gray = new Uint8Array(canvas.width * canvas.height);
  for (let index = 0; index < gray.length; index += 1) gray[index] = (data[index * 4]! * 77 + data[index * 4 + 1]! * 150 + data[index * 4 + 2]! * 29) >> 8;
  return { data: gray, width: canvas.width, height: canvas.height };
}

function Scanner({ data, onSaved }: { data: Open; onSaved: () => Promise<void> }) {
  const { school } = useCampus();
  const { t } = useT();
  const { test, sheets } = data;
  const schoolId = school!.id;
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState(false);
  const [last, setLast] = useState<{ name: string; score: number; again: boolean } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const seen = useRef(new Map<number, string>());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const { busy, run } = useBusy();

  async function accept(read: Read) {
    const row = sheets.find((item) => item.no === read.sheetNo);
    if (read.tag !== test.tag || !row) throw new Error(t("This sheet is from another test.", "यह शीट किसी और परीक्षा की है।"));
    if (seen.current.get(read.sheetNo) === read.answers) return;
    seen.current.set(read.sheetNo, read.answers);
    try { await saveOmrAnswers({ data: { schoolId, id: test.id, rows: [{ no: read.sheetNo, answers: read.answers, checked: false }] } }); } catch (error) { seen.current.delete(read.sheetNo); throw error; }
    setLast({ name: row.name, score: scoreOf(read.answers, test.key, test.right, test.minus).score, again: read.answers.includes("*") });
    setLog((old) => [row.learnerId, ...old.filter((item) => item !== row.learnerId)]);
    navigator.vibrate?.(60);
  }
  // The camera loop outlives a render, so it reads the newest of these instead of starting again.
  const latest = useRef({ accept, t });
  latest.current = { accept, t };

  useEffect(() => {
    if (!camera) return;
    let stop = false;
    let stream: MediaStream | null = null;
    let before = "";
    let timer = 0;
    const look = () => {
      const player = video.current;
      if (stop) return;
      if (player && player.videoWidth) {
        // The same answers twice in a row means the hand was steady and the picture was sharp.
        const found = readSheets(grayOf(player, player.videoWidth, player.videoHeight, 1100), test.questions);
        const now = found.map((read) => `${read.sheetNo}:${read.answers}`).join("|");
        if (found.length && now === before) for (const read of found) queue.current = queue.current.then(() => latest.current.accept(read)).catch(fail);
        before = now;
      }
      timer = window.setTimeout(look, 220);
    };
    void navigator.mediaDevices?.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } }).then(async (got) => {
      stream = got;
      if (stop || !video.current) { got.getTracks().forEach((track) => track.stop()); return; }
      video.current.srcObject = got;
      await video.current.play();
      look();
    }).catch(() => { setCamera(false); toast.error(latest.current.t("The camera did not open. Allow it in the browser, or use photos.", "कैमरा नहीं खुला। ब्राउज़र में अनुमति दें, या फ़ोटो चुनें।")); });
    if (!navigator.mediaDevices) { setCamera(false); toast.error(latest.current.t("This browser cannot open the camera here. Use photos.", "यह ब्राउज़र कैमरा नहीं खोल सकता। फ़ोटो चुनें।")); }
    return () => { stop = true; window.clearTimeout(timer); stream?.getTracks().forEach((track) => track.stop()); };
  }, [camera, test.questions]);

  async function photos(files: File[]) {
    let good = 0;
    const missed: string[] = [];
    for (const [index, file] of files.entries()) {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
      const found = bitmap ? readSheets(grayOf(bitmap, bitmap.width, bitmap.height, 1700), test.questions) : [];
      for (const read of found) { await accept(read); good += 1; }
      if (!found.length) missed.push(String(index + 1));
    }
    if (good) toast.success(t(`${good} ${good === 1 ? "sheet" : "sheets"} read.`, `${good} शीट पढ़ी।`));
    if (missed.length) toast.error(t(`No sheet found in photo ${missed.join(", ")}. All four black corners must be in the photo.`, `फ़ोटो ${missed.join(", ")} में शीट नहीं मिली। चारों काले कोने दिखने चाहिए।`));
    await onSaved();
  }
  const done = new Set([...sheets.filter((row) => row.answers).map((row) => row.learnerId), ...log]);
  return (
    <>
      <p className="mb-3 text-lg"><strong className="tabular-nums">{done.size}</strong> {t(`of ${sheets.length} sheets done`, `/ ${sheets.length} शीट हो गई`)}</p>
      {camera ? (
        <div className="overflow-hidden rounded-card bg-black">
          <video ref={video} muted playsInline className="max-h-[58dvh] w-full object-contain" />
          <p aria-live="polite" className={`p-3 text-center text-lg leading-tight font-semibold ${last ? "bg-green text-green-ink" : "text-white"}`}>{last ? `${last.name}: ${last.score}${last.again ? `, ${t("look again", "फिर देखें")}` : ""}` : t("Show one sheet. Keep all four black corners inside.", "एक शीट दिखाएँ। चारों काले कोने अंदर रखें।")}</p>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <Btn className="min-h-14" onClick={() => { setLast(null); setCamera(true); }}><ScanLine aria-hidden className="h-5 w-5" />{t("Scan with the camera", "कैमरे से स्कैन करें")}</Btn>
          <label className={`relative flex min-h-14 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 font-semibold ${busy ? "opacity-45" : ""}`}><ImagePlus aria-hidden className="h-5 w-5" />{busy ? t("Reading…", "पढ़ रहे हैं…") : t("Choose photos", "फ़ोटो चुनें")}
            <input type="file" accept="image/*" multiple disabled={busy} aria-label={t("Choose photos", "फ़ोटो चुनें")} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ""; if (files.length) void run(() => photos(files)); }} />
          </label>
        </div>
      )}
      {camera ? <Btn className="mt-3 w-full" kind="line" onClick={() => { setCamera(false); void queue.current.then(onSaved); }}><Camera aria-hidden className="h-5 w-5" />{t("Stop scanning", "स्कैन बंद करें")}</Btn> : null}
      {test.key.includes("?") ? <p className="mt-3 rounded-xl bg-yellow-tint p-3 text-sm">{t("The answer key is not full yet. You can scan now; the marks come once the key is filled.", "उत्तर कुंजी अभी पूरी नहीं है। स्कैन अभी कर सकते हैं, अंक कुंजी भरने पर आएँगे।")}</p> : null}
      {done.size && done.size < sheets.length ? <Fold title={t("Still to scan", "बाक़ी शीटें")} hint={String(sheets.length - done.size)}><p>{sheets.filter((row) => !done.has(row.learnerId)).map((row) => row.name).join(", ")}</p></Fold> : null}
    </>
  );
}
