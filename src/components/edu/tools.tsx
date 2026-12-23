import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Btn, Card, Field, PageTitle } from "./bits";
import { useCampus } from "./provider";
import {
  DOC_CATEGORIES,
  STUDENT_FIELDS,
  applyFeeMap,
  applyMarkMap,
  applyStaffMap,
  applyStudentMap,
  FEE_FIELDS,
  guessFieldMap,
  guessStudentMap,
  IMPORT_ALIASES,
  MARK_FIELDS,
  maskSensitive,
  parseCsv,
  smsLink,
  STAFF_FIELDS,
  toCsv,
  upiUri,
  whatsAppLink,
  zipStore,
  type FeeField,
  type MarkField,
  type StudentDraft,
  type StudentField,
  type StaffField,
} from "@/lib/edubharat/office";
import {
  aiDesk,
  cardCode,
  confirmScan,
  exportBackup,
  importStudents,
  importDeskData,
  listDocuments,
  markBulk,
  markQr,
  openDocument,
  restoreBackup,
  reviewDocument,
  saveAiPrompt,
  saveAiProvider,
  saveUpi,
  scanHistory,
  scanRegister,
  setSchoolState,
  uploadDocument,
} from "@/lib/edubharat/office-api";
import { enqueuePaper } from "@/lib/edubharat/paper-queue";

async function qrImage(text: string): Promise<string> {
  const mod = (await import("qrcode")) as { toDataURL: (value: string, opts: { margin: number; width: number }) => Promise<string> };
  return mod.toDataURL(text, { margin: 1, width: 180 });
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });
}

async function prepareFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) return readFile(file);
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return readFile(file);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function RegisterScan() {
  const { school, ws } = useCampus();
  const [rows, setRows] = useState<StudentDraft[]>([]);
  const [batchId, setBatchId] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<{ at: string; name: string; status: string }[]>([]);
  const qc = useQueryClient();
  if (!school || (ws.profile.activeRole !== "school" && ws.profile.activeRole !== "teacher")) return null;
  const campus = school;

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const images: string[] = [];
      for (const file of Array.from(files).slice(0, 5)) images.push(await prepareFile(file));
      const result = await scanRegister({ data: { schoolId: campus.id, images } });
      if (!result.ok) {
        toast.error(result.error);
        setRows(result.drafts);
        return;
      }
      setBatchId(result.batchId);
      setRows(result.drafts);
      if (!result.drafts.length) toast("No names were read. Try a closer photo.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Scan failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-3">
      <h2 className="font-display text-2xl">Register scanner</h2>
      <p className="mt-1 text-sm text-muted">
        Photograph a paper admission form or a register page. Check every name before it is saved. Nothing is added to the student list until you confirm.
      </p>
      <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-full bg-green px-4 text-sm text-green-ink">
        {busy ? "Reading…" : "Camera or files"}
        <input className="sr-only" type="file" accept="image/*" capture="environment" multiple disabled={busy} onChange={(event) => void onFiles(event.target.files)} />
      </label>
      {rows.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="text-muted">
                {["Name", "Father", "Mother", "DOB", "Gender", "Class", "Village", "Phone", "Previous school"].map((label) => <th key={label} className="px-1 py-2 font-medium">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.name}-${index}`}>
                  {(["name", "fatherName", "motherName", "dob", "gender", "classLabel", "address", "phone", "previousSchool"] as const).map((key) => (
                    <td key={key} className="px-1 py-1">
                      <input
                        className="min-h-11 w-full rounded-xl border border-line bg-bg px-2"
                        value={row[key]}
                        onChange={(event) => setRows((prev) => prev.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: event.target.value } : item))}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            The paper has a guardian signature, or the office already has consent.
          </label>
          {ws.profile.activeRole === "school" ? (
            <Btn className="mt-2" disabled={!consent || busy} onClick={() => {
              setBusy(true);
              void confirmScan({ data: { schoolId: campus.id, batchId, rows, consent: true } })
                .then(async (result) => {
                  toast(`Saved ${result.saved} students`);
                  setRows([]);
                  await qc.invalidateQueries({ queryKey: ["ws"] });
                })
                .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not save"))
                .finally(() => setBusy(false));
            }}>Save confirmed rows</Btn>
          ) : <p className="mt-2 text-sm text-muted">A school office login confirms the rows. Teachers can read and correct them here.</p>}
        </div>
      ) : null}
      <Btn className="mt-3" kind="ghost" onClick={() => void scanHistory({ data: { schoolId: campus.id } }).then(setHistory).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "No history"))}>Scan history</Btn>
      {history.map((item) => <p key={`${item.at}-${item.name}`} className="text-sm text-muted">{item.at.slice(0, 16)} · {item.name || "page"} · {item.status}</p>)}
    </Card>
  );
}

export function DataDesk() {
  const { school, ws } = useCampus();
  const qc = useQueryClient();
  const [headers, setHeaders] = useState<string[]>([]);
  const [table, setTable] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<number, StudentField | "">>({});
  const [consent, setConsent] = useState(false);
  const [report, setReport] = useState("");
  if (!school) return null;
  const campus = school;
  const preview = table.length ? applyStudentMap(table, mapping) : { drafts: [], issues: [] };

  function loadCsv(file: File | undefined) {
    if (!file) return;
    void file.text().then((text) => {
      const parsed = parseCsv(text);
      setTable(parsed);
      setHeaders(parsed[0] ?? []);
      setMapping(guessStudentMap(parsed[0] ?? []));
      setReport("");
    });
  }

  function exportStudents() {
    const rows = ws.learners.filter((learner) => learner.schoolId === campus.id).map((learner) => [
      learner.name, learner.classLabel, learner.section, learner.rollNo, learner.guardianName, learner.guardianPhone, learner.motherName, learner.dob, learner.address,
    ]);
    download("students.csv", new Blob([toCsv(["name", "class", "section", "roll", "guardian", "phone", "mother", "dob", "address"], rows)], { type: "text/csv" }));
  }

  function exportFees() {
    const rows = ws.invoices.filter((row) => row.schoolId === campus.id && row.status !== "paid").map((row) => {
      const learner = ws.learners.find((item) => item.id === row.learnerId);
      return [learner?.name ?? "", learner?.guardianPhone ?? "", row.title, String(row.amountPaise / 100)];
    });
    download("fee-defaulters.csv", new Blob([toCsv(["student", "phone", "title", "rupees"], rows)], { type: "text/csv" }));
  }

  function exportAttendance() {
    const rows = ws.attendance.filter((row) => row.schoolId === campus.id).map((row) => {
      const learner = ws.learners.find((item) => item.id === row.learnerId);
      return [learner?.name ?? "", row.day, row.status];
    });
    download("attendance.csv", new Blob([toCsv(["student", "day", "status"], rows)], { type: "text/csv" }));
  }

  return (
    <div>
      <PageTitle title="Data on this computer" />
      <p className="mb-3 max-w-2xl text-sm text-muted">
        CSV files open in Excel. Map the columns, read the skipped rows, then save. A backup file moves the register between a phone and a computer without a network. Paper files are not inside the backup.
      </p>
      <Card>
        <h2 className="font-display text-2xl">Import students</h2>
        <input className="mt-2 block text-sm" type="file" accept=".csv,text/csv" onChange={(event) => loadCsv(event.target.files?.[0])} />
        {headers.length ? (
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {headers.map((header, index) => (
              <label key={`${header}-${index}`} className="text-sm">
                <span className="text-muted">{header || `Column ${index + 1}`}</span>
                <select className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-bg px-3" value={mapping[index] ?? ""} onChange={(event) => setMapping((prev) => ({ ...prev, [index]: event.target.value as StudentField | "" }))}>
                  <option value="">Skip</option>
                  {STUDENT_FIELDS.map((field) => <option key={field} value={field}>{field}</option>)}
                </select>
              </label>
            ))}
          </div>
        ) : null}
        {table.length ? (
          <div className="mt-3 text-sm">
            <p>{preview.drafts.length} rows ready. {preview.issues.length} skipped.</p>
            {preview.issues.slice(0, 8).map((issue) => <p key={`${issue.row}-${issue.message}`} className="text-marigold">Row {issue.row}: {issue.message}</p>)}
            <label className="mt-2 flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              This file is the school's own register and consent is on the paper.
            </label>
            <Btn disabled={!consent} onClick={() => void importStudents({ data: { schoolId: school.id, rows: preview.drafts, consent: true } }).then(async (result) => {
              setReport(`Saved ${result.saved}. Skipped ${result.skipped.length}. ${result.skipped.slice(0, 5).join(" · ")}`);
              await qc.invalidateQueries({ queryKey: ["ws"] });
            }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Import failed"))}>Save ready rows</Btn>
            {report ? <p className="mt-2">{report}</p> : null}
          </div>
        ) : null}
      </Card>
      <DeskImport schoolId={school.id} />
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Export and print</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn kind="line" onClick={exportStudents}>Student list</Btn>
          <Btn kind="line" onClick={exportFees}>Fee defaulters</Btn>
          <Btn kind="line" onClick={exportAttendance}>Attendance</Btn>
          <Btn kind="line" onClick={() => {
            const rows = ws.scores.filter((row) => row.schoolId === school.id).map((row) => {
              const learner = ws.learners.find((item) => item.id === row.learnerId);
              const exam = ws.assessments.find((item) => item.id === row.assessmentId);
              return [learner?.name ?? "", exam?.title ?? "", exam?.subject ?? "", String(row.marks), String(exam?.maxMarks ?? "")];
            });
            download("marks.csv", new Blob([toCsv(["student", "exam", "subject", "marks", "max"], rows)], { type: "text/csv" }));
          }}>Marks</Btn>
          <Btn kind="line" onClick={() => window.print()}>Print this page</Btn>
        </div>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Backup and restore</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn kind="line" onClick={() => void exportBackup({ data: { schoolId: school.id } }).then((file) => download("edu-bharat-backup.json", new Blob([JSON.stringify(file)], { type: "application/json" }))).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Backup failed"))}>Download backup</Btn>
        </div>
        <input className="mt-3 block text-sm" type="file" accept="application/json" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          void file.text().then((json) => restoreBackup({ data: { schoolId: school.id, json, consent: true } })).then(async (result) => {
            toast(`Restored ${result.saved} students, ${result.attendance} attendance rows, ${result.invoices} fee rows`);
            await qc.invalidateQueries({ queryKey: ["ws"] });
          }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Restore failed"));
        }} />
        <p className="mt-2 text-xs text-muted">Restore adds students. It does not delete the ones already here. Tick is implied by choosing the file: only restore a backup from this school.</p>
      </Card>
    </div>
  );
}

export function PaperVault({ learnerId }: { learnerId: string }) {
  const { school, ws } = useCampus();
  const [docs, setDocs] = useState<Awaited<ReturnType<typeof listDocuments>>>([]);
  const [category, setCategory] = useState<(typeof DOC_CATEGORIES)[number]>("photo");
  const desk = ws.profile.activeRole === "school";
  useEffect(() => {
    if (!school) return;
    void listDocuments({ data: { schoolId: school.id, learnerId } }).then(setDocs).catch(() => setDocs([]));
  }, [school, learnerId]);
  if (!school) return null;
  const campus = school;
  const missing = DOC_CATEGORIES.filter((item) => item !== "other" && !docs.some((doc) => doc.category === item && doc.status !== "rejected"));

  async function send(file: File) {
    const dataUrl = await prepareFile(file);
    const payload = { schoolId: campus.id, learnerId, category, fileName: file.name, mime: file.type, dataUrl };
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      await enqueuePaper(payload);
      toast("Saved on this phone. It uploads when the network returns.");
      return;
    }
    await uploadDocument({ data: payload });
    setDocs(await listDocuments({ data: { schoolId: campus.id, learnerId } }));
  }

  async function downloadAll() {
    const files: { name: string; data: Uint8Array }[] = [];
    for (const doc of docs) {
      const opened = await openDocument({ data: { schoolId: campus.id, documentId: doc.id } });
      const payload = opened.dataUrl.split(",")[1] ?? "";
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      files.push({ name: `${doc.category}-${opened.fileName}`, data: bytes });
    }
    const zip = zipStore(files);
    download("papers.zip", new Blob([zip.slice()], { type: "application/zip" }));
  }

  return (
    <div>
      <PageTitle title="Papers" />
      {missing.length ? <p className="mb-3 text-sm text-marigold">Still missing: {missing.join(", ").replaceAll("_", " ")}</p> : <p className="mb-3 text-sm text-muted">The checklist has a file in every main category.</p>}
      <Card>
        <label className="text-sm">
          <span className="text-muted">Type</span>
          <select className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-bg px-3" value={category} onChange={(event) => setCategory(event.target.value as (typeof DOC_CATEGORIES)[number])}>
            {DOC_CATEGORIES.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-4 text-sm">
          Camera or file
          <input className="sr-only" type="file" accept="image/*,application/pdf" capture="environment" onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void send(file).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Upload failed"));
          }} />
        </label>
        <p className="mt-2 text-xs text-muted">JPG, PNG, or PDF, up to 1.2 MB. Photos are made smaller on this device. The file is private to this school. Aadhaar-style numbers in the name are hidden.</p>
      </Card>
      {docs.map((doc) => (
        <Card key={doc.id} className="mt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-medium">{doc.category.replaceAll("_", " ")}</p>
              <p className="text-sm text-muted">{maskSensitive(doc.fileName)} · {doc.status}</p>
              {doc.rejectionReason ? <p className="text-sm text-marigold">{doc.rejectionReason}</p> : null}
            </div>
            <span className={`rounded-full px-3 py-1 text-xs ${doc.status === "verified" ? "bg-green text-green-ink" : "border border-line"}`}>{doc.status}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn kind="line" onClick={() => void openDocument({ data: { schoolId: school.id, documentId: doc.id } }).then((opened) => {
              const link = document.createElement("a");
              link.href = opened.dataUrl;
              link.download = opened.fileName;
              link.click();
            }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not open"))}>Download</Btn>
            {desk && doc.status === "pending" ? (
              <>
                <Btn kind="line" onClick={() => void reviewDocument({ data: { schoolId: school.id, documentId: doc.id, status: "verified", reason: "" } }).then(() => listDocuments({ data: { schoolId: school.id, learnerId } })).then(setDocs)}>Verify</Btn>
                <Btn kind="ghost" onClick={() => {
                  const reason = window.prompt("Why is this rejected?") ?? "";
                  if (!reason.trim()) return;
                  void reviewDocument({ data: { schoolId: school.id, documentId: doc.id, status: "rejected", reason } }).then(() => listDocuments({ data: { schoolId: school.id, learnerId } })).then(setDocs);
                }}>Reject</Btn>
              </>
            ) : null}
          </div>
        </Card>
      ))}
      <div className="mt-3 flex flex-wrap gap-2">
        {docs.length ? <Btn kind="line" onClick={() => void downloadAll().catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not zip"))}>Download folder</Btn> : null}
      </div>
    </div>
  );
}

export function PrintCenter() {
  const { school, ws, learner, save } = useCampus();
  const [picked, setPicked] = useState(learner?.id ?? "");
  const child = ws.learners.find((item) => item.id === picked) ?? learner;
  const [code, setCode] = useState("");
  const [qr, setQr] = useState("");
  useEffect(() => {
    if (!school || !child) return;
    void cardCode({ data: { schoolId: school.id, learnerId: child.id } }).then(async (result) => {
      setCode(result.code);
      setQr(await qrImage(result.code));
    }).catch(() => undefined);
  }, [school, child]);
  if (!school || !child) return <p className="text-sm">Choose a student first.</p>;
  const scores = ws.scores.filter((row) => row.learnerId === child.id);
  const present = ws.attendance.filter((row) => row.learnerId === child.id && row.status === "present").length;
  const total = ws.attendance.filter((row) => row.learnerId === child.id).length;
  const invoice = ws.invoices.find((row) => row.learnerId === child.id && row.status !== "paid");
  const pay = invoice && school.upiId ? upiUri(school.upiId, school.upiName || school.name, invoice.amountPaise / 100, invoice.title) : null;
  return (
    <div>
      <PageTitle title="Printouts" />
      <div className="mb-3 flex flex-wrap items-center gap-2 no-print">
        <select className="min-h-11 rounded-2xl border border-line bg-bg px-3" value={child.id} onChange={(event) => {
          setPicked(event.target.value);
          void save({ type: "profile", activeLearnerId: event.target.value });
        }}>
          {ws.learners.filter((item) => item.schoolId === school.id).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <Btn onClick={() => window.print()}>Print or save PDF</Btn>
      </div>
      <Card>
        <p className="text-xs tracking-wide text-marigold uppercase">{school.name}</p>
        <h2 className="font-display text-3xl">{child.name}</h2>
        <p className="text-sm">Class {child.classLabel}-{child.section} · Roll {child.rollNo}</p>
        <p className="text-sm text-muted">{child.guardianName}{child.motherName ? ` · ${child.motherName}` : ""}{child.address ? ` · ${child.address}` : ""}</p>
        <p className="mt-2 text-sm">Attendance marked present {present} of {total || 0} recorded days.</p>
        {scores.map((score) => {
          const exam = ws.assessments.find((item) => item.id === score.assessmentId);
          return <p key={score.id} className="text-sm">{exam?.title}: {score.marks}/{exam?.maxMarks}</p>;
        })}
        {qr ? <img src={qr} alt="" className="mt-3 h-36 w-36" /> : null}
        <p className="mt-1 break-all text-xs text-muted">{code}</p>
        <p className="mt-2 text-xs text-muted">This card is a school printout, not a government identity card.</p>
      </Card>
      {invoice ? (
        <Card className="mt-3">
          <h2 className="font-display text-2xl">Fee note</h2>
          <p>{invoice.title} · ₹{invoice.amountPaise / 100}</p>
          <p className="text-sm text-muted">Edu Bharat does not collect this money. {pay ? "The QR opens the school's own UPI app." : "Add the school UPI id before a payment QR can be printed."}</p>
          {pay ? <PayQr uri={pay} /> : null}
        </Card>
      ) : null}
    </div>
  );
}

function PayQr({ uri }: { uri: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => { void qrImage(uri).then(setSrc); }, [uri]);
  if (!src) return null;
  return <img src={src} alt="UPI QR" className="mt-3 h-36 w-36" />;
}

export function AttendanceExtra({ learnerIds }: { learnerIds: string[] }) {
  const { school } = useCampus();
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  if (!school) return null;
  return (
    <Card className="mt-3">
      <h2 className="font-display text-2xl">Fast attendance</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        <Btn kind="line" onClick={() => void markBulk({ data: { schoolId: school.id, learnerIds, status: "present" } }).then(() => qc.invalidateQueries({ queryKey: ["ws"] })).then(() => toast("Marked present")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not mark"))}>All present</Btn>
      </div>
      <Field label="QR code text" value={code} onChange={(event) => setCode(event.target.value)} />
      <Btn className="mt-2" kind="line" onClick={() => void markQr({ data: { schoolId: school.id, code } }).then(() => qc.invalidateQueries({ queryKey: ["ws"] })).then(() => toast("Present")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "QR was not accepted"))}>Mark this QR</Btn>
      <p className="mt-2 text-xs text-muted">Point the phone at a printed card if the browser can read QR, or type the code under the card. The code is signed and only works for this school.</p>
      <QrCamera onCode={(value) => { setCode(value); void markQr({ data: { schoolId: school.id, code: value } }).then(() => toast("Present")).catch(() => undefined); }} />
    </Card>
  );
}

function QrCamera({ onCode }: { onCode: (value: string) => void }) {
  const [on, setOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCodeRef = useState({ current: onCode })[0];
  onCodeRef.current = onCode;
  useEffect(() => {
    if (!on) return;
    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    const video = videoRef.current;
    if (!Detector || !video) return;
    let stop = false;
    let stream: MediaStream | null = null;
    const detector = new Detector({ formats: ["qr_code"] });
    void navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then((media) => {
      stream = media;
      video.srcObject = media;
      void video.play();
      const tick = () => {
        if (stop) return;
        void detector.detect(video).then((codes) => {
          if (codes[0]?.rawValue) onCodeRef.current(codes[0].rawValue);
          else requestAnimationFrame(tick);
        }).catch(() => requestAnimationFrame(tick));
      };
      requestAnimationFrame(tick);
    }).catch(() => undefined);
    return () => {
      stop = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [on, onCodeRef]);
  return (
    <div className="mt-2">
      <Btn kind="ghost" onClick={() => setOn((value) => !value)}>{on ? "Stop camera" : "Open camera"}</Btn>
      {on ? <video ref={videoRef} className="mt-2 max-h-48 w-full rounded-2xl bg-ink" muted playsInline /> : null}
    </div>
  );
}

export function FeeTools() {
  const { school, ws } = useCampus();
  const [upi, setUpi] = useState(school?.upiId ?? "");
  const [name, setName] = useState(school?.upiName ?? school?.name ?? "");
  const qc = useQueryClient();
  if (!school) return null;
  const pending = ws.invoices.filter((row) => row.schoolId === school.id && row.status !== "paid");
  return (
    <Card className="mt-3">
      <h2 className="font-display text-2xl">Parent alerts</h2>
      <p className="text-sm text-muted">These open WhatsApp or the phone's message app. Edu Bharat does not send SMS from a gateway.</p>
      <div className="mt-2 grid gap-2 md:grid-cols-2">
        <Field label="School UPI id" value={upi} onChange={(event) => setUpi(event.target.value)} />
        <Field label="Name on UPI" value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <Btn className="mt-2" kind="line" onClick={() => void saveUpi({ data: { schoolId: school.id, upiId: upi, upiName: name } }).then(() => qc.invalidateQueries({ queryKey: ["ws"] })).then(() => toast("UPI saved")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not save"))}>Save UPI</Btn>
      {pending.slice(0, 6).map((invoice) => {
        const learner = ws.learners.find((item) => item.id === invoice.learnerId);
        const text = `${school.name}: ${invoice.title} of Rs ${invoice.amountPaise / 100} is still open for ${learner?.name ?? "the student"}.`;
        const wa = learner ? whatsAppLink(learner.guardianPhone, text) : null;
        const sms = learner ? smsLink(learner.guardianPhone, text) : null;
        return (
          <p key={invoice.id} className="mt-2 text-sm">
            {learner?.name}: {wa ? <a className="underline" href={wa}>WhatsApp</a> : "no phone"}
            {sms ? <> · <a className="underline" href={sms}>SMS</a></> : null}
          </p>
        );
      })}
    </Card>
  );
}

export function AiSettings() {
  const { ws } = useCampus();
  const [desk, setDesk] = useState<Awaited<ReturnType<typeof aiDesk>> | null>(null);
  const [form, setForm] = useState({ providerName: "openai", baseUrl: "https://api.openai.com/v1", apiKey: "", model: "", alias: "smart_teacher", priority: "10" });
  const [prompt, setPrompt] = useState("");
  const [promptKey, setPromptKey] = useState("smart_teacher");
  useEffect(() => { void aiDesk().then(setDesk).catch(() => setDesk(null)); }, []);
  if (!ws.profile.isPlatformAdmin) return <p>This account is not a platform administrator.</p>;
  return (
    <div>
      <PageTitle title="AI gateway" />
      <p className="mb-3 max-w-2xl text-sm text-muted">
        Keys are encrypted on the server and are never sent back to this screen. If the host has not set a secret, the built-in teacher still uses the platform key and a new key cannot be saved. School AI calls go through this gateway, with a daily cap, and try the next provider on a busy or failed response.
      </p>
      <Card>
        <p className="text-sm">{desk?.canStoreKeys ? "Key storage is on." : "Key storage is off until EDU_BHARAT_KEY_SECRET is set on the host."}</p>
        {(desk?.providers ?? []).map((provider) => (
          <p key={provider.id} className="mt-2 text-sm">{provider.priority}. {provider.name} · {provider.hint} · {provider.baseUrl}</p>
        ))}
        {(desk?.models ?? []).map((model) => <p key={`${model.providerId}-${model.alias}`} className="text-sm text-muted">{model.alias} → {model.model}</p>)}
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          <Field label="Provider" value={form.providerName} onChange={(event) => setForm({ ...form, providerName: event.target.value })} />
          <Field label="HTTPS base URL" value={form.baseUrl} onChange={(event) => setForm({ ...form, baseUrl: event.target.value })} />
          <Field label="API key" type="password" value={form.apiKey} onChange={(event) => setForm({ ...form, apiKey: event.target.value })} />
          <Field label="Model" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} />
          <Field label="Alias" value={form.alias} onChange={(event) => setForm({ ...form, alias: event.target.value })} />
          <Field label="Priority" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })} />
        </div>
        <Btn className="mt-2" onClick={() => void saveAiProvider({ data: { ...form, priority: Number(form.priority) } }).then(() => aiDesk()).then((next) => { setDesk(next); setForm({ ...form, apiKey: "" }); toast("Provider saved"); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not save"))}>Save provider</Btn>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Prompt</h2>
        <Field label="Key" value={promptKey} onChange={(event) => setPromptKey(event.target.value)} />
        <textarea className="mt-2 min-h-28 w-full rounded-2xl border border-line bg-bg px-3 py-2" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Use {{classLabel}}, {{stream}}, {{lang}}" />
        <Btn className="mt-2" kind="line" onClick={() => void saveAiPrompt({ data: { promptKey, template: prompt } }).then(() => toast("Prompt saved")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not save"))}>Save prompt</Btn>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Usage</h2>
        <p className="text-xs text-muted">Token counts are what the provider returns. A rupee cost is not invented here.</p>
        {(desk?.usage ?? []).map((row) => <p key={`${row.schoolId}-${row.model}`} className="text-sm">{row.schoolId.slice(0, 8)} · {row.model} · {row.calls} calls · {row.tokens} tokens</p>)}
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Campuses</h2>
        {(ws.directory ?? []).map((row) => (
          <div key={row.id} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span>{row.name}</span>
            <Btn kind="line" onClick={() => void setSchoolState({ data: { schoolId: row.id, status: "suspended", cap: 200 } }).then(() => toast("Suspended"))}>Suspend</Btn>
            <Btn kind="ghost" onClick={() => void setSchoolState({ data: { schoolId: row.id, status: "trial", cap: 200 } }).then(() => toast("Reopened"))}>Reopen</Btn>
          </div>
        ))}
      </Card>
    </div>
  );
}

function DeskImport({ schoolId }: { schoolId: string }) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<"staff" | "fees" | "marks">("staff");
  const [headers, setHeaders] = useState<string[]>([]);
  const [table, setTable] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<number, string>>({});
  const [consent, setConsent] = useState(false);
  const [report, setReport] = useState("");
  const fields = kind === "staff" ? STAFF_FIELDS : kind === "fees" ? FEE_FIELDS : MARK_FIELDS;
  const preview = !table.length
    ? { rows: [] as Record<string, string>[], issues: [] as { row: number; message: string }[] }
    : kind === "staff"
      ? applyStaffMap(table, mapping as Record<number, StaffField | "">)
      : kind === "fees"
        ? applyFeeMap(table, mapping as Record<number, FeeField | "">)
        : applyMarkMap(table, mapping as Record<number, MarkField | "">);

  function load(file: File | undefined) {
    if (!file) return;
    void file.text().then((text) => {
      const parsed = parseCsv(text);
      setTable(parsed);
      setHeaders(parsed[0] ?? []);
      setMapping(guessFieldMap(parsed[0] ?? [], IMPORT_ALIASES[kind]));
      setReport("");
    });
  }

  return (
    <Card className="mt-3">
      <h2 className="font-display text-2xl">Staff, fees, and marks</h2>
      <p className="mt-1 text-sm text-muted">Save the Excel sheet as CSV. Match each column, then read the skipped rows before saving. A student is matched by roll number or full name.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(["staff", "fees", "marks"] as const).map((item) => (
          <button key={item} type="button" className={`min-h-11 rounded-full px-3 text-sm ${kind === item ? "bg-green text-green-ink" : "border border-line"}`} onClick={() => { setKind(item); setTable([]); setHeaders([]); setReport(""); }}>{item}</button>
        ))}
      </div>
      <input className="mt-2 block text-sm" type="file" accept=".csv,text/csv" onChange={(event) => load(event.target.files?.[0])} />
      {headers.length ? (
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {headers.map((header, index) => (
            <label key={`${header}-${index}`} className="text-sm">
              <span className="text-muted">{header || `Column ${index + 1}`}</span>
              <select className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-bg px-3" value={mapping[index] ?? ""} onChange={(event) => setMapping((prev) => ({ ...prev, [index]: event.target.value }))}>
                <option value="">Skip</option>
                {fields.map((field) => <option key={field} value={field}>{field}</option>)}
              </select>
            </label>
          ))}
        </div>
      ) : null}
      {table.length ? (
        <div className="mt-3 text-sm">
          <p>{preview.rows.length} rows ready. {preview.issues.length} skipped.</p>
          {preview.issues.slice(0, 8).map((issue) => <p key={`${issue.row}-${issue.message}`} className="text-marigold">Row {issue.row}: {issue.message}</p>)}
          <label className="mt-2 flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            This file belongs to this school.
          </label>
          <Btn disabled={!consent || preview.rows.length === 0} onClick={() => void importDeskData({ data: { schoolId, kind, rows: preview.rows, consent: true } }).then(async (result) => {
            setReport(`Saved ${result.saved}. Skipped ${result.skipped.length}. ${result.skipped.slice(0, 5).join(" · ")}`);
            await qc.invalidateQueries({ queryKey: ["ws"] });
          }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Import failed"))}>Save ready rows</Btn>
          {report ? <p className="mt-2">{report}</p> : null}
        </div>
      ) : null}
    </Card>
  );
}

export function SchoolPapers() {
  const { school, ws } = useCampus();
  const learners = school ? ws.learners.filter((item) => item.schoolId === school.id) : [];
  const firstId = learners[0]?.id ?? "";
  const [id, setId] = useState(firstId);
  useEffect(() => {
    if (!id && firstId) setId(firstId);
  }, [id, firstId]);
  if (!school) return null;
  return (
    <div>
      <label className="mb-3 block max-w-md text-sm">
        <span className="text-muted">Student</span>
        <select className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-bg px-3" value={id} onChange={(event) => setId(event.target.value)}>
          {learners.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.classLabel}-{item.section}</option>)}
        </select>
      </label>
      {id ? <PaperVault learnerId={id} /> : <p className="text-sm">Admit a student before adding papers.</p>}
    </div>
  );
}

export function PhoneAlerts({ lines }: { lines: { id: string; label: string; phone: string; text: string }[] }) {
  const ready = lines.filter((line) => whatsAppLink(line.phone, line.text) || smsLink(line.phone, line.text));
  if (!ready.length) return null;
  return (
    <Card className="mt-3">
      <h2 className="font-display text-2xl">Parent alerts</h2>
      <p className="text-sm text-muted">Each link opens WhatsApp or the phone's message app for one parent. Edu Bharat does not send the message itself.</p>
      {ready.slice(0, 8).map((line) => {
        const wa = whatsAppLink(line.phone, line.text);
        const sms = smsLink(line.phone, line.text);
        return (
          <p key={line.id} className="mt-2 text-sm">
            {line.label}: {wa ? <a className="underline" href={wa}>WhatsApp</a> : null}
            {sms ? <> · <a className="underline" href={sms}>SMS</a></> : null}
          </p>
        );
      })}
    </Card>
  );
}
