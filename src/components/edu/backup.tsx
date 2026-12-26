import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { backupPart, backupTables } from "@/lib/edubharat/erp-api";
import { readBackup, type BackupFile } from "@/lib/edubharat/office";
import { restoreBackup } from "@/lib/edubharat/office-api";
import { Btn, Card, Check } from "./bits";
import { useCampus } from "./provider";
import { saveFile, useBusy, useT } from "./use-load";
import { toast } from "./words";

type Row = Record<string, unknown>;
const words = (value: unknown) => String(value ?? "");
const parts = <T,>(rows: T[], size: number) => Array.from({ length: Math.ceil(rows.length / size) }, (_, index) => rows.slice(index * size, (index + 1) * size));

/** The whole register in one file. It is fetched in small parts, because a big school does not fit in one answer. */
async function fullBackup(schoolId: string, onStep: (done: number, all: number) => void) {
  const { schoolName, tables } = await backupTables({ data: { schoolId } });
  const all: Record<string, Row[]> = {};
  for (const [index, table] of tables.entries()) {
    onStep(index, tables.length);
    const rows: Row[] = [];
    let offset = 0;
    do {
      const part = await backupPart({ data: { schoolId, table, offset } });
      for (const row of part.rows) rows.push(JSON.parse(row) as Row);
      offset = part.next;
    } while (offset);
    all[table] = rows;
  }
  const kids = new Map((all.learners ?? []).map((row) => [words(row.id), { name: words(row.name), classLabel: words(row.class_label), section: words(row.section), rollNo: words(row.roll_no) }]));
  const numbers = new Map((all.learner_gov ?? []).map((row) => [words(row.learner_id), words(row.admission_no)]));
  const file: BackupFile & { madeOn: string; tables: Record<string, Row[]> } = {
    version: 1, schoolName, madeOn: new Date().toISOString(),
    // Children who left are in the tables below, but bringing a file back must not put them in a class again.
    learners: (all.learners ?? []).filter((row) => !row.left_on).map((row) => ({ name: words(row.name), classLabel: words(row.class_label), section: words(row.section), rollNo: words(row.roll_no), fatherName: words(row.guardian_name), motherName: words(row.mother_name), dob: words(row.dob), gender: words(row.gender), address: words(row.address), phone: words(row.guardian_phone), previousSchool: words(row.previous_school), admissionNo: numbers.get(words(row.id)) ?? "" })),
    attendance: (all.attendance_marks ?? []).flatMap((row) => { const kid = kids.get(words(row.learner_id)); return kid ? [{ ...kid, day: words(row.day).slice(0, 10), status: words(row.status) }] : []; }),
    invoices: (all.fee_invoices ?? []).flatMap((row) => { const kid = kids.get(words(row.learner_id)); return kid ? [{ ...kid, title: words(row.title), amountRupees: Number(row.amount_paise) / 100, status: words(row.status) }] : []; }),
    tables: all,
  };
  return { file, rows: Object.values(all).reduce((sum, rows) => sum + rows.length, 0) };
}

export function BackupCard() {
  const { school, ws } = useCampus();
  const { t } = useT();
  const qc = useQueryClient();
  const schoolId = school!.id;
  const [step, setStep] = useState("");
  const [file, setFile] = useState<{ name: string; data: BackupFile } | null>(null);
  const [sure, setSure] = useState(false);
  const { busy, run } = useBusy();
  async function restore() {
    if (!file) return;
    const sum = { saved: 0, attendance: 0, invoices: 0 };
    const jobs: Partial<BackupFile>[] = [...parts(file.data.learners, 60).map((learners) => ({ learners })), ...parts(file.data.attendance, 4000).map((attendance) => ({ attendance })), ...parts(file.data.invoices, 80).map((invoices) => ({ invoices }))];
    for (const [index, job] of jobs.entries()) {
      setStep(t(`Restoring, ${Math.round((index / jobs.length) * 100)}%`, `वापस ला रहे हैं, ${Math.round((index / jobs.length) * 100)}%`));
      const result = await restoreBackup({ data: { schoolId, consent: true, json: JSON.stringify({ version: 1, schoolName: file.data.schoolName, learners: [], attendance: [], invoices: [], ...job }) } });
      sum.saved += result.saved; sum.attendance += result.attendance; sum.invoices += result.invoices;
    }
    setFile(null); setSure(false);
    toast.success(t(`${sum.saved} students added, ${sum.attendance} attendance marks and ${sum.invoices} fees restored.`, `${sum.saved} विद्यार्थी जुड़े, ${sum.attendance} हाज़िरी और ${sum.invoices} फीस वापस आईं।`));
    await qc.invalidateQueries({ queryKey: ["ws"] });
  }
  return (
    <Card className="mt-3">
      <h2 className="text-lg">{t("Full backup", "पूरा बैकअप")}</h2>
      <p className="mt-1 text-sm text-muted">{t("One file with students, staff, attendance, fees, spending, salary, marks, homework, messages, timetable, library, hostel and stock. Photos, paper files, boards, slides and passwords are not in it. Keep it safe: it has families' details.", "एक फ़ाइल में विद्यार्थी, स्टाफ़, हाज़िरी, फीस, ख़र्च, वेतन, अंक, गृहकार्य, संदेश, समय-सारणी, पुस्तकालय, छात्रावास और सामान। फ़ोटो, काग़ज़, बोर्ड, स्लाइड और पासवर्ड इसमें नहीं हैं। इसे संभालकर रखें।")}</p>
      <Btn className="mt-3 w-full" disabled={busy} onClick={() => void run(async () => {
        try {
          const { file: made, rows } = await fullBackup(schoolId, (done, all) => setStep(t(`Collecting, ${Math.round((done / all) * 100)}%`, `इकट्ठा कर रहे हैं, ${Math.round((done / all) * 100)}%`)));
          saveFile(`edu-bharat-backup-${ws.today}.json`, JSON.stringify(made), "application/json");
          toast.success(t(`Backup ready: ${rows} records.`, `बैकअप तैयार: ${rows} रिकॉर्ड।`));
        } finally { setStep(""); }
      })}>{busy && step ? step : t("Download full backup", "पूरा बैकअप डाउनलोड करें")}</Btn>
      <h3 className="mt-5 text-base">{t("Bring back a backup", "बैकअप वापस लाएँ")}</h3>
      <p className="text-sm text-muted">{t("This brings back students, attendance and fees. Children already here are not added twice, and nothing is deleted.", "इससे विद्यार्थी, हाज़िरी और फीस वापस आते हैं। जो बच्चे पहले से हैं वे दोबारा नहीं जुड़ते, और कुछ नहीं मिटता।")}</p>
      <input aria-label={t("Backup file", "बैकअप फ़ाइल")} className="mt-2 block text-sm" type="file" accept="application/json,.json" onChange={(event) => {
        const chosen = event.target.files?.[0];
        event.target.value = "";
        if (chosen) void run(async () => { setSure(false); setFile({ name: chosen.name, data: readBackup(await chosen.text()) }); });
      }} />
      {file ? (
        <div className="mt-2 rounded-xl bg-yellow-tint p-3">
          <p>{file.data.schoolName}: {t(`${file.data.learners.length} students, ${file.data.attendance.length} attendance marks, ${file.data.invoices.length} fees`, `${file.data.learners.length} विद्यार्थी, ${file.data.attendance.length} हाज़िरी, ${file.data.invoices.length} फीस`)}</p>
          <Check label={t("This is our own school's register", "यह हमारे ही स्कूल का रजिस्टर है")} on={sure} onChange={setSure} />
          <Btn disabled={busy || !sure} onClick={() => void run(async () => { try { await restore(); } finally { setStep(""); } })}>{busy && step ? step : t("Bring it back", "वापस लाएँ")}</Btn>
        </div>
      ) : null}
    </Card>
  );
}
