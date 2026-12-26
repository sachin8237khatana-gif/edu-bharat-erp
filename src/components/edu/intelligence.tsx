import { useEffect, useState } from "react";
import { askCampus, districtPulse } from "@/lib/edubharat/intelligence-api";
import { Btn, Card, Field, PageTitle } from "./bits";
import { useCampus } from "./provider";
import { toast, tr } from "./words";

export function CampusAsk() {
  const { ws } = useCampus();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <PageTitle title={tr("Ask about your school")} />
      <p className="mb-3 text-sm text-muted">{tr("Ask in Hindi or English. The answer comes from this login's own record. Nothing is decided or changed from here.")}</p>
      <Card>
        <Field label={tr("Question")} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={tr("Who has fees due?")} />
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn kind="line" onClick={() => {
            const browser = window as unknown as { SpeechRecognition?: new () => { lang: string; start: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null }; webkitSpeechRecognition?: new () => { lang: string; start: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null } };
            const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
            if (!Speech) {
              toast.error("Voice does not work in this browser. Type the question.");
              return;
            }
            const heard = new Speech();
            heard.lang = ws.profile.language === "hi" ? "hi-IN" : "en-IN";
            heard.onresult = (event) => setQuestion(event.results[0]?.[0]?.transcript ?? "");
            heard.start();
          }}>{tr("Hindi voice")}</Btn>
          <Btn onClick={() => {
          setBusy(true);
          void askCampus({ data: { question, lang: ws.profile.language } })
            .then((result) => setAnswer(result.text))
            .catch((error) => toast.error(error instanceof Error ? error.message : "Could not answer."))
            .finally(() => setBusy(false));
        }}>{busy ? tr("Reading the record…") : tr("Ask")}</Btn>
        </div>
        {answer ? <p className="mt-3 rounded-xl bg-blue-tint p-3 whitespace-pre-wrap">{answer}</p> : null}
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
      <PageTitle title={tr("District numbers")} />
      <p className="mb-3 text-sm text-muted">{tr("Only school and student counts. No child name, phone, or marks.")}</p>
      {rows.map((row) => (
        <Card key={row.district} className="mb-2">
          <p className="text-lg">{row.district}</p>
          <p className="text-sm">{tr("{0} schools · {1} students", row.schools, row.students)}</p>
        </Card>
      ))}
    </div>
  );
}
