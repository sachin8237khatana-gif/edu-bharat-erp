import { useState } from "react";
import { broadcast, controlHome, listModels, removeProvider, saveLimits, saveProvider, saveSchoolControl, saveServiceKey, schoolControls, speedCheck, testProvider, testService } from "@/lib/edubharat/power-api";
import { FEATURE_NAMES, FEATURES } from "@/lib/edubharat/power";
import { resetOffice } from "@/lib/edubharat/erp-api";
import { formatOrgCode } from "@/lib/edubharat/org-code";
import { Area, Badge, Btn, Card, Check, Empty, Field, Fold, PageTitle, Pick, SectionTitle, toneOf, Waiting } from "./bits";
import { useCampus } from "./provider";
import { useBusy, useLoad } from "./use-load";
import { toast, tr } from "./words";

type Home = Awaited<ReturnType<typeof controlHome>>;
type Provider = Home["providers"][number];

const companies = [
  ["gemini", "Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai"],
  ["openai", "OpenAI", "https://api.openai.com/v1"],
  ["anthropic", "Anthropic Claude", "https://api.anthropic.com"],
  ["openrouter", "OpenRouter", "https://openrouter.ai/api/v1"],
  ["groq", "Groq", "https://api.groq.com/openai/v1"],
  ["xai", "xAI Grok", "https://api.x.ai/v1"],
  ["other", "Another company", "https://"],
] as const;

export function AiControl() {
  const { data, error, reload } = useLoad("control", () => controlHome());
  const [edit, setEdit] = useState<Provider | "new" | null>(null);
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Opening AI control")} />;
  return (
    <div>
      <PageTitle title={tr("AI control")} eyebrow={tr("Today: {0} answers, {1} tokens", data.aiToday.calls, data.aiToday.tokens.toLocaleString("en-IN"))} />
      <Limits home={data} onSaved={reload} />
      <SectionTitle title={tr("AI companies")}><Btn kind="line" onClick={() => setEdit("new")}>{tr("Add a company")}</Btn></SectionTitle>
      {!data.canStore ? <p className="mb-3 rounded-card bg-yellow-tint p-3 text-sm">{tr("Keys cannot be saved yet. Set EDU_BHARAT_KEY_SECRET on Vercel, then deploy again.")}</p> : null}
      {edit ? <ProviderForm key={edit === "new" ? "new" : edit.id} old={edit === "new" ? null : edit} onDone={() => { setEdit(null); void reload(); }} onClose={() => setEdit(null)} /> : null}
      <Card>
        {data.providers.map((row, index) => (
          <div key={row.id} className="flex items-center gap-3 border-b border-line py-3 first:pt-0 last:border-0 last:pb-0">
            <span className="w-5 shrink-0 text-center font-bold tabular-nums text-muted">{index + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="leading-tight font-semibold">{companies.find(([id]) => id === row.name)?.[1] ?? row.name}</p>
              <p className="truncate text-sm text-muted">{tr("{0}, key {1}", row.model || tr("No model"), row.hint)}</p>
            </div>
            <Badge tone={row.active ? "green" : "plain"}>{row.active ? tr("On") : tr("Off")}</Badge>
            <Btn kind="line" onClick={() => setEdit(row)}>{tr("Change")}</Btn>
          </div>
        ))}
        {!data.providers.length ? <p className="text-sm text-muted">{data.hostAi.length ? tr("No key is saved in the app. {0} from Vercel is answering.", data.hostAi.join(", ")) : tr("No key is saved in the app. AI will not answer until you add one.")}</p> : null}
        {data.providers.length && data.hostAi.length ? <p className="mt-3 text-sm text-muted">{tr("If all of these fail, {0} from Vercel answers.", data.hostAi.join(", "))}</p> : null}
      </Card>
      <p className="mt-2 text-sm text-muted">{tr("Number 1 answers first. If it is down or its balance is over, the next one answers by itself.")}</p>
      <SpeedCard />
    </div>
  );
}

/** Most of a slow app is the way between the server and the database. This measures it on the live site. */
function SpeedCard() {
  const [found, setFound] = useState<Awaited<ReturnType<typeof speedCheck>> | null>(null);
  const { busy, run } = useBusy();
  return (
    <>
      <SectionTitle title={tr("Speed of the app")} />
      <Card>
        {found ? (
          <>
            <p className="flex items-baseline gap-2"><strong className="text-3xl tabular-nums">{tr("{0} ms", found.ms)}</strong><span className="text-muted">{tr("for one answer from the database")}</span></p>
            {found.server || found.database ? <p className="mt-1 text-sm text-muted">{tr("Server: {0}. Database: {1}.", found.server || tr("unknown"), found.database || tr("unknown"))}</p> : null}
            <p className={`mt-3 rounded-xl p-3 text-sm ${found.wanted ? "bg-yellow-tint" : "bg-mint"}`}>{found.wanted ? tr("The server and the database are far apart, so every screen is slower. On Vercel open Settings, Functions, Function Regions, choose {0}, then deploy again.", found.wanted) : found.ms > 60 ? tr("The database answers slowly right now. Check again in a minute: it may have just woken up.") : tr("Good. The server and the database are close together.")}</p>
          </>
        ) : <p className="text-sm text-muted">{tr("See how fast the server reaches the database, and what to change if it is slow.")}</p>}
        <Btn className="mt-3" kind="line" disabled={busy} onClick={() => void run(async () => setFound(await speedCheck()))}>{busy ? tr("Please wait…") : tr("Check the speed")}</Btn>
      </Card>
    </>
  );
}

function Limits({ home, onSaved }: { home: Home; onSaved: () => Promise<void> }) {
  const [on, setOn] = useState(home.limits.enabled);
  const [user, setUser] = useState(String(home.limits.user));
  const [school, setSchool] = useState(String(home.limits.school));
  const [ncert, setNcert] = useState(home.ncertLinks);
  const { busy, run } = useBusy();
  return (
    <Card>
      <Check label={<strong>{tr("AI is on for every school")}</strong>} on={on} onChange={setOn} />
      <div className="mt-1 grid grid-cols-2 gap-2">
        <Field label={tr("Answers a day, one person")} inputMode="numeric" value={user} onChange={(event) => setUser(event.target.value)} />
        <Field label={tr("Answers a day, one school")} inputMode="numeric" value={school} onChange={(event) => setSchool(event.target.value)} />
      </div>
      <Check label={tr("Show the “Read on the NCERT site” button. Turn on only after NCERT gives written permission to link.")} on={ncert} onChange={setNcert} />
      <Btn className="mt-2" disabled={busy} onClick={() => void run(async () => { await saveLimits({ data: { enabled: on, user: Number(user) || 20, school: Number(school) || 200, ncertLinks: ncert } }); toast.success("Saved for every school."); await onSaved(); })}>{tr("Save")}</Btn>
    </Card>
  );
}

function ProviderForm({ old, onDone, onClose }: { old: Provider | null; onDone: () => void; onClose: () => void }) {
  const known = old ? (companies.find(([id]) => id === old.name)?.[0] ?? "other") : "gemini";
  const [company, setCompany] = useState<string>(known);
  const [name, setName] = useState(old && known === "other" ? old.name : "");
  const [baseUrl, setBaseUrl] = useState<string>(old?.baseUrl ?? companies[0][2]);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(old?.model ?? "");
  const [priority, setPriority] = useState(String(old?.priority ?? 10));
  const [active, setActive] = useState(old?.active ?? true);
  const [models, setModels] = useState<string[]>([]);
  const [answer, setAnswer] = useState<{ ok: boolean; message: string } | null>(null);
  const { busy, run } = useBusy();
  const body = { id: old?.id ?? "", name: company === "other" ? name || "other" : company, baseUrl, apiKey, model };
  return (
    <Card className="mb-3 ring-2 ring-blue">
      <h3 className="text-lg">{old ? tr("Change this AI") : tr("Add an AI company")}</h3>
      <div className="mt-2 grid gap-2 md:grid-cols-2">
        <Pick label={tr("Company")} items={companies.map(([id, label]) => [id, label] as const)} value={company} onChange={(next) => { setCompany(next); setBaseUrl(companies.find(([id]) => id === next)?.[2] ?? "https://"); setModels([]); setModel(""); }} />
        {company === "other" ? <Field label={tr("Company name")} value={name} onChange={(event) => setName(event.target.value)} /> : null}
        {company === "other" ? <Field label={tr("API address")} value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} /> : null}
        <Field label={old ? tr("New API key (now {0})", old.hint) : tr("API key")} type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={old ? tr("Leave empty to keep the old key") : ""} />
      </div>
      <Btn className="mt-2" kind="line" disabled={busy} onClick={() => void run(async () => { const list = await listModels({ data: body }); setModels(list); if (list.length) toast.success(`${list.length} models found. Pick one.`); else toast("This key has no model list. Type the model name."); })}>{tr("Get the model list")}</Btn>
      <div className="mt-2 grid gap-2 md:grid-cols-2">
        {models.length ? <Pick label={tr("Model")} items={[["", tr("Choose a model")], ...models.map((id) => [id, id] as const)]} value={models.includes(model) ? model : ""} onChange={setModel} /> : <Field label={tr("Model name")} value={model} onChange={(event) => setModel(event.target.value)} />}
        <Field label={tr("Turn, 1 answers first")} inputMode="numeric" value={priority} onChange={(event) => setPriority(event.target.value)} />
      </div>
      <Check label={tr("Use this AI")} on={active} onChange={setActive} />
      <div className="mt-2 flex flex-wrap gap-2">
        <Btn disabled={busy} onClick={() => void run(async () => { await saveProvider({ data: { ...body, priority: Number(priority) || 10, active } }); toast.success("Saved. Every school uses it now."); onDone(); })}>{tr("Save")}</Btn>
        <Btn kind="line" disabled={busy || !model} onClick={() => void run(async () => setAnswer(await testProvider({ data: body })))}>{busy ? tr("Please wait…") : tr("Test it")}</Btn>
        <Btn kind="ghost" onClick={onClose}>{tr("Close")}</Btn>
        {old ? <Btn kind="line" className="ml-auto text-berry" disabled={busy} onClick={() => { if (window.confirm("Remove this AI and its key?")) void run(async () => { await removeProvider({ data: { id: old.id } }); onDone(); }); }}>{tr("Remove")}</Btn> : null}
      </div>
      {answer ? <p role="status" className={`mt-3 rounded-xl p-3 text-sm ${answer.ok ? "bg-mint" : "bg-red-tint"}`}>{answer.message}</p> : null}
    </Card>
  );
}

const services = [
  { id: "fast2sms" as const, title: "Calls and SMS, Fast2SMS", keys: [["FAST2SMS_API_KEY", "API key"], ["FAST2SMS_SENDER_ID", "DLT sender ID"], ["FAST2SMS_TEMPLATE_ID", "DLT message ID"]], help: "The voice file and the rate per call are set below. SMS works only with your approved DLT template." },
];

export function ServiceKeys() {
  const { data, error, reload } = useLoad("control", () => controlHome());
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Opening the keys")} />;
  return (
    <div>
      <PageTitle title={tr("Calls and SMS")} />
      <p className="mb-3 text-sm text-muted">{tr("A key is locked before it is saved and is never shown again. A key saved here is used in place of the one on Vercel.")}</p>
      {services.map((service) => <ServiceCard key={service.id} service={service} home={data} onSaved={reload} />)}
    </div>
  );
}

function ServiceCard({ service, home, onSaved }: { service: (typeof services)[number]; home: Home; onSaved: () => Promise<void> }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [answer, setAnswer] = useState<{ ok: boolean; message: string } | null>(null);
  const { busy, run } = useBusy();
  const changed = service.keys.filter(([name]) => values[name!]?.trim());
  return (
    <Card className="mb-3">
      <h2 className="text-lg">{tr(service.title)}</h2>
      <p className="mt-1 text-sm text-muted">{tr(service.help)}</p>
      {service.keys.map(([name, label]) => {
        const now = home.keys.find((row) => row.name === name)!;
        return (
          <div key={name} className="mt-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1"><Field label={tr(label!)} type={/KEY|TOKEN/.test(name!) ? "password" : "text"} autoComplete="off" value={values[name!] ?? ""} onChange={(event) => setValues({ ...values, [name!]: event.target.value })} placeholder={now.from === "none" ? tr("Not set") : tr("Type to change")} /></div>
              {now.from === "app" ? <Btn kind="line" disabled={busy} onClick={() => void run(async () => { await saveServiceKey({ data: { name: name!, value: "" } }); await onSaved(); })}>{tr("Remove")}</Btn> : null}
            </div>
            <p className="mt-1 text-sm"><Badge tone={now.from === "none" ? "red" : "green"}>{now.from === "app" ? tr("Saved here {0}", now.hint) : now.from === "host" ? tr("From Vercel") : tr("Not set")}</Badge></p>
          </div>
        );
      })}
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn disabled={busy || !changed.length} onClick={() => void run(async () => { for (const [name] of changed) await saveServiceKey({ data: { name: name!, value: values[name!]! } }); setValues({}); toast.success("Saved. It works from the next call."); await onSaved(); })}>{tr("Save")}</Btn>
        <Btn kind="line" disabled={busy} onClick={() => void run(async () => setAnswer(await testService({ data: { service: service.id } })))}>{tr("Check the saved key")}</Btn>
      </div>
      {answer ? <p role="status" className={`mt-3 rounded-xl p-3 text-sm ${answer.ok ? "bg-mint" : "bg-red-tint"}`}>{answer.message}</p> : null}
    </Card>
  );
}

export function SchoolControls() {
  const { ws } = useCampus();
  const [find, setFind] = useState("");
  const { data, error, reload } = useLoad("schools", () => schoolControls());
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={tr("Opening the schools")} />;
  const rows = data.schools.filter((row) => `${row.name} ${row.city} ${row.orgCode}`.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <div>
      <PageTitle title={tr("Schools")} eyebrow={tr("{0} schools. Founding seats left: {1}", data.schools.length, ws.foundingSlotsLeft)} />
      <Fold title={tr("Send a notice to schools")} hint={tr("It opens under Notices in every school you pick")}><Broadcast /></Fold>
      <div className="mt-3"><Field label={tr("Find a school")} value={find} onChange={(event) => setFind(event.target.value)} placeholder={tr("Name, city or ID")} /></div>
      {rows.map((row) => <SchoolCard key={row.id} row={row} plans={data.plans} onSaved={reload} />)}
      {!rows.length ? <div className="mt-3"><Empty>{tr("No school matches.")}</Empty></div> : null}
      <p className="mt-4 text-sm text-muted">{tr("New requests and new schools are at ")}<a className="font-semibold text-blue" href="/super-admin">{tr("the approval page")}</a>.</p>
    </div>
  );
}

type SchoolRow = Awaited<ReturnType<typeof schoolControls>>["schools"][number];

function SchoolCard({ row, plans, onSaved }: { row: SchoolRow; plans: { id: string; name: string }[]; onSaved: () => Promise<void> }) {
  const [board, setBoard] = useState(row.board);
  const [status, setStatus] = useState(row.status);
  const [planId, setPlanId] = useState(row.planId);
  const [cap, setCap] = useState(String(row.cap));
  const [trialEnds, setTrialEnds] = useState(row.trialEnds);
  const [off, setOff] = useState<string[]>(row.off);
  const { busy, run } = useBusy();
  const [login, setLogin] = useState<{ email: string; password: string } | null>(null);
  return (
    <Fold title={row.name} hint={tr("{0}, {1}, {2} students{3}", row.city, row.board.toUpperCase(), row.students, row.lastDay ? tr(", last attendance {0}", row.lastDay) : tr(", no attendance yet"))}>
      <p className="flex flex-wrap gap-1.5"><Badge tone={toneOf(row.status)}>{row.status}</Badge><Badge>{formatOrgCode(row.orgCode) || tr("No ID")}</Badge><Badge>{tr("{0} staff", row.staff)}</Badge><Badge>{tr("{0} AI answers in 30 days", row.aiCalls)}</Badge></p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Pick label={tr("Board")} items={[["rbse", tr("RBSE")], ["cbse", tr("CBSE")]]} value={board} onChange={setBoard} />
        <Pick label={tr("Status")} items={[["active", tr("Active")], ["trial", tr("Trial")], ["founding", tr("Founding")], ["suspended", tr("Stopped")]]} value={status} onChange={setStatus} />
        <Pick label={tr("Plan")} items={plans.map((plan) => [plan.id, plan.name] as const)} value={planId} onChange={setPlanId} />
        <Field label={tr("Students allowed")} inputMode="numeric" value={cap} onChange={(event) => setCap(event.target.value)} />
        {status === "trial" ? <Field label={tr("Trial's last day")} type="date" value={trialEnds} onChange={(event) => setTrialEnds(event.target.value)} /> : null}
      </div>
      {board !== row.board ? <p className="mt-2 rounded-xl bg-yellow-tint p-3 text-sm">{tr("All {0} children will get {1} books and lessons.", row.students, board.toUpperCase())}</p> : null}
      <h3 className="mt-4 text-base">{tr("What this school can use")}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2">
        {FEATURES.map((feature) => <Check key={feature} label={tr(FEATURE_NAMES[feature][0])} on={!off.includes(feature)} onChange={(on) => setOff(on ? off.filter((item) => item !== feature) : [...off, feature])} />)}
      </div>
      <Btn className="mt-2" disabled={busy} onClick={() => void run(async () => { await saveSchoolControl({ data: { schoolId: row.id, board, status, planId, cap: Number(cap) || 200, trialEnds: status === "trial" ? trialEnds : "", off } }); toast.success(`${row.name} is updated.`); await onSaved(); })}>{tr("Save this school")}</Btn>
      <Btn className="mt-2 ml-2" kind="line" disabled={busy} onClick={() => { if (window.confirm(`Give the office of ${row.name} a new password? The old one stops at once.`)) void run(async () => setLogin(await resetOffice({ data: { schoolId: row.id } }))); }}>{tr("Office forgot its password")}</Btn>
      {login ? <div className="mt-3 rounded-xl bg-mint p-3"><p>{tr("Email ")}<strong className="select-all">{login.email}</strong></p><p>{tr("New password ")}<strong className="text-lg select-all">{login.password}</strong></p><p className="text-sm">{tr("Shown only now. The office sets its own password after signing in.")}</p></div> : null}
    </Fold>
  );
}

function Broadcast() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<"office" | "all">("office");
  const [board, setBoard] = useState("");
  const { busy, run } = useBusy();
  return (
    <div className="grid gap-2">
      <Field label={tr("Title")} value={title} onChange={(event) => setTitle(event.target.value)} />
      <Area label={tr("Message")} value={body} onChange={(event) => setBody(event.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <Pick label={tr("Who reads it")} items={[["office", tr("School office")], ["all", tr("Office, teachers and families")]]} value={audience} onChange={(value) => setAudience(value as "office" | "all")} />
        <Pick label={tr("Schools")} items={[["", tr("All boards")], ["rbse", tr("RBSE only")], ["cbse", tr("CBSE only")]]} value={board} onChange={setBoard} />
      </div>
      <Btn disabled={busy || !title.trim() || !body.trim()} onClick={() => { if (window.confirm("Send this notice to the schools now?")) void run(async () => { const result = await broadcast({ data: { title, body, audience, board } }); setTitle(""); setBody(""); toast.success(`Sent to ${result.schools} schools.`); }); }}>{tr("Send notice")}</Btn>
    </div>
  );
}
