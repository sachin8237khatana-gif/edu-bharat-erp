import { useEffect, useState } from "react";
import { toast } from "sonner";
import { askCampus, districtPulse, governmentPack, recordGovernmentExport, saveUdiseCode } from "@/lib/edubharat/intelligence-api";
import { Btn, Card, Field, PageTitle } from "./bits";
import { useCampus } from "./provider";

export function CampusAsk() {
  const { ws } = useCampus();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <PageTitle title={ws.profile.language === "hi" ? "Campus assistant" : "Campus assistant"} />
      <p className="mb-3 text-sm text-muted">Hindi ya English mein poochho. Jawab isi login ke record se aata hai. Admission reject ya punishment yahan se nahi hoti.</p>
      <Card>
        <Field label="Question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Aaj kitne bacche absent hain?" />
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn kind="line" onClick={() => {
            const browser = window as unknown as { SpeechRecognition?: new () => { lang: string; start: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null }; webkitSpeechRecognition?: new () => { lang: string; start: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null } };
            const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
            if (!Speech) {
              toast.error("Is browser mein voice nahi hai. Sawal type karo.");
              return;
            }
            const heard = new Speech();
            heard.lang = ws.profile.language === "hi" ? "hi-IN" : "en-IN";
            heard.onresult = (event) => setQuestion(event.results[0]?.[0]?.transcript ?? "");
            heard.start();
          }}>Hindi voice</Btn>
          <Btn onClick={() => {
          setBusy(true);
          void askCampus({ data: { question, lang: ws.profile.language } })
            .then((result) => setAnswer(result.text))
            .catch((error) => toast.error(error instanceof Error ? error.message : "Could not answer."))
            .finally(() => setBusy(false));
        }}>{busy ? "Reading the record…" : "Ask"}</Btn>
        </div>
        {answer ? <pre className="mt-3 whitespace-pre-wrap text-sm">{answer}</pre> : null}
      </Card>
    </div>
  );
}

export function GovernmentDesk() {
  const { school } = useCampus();
  const [pack, setPack] = useState<Awaited<ReturnType<typeof governmentPack>> | null>(null);
  const [code, setCode] = useState("");
  useEffect(() => {
    if (!school) return;
    void governmentPack({ data: { schoolId: school.id } }).then((data) => {
      setPack(data);
      setCode(data.udiseCode);
    }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not open the government file."));
  }, [school]);
  if (!school || !pack) return <p className="text-sm text-muted">Opening the government file…</p>;
  return (
    <div>
      <PageTitle title="UDISE+ preparation" />
      <p className="mb-3 text-sm text-muted">{pack.note}</p>
      <Card>
        <p className="text-sm">{pack.schoolName} · {pack.district} · {pack.students} students · {pack.staff} staff</p>
        <p className="mt-2 text-sm">Missing on the school card: {pack.missingSchool.length ? pack.missingSchool.join(", ") : "nothing required is blank"}</p>
        <p className="text-sm">Students without a parent phone: {pack.missingPhone}</p>
        <ul className="mt-2 text-sm">
          {pack.classes.map((row) => <li key={row.label}>Class {row.label}: {row.count}</li>)}
        </ul>
        <Field label="UDISE code, 11 digits" value={code} onChange={(event) => setCode(event.target.value)} />
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn kind="line" onClick={() => void saveUdiseCode({ data: { schoolId: school.id, udiseCode: code } }).then(() => toast.success("UDISE code saved.")).catch((error) => toast.error(error instanceof Error ? error.message : "Could not save."))}>Save code</Btn>
          <Btn onClick={() => {
            const blob = new Blob([pack.csv], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "udise-enrolment.csv";
            link.click();
            URL.revokeObjectURL(url);
            void recordGovernmentExport({ data: { schoolId: school.id } }).catch(() => undefined);
          }}>Download enrolment CSV</Btn>
        </div>
      </Card>
      <Card className="mt-3">
        <h2 className="font-display text-2xl">Preparation history</h2>
        {pack.history.map((row) => <p key={row.at} className="text-sm">{row.kind} · {row.status} · {row.rows} rows</p>)}
        {!pack.history.length ? <p className="text-sm text-muted">No file has been prepared yet.</p> : null}
      </Card>
    </div>
  );
}

export function DistrictPulse() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof districtPulse>>>([]);
  useEffect(() => {
    void districtPulse().then(setRows).catch((error) => toast.error(error instanceof Error ? error.message : "Could not load district numbers."));
  }, []);
  return (
    <div>
      <PageTitle title="District numbers" />
      <p className="mb-3 text-sm text-muted">Only school and student counts. No child name, phone, or marks.</p>
      {rows.map((row) => (
        <Card key={row.district} className="mb-2">
          <p className="font-display text-2xl">{row.district}</p>
          <p className="text-sm">{row.schools} schools · {row.students} students</p>
        </Card>
      ))}
    </div>
  );
}
