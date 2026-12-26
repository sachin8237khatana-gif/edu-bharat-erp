import { ArrowLeft, Phone, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { familyThread, familyWrite, inbox, reply, thread } from "@/lib/edubharat/erp-api";
import { whatsAppLink } from "@/lib/edubharat/office";
import { Badge, Btn, Empty, Fold, Monogram, PageTitle, Waiting } from "./bits";
import { FindChild } from "./find-child";
import { useCampus } from "./provider";
import { useBusy, useLoad, useT } from "./use-load";
import { tr } from "./words";

type Line = { id: string; from: string; body: string; at: string };

/** The database keeps UTC. Families and schools read Indian time. */
export function clock(at: string, hi: boolean) {
  const date = new Date(`${at.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString(hi ? "hi-IN" : "en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

function Chat({ lines, mine, onSend }: { lines: Line[]; mine: string[]; onSend: (body: string) => Promise<unknown> }) {
  const { hi, t } = useT();
  const [body, setBody] = useState("");
  const { busy, run } = useBusy();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lines.length]);
  const names: Record<string, string> = { parent: t("Parent", "अभिभावक"), student: t("Student", "विद्यार्थी"), teacher: t("Teacher", "शिक्षक"), school: t("School office", "स्कूल दफ़्तर") };
  return (
    <>
      <div className="mb-3 grid gap-2">
        {lines.map((line) => {
          const own = mine.includes(line.from);
          return (
            <div key={line.id} className={own ? "ml-10 rounded-2xl rounded-br-md bg-green p-3 text-green-ink" : "mr-10 rounded-2xl rounded-bl-md bg-surface p-3 shadow-lift"}>
              <p className="text-sm font-semibold opacity-85">{names[line.from] ?? line.from}, {clock(line.at, hi)}</p>
              <p className="break-words whitespace-pre-line">{line.body}</p>
            </div>
          );
        })}
        {!lines.length ? <Empty>{t("No message yet.", "अभी कोई संदेश नहीं।")}</Empty> : null}
        <div ref={end} />
      </div>
      <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (body.trim()) void run(async () => { await onSend(body); setBody(""); }); }}>
        <label className="min-w-0 flex-1 text-sm"><span className="text-muted">{t("Your message", "आपका संदेश")}</span>
          <textarea rows={2} maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} className="mt-1 w-full rounded-xl border border-line bg-sunk px-3 py-2 text-base text-ink" />
        </label>
        <Btn type="submit" aria-label={t("Send message", "संदेश भेजें")} disabled={busy || !body.trim()} className="mb-1.5 px-4"><Send aria-hidden className="h-5 w-5" /></Btn>
      </form>
    </>
  );
}

/** Every family that wrote, newest first. The office sees all classes, a teacher sees their own. */
export function InboxDesk() {
  const { school } = useCampus();
  const { hi, t } = useT();
  const [open, setOpen] = useState("");
  const [fresh, setFresh] = useState("");
  const schoolId = school?.id ?? "";
  const list = useLoad(schoolId, () => inbox({ data: { schoolId } }), "inbox");
  if (open) return <Thread learnerId={open} onBack={() => { setOpen(""); void list.reload(); }} />;
  return (
    <div>
      <PageTitle title={t("Messages", "संदेश")} eyebrow={list.data?.length ? t(`${list.data.filter((row) => row.waiting).length} waiting for an answer`, `${list.data.filter((row) => row.waiting).length} जवाब बाक़ी`) : undefined} />
      <Fold title={t("Write to a parent", "अभिभावक को लिखें")}>
        <FindChild value={fresh} onChange={(id) => { setFresh(""); if (id) setOpen(id); }} />
      </Fold>
      {list.error ? <div className="mt-3"><Empty>{list.error}</Empty></div> : !list.data ? <div className="mt-3"><Waiting label={tr("Opening messages")} /></div> : null}
      {list.data?.length ? (
        <div className="mt-3 overflow-hidden rounded-card bg-surface shadow-lift">
          {list.data.map((row) => (
            <button key={row.learnerId} type="button" onClick={() => setOpen(row.learnerId)} className="flex min-h-16 w-full items-center gap-3 border-b border-line px-4 py-2 text-left last:border-0 active:bg-sunk">
              <Monogram name={row.name} />
              <span className="min-w-0 flex-1">
                <span className="block leading-tight font-semibold">{row.name} <span className="font-normal text-muted">{row.classLabel}</span></span>
                <span className={`block truncate text-sm ${row.fresh ? "font-semibold" : "text-muted"}`}>{row.last}</span>
              </span>
              <span className="shrink-0 text-right text-sm text-muted">{clock(row.at, hi).split(",")[0]}{row.fresh ? <span className="mt-1 block"><Badge tone="green">{row.fresh}</Badge></span> : row.waiting ? <span className="mt-1 block"><Badge tone="yellow">{t("Answer", "जवाब")}</Badge></span> : null}</span>
            </button>
          ))}
        </div>
      ) : list.data ? <div className="mt-3"><Empty>{t("No parent has written yet. You can write first.", "अभी किसी अभिभावक ने नहीं लिखा। आप पहले लिख सकते हैं।")}</Empty></div> : null}
    </div>
  );
}

function Thread({ learnerId, onBack }: { learnerId: string; onBack: () => void }) {
  const { school } = useCampus();
  const { t } = useT();
  const schoolId = school?.id ?? "";
  const { data, error, reload } = useLoad(learnerId, () => thread({ data: { schoolId, learnerId } }), "thread");
  return (
    <div>
      <button type="button" onClick={onBack} className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-blue"><ArrowLeft aria-hidden className="h-5 w-5" />{t("All messages", "सभी संदेश")}</button>
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening the chat")} /> : (
        <>
          <PageTitle title={data.name} eyebrow={`${t("Class", "कक्षा")} ${data.classLabel}${data.guardian ? `, ${data.guardian}` : ""}`}>
            {data.phone ? <a href={`tel:${data.phone}`} aria-label={t(`Call the parent of ${data.name}`, `${data.name} के घर फ़ोन करें`)} className="grid h-11 w-11 place-items-center rounded-full bg-mint text-green"><Phone aria-hidden className="h-5 w-5" /></a> : null}
          </PageTitle>
          {!data.linked ? <p className="mb-3 rounded-xl bg-yellow-tint p-3 text-sm">{t("This parent has not signed in yet, so they will read this only after their first login.", "इस अभिभावक ने अभी लॉगिन नहीं किया। पहली बार लॉगिन पर ही पढ़ेंगे।")} {whatsAppLink(data.phone, "") ? <a className="font-semibold text-blue" href={whatsAppLink(data.phone, `${school?.name}: `)!} target="_blank" rel="noreferrer">{t("Use WhatsApp", "व्हाट्सऐप करें")}</a> : null}</p> : null}
          <Chat lines={data.lines} mine={["school", "teacher"]} onSend={async (body) => { await reply({ data: { schoolId, learnerId, body } }); await reload(); }} />
        </>
      )}
    </div>
  );
}

export function FamilyChat() {
  const { learner, ws } = useCampus();
  const { t } = useT();
  const { data, error, reload } = useLoad(learner?.id ?? "", () => familyThread(), "familyThread");
  return (
    <div>
      <PageTitle title={t("Messages", "संदेश")} eyebrow={learner ? t(`With the school, about ${learner.name}`, `स्कूल से, ${learner.name} के बारे में`) : undefined} />
      {error ? <Empty>{error}</Empty> : !data ? <Waiting label={tr("Opening messages")} /> : <Chat lines={data} mine={[ws.profile.activeRole]} onSend={async (body) => { await familyWrite({ data: { body } }); await reload(); }} />}
    </div>
  );
}
