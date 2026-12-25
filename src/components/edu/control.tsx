import { useState } from "react";
import { toast } from "sonner";
import { broadcast, controlHome, listModels, removeProvider, saveLimits, saveProvider, saveSchoolControl, saveServiceKey, schoolControls, testProvider, testService } from "@/lib/edubharat/power-api";
import { FEATURE_NAMES, FEATURES } from "@/lib/edubharat/power";
import { resetOffice } from "@/lib/edubharat/erp-api";
import { formatOrgCode } from "@/lib/edubharat/org-code";
import { Area, Badge, Btn, Card, Check, Empty, Field, Fold, PageTitle, Pick, SectionTitle, toneOf, Waiting } from "./bits";
import { useCampus } from "./provider";
import { useBusy, useLoad } from "./use-load";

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
  if (!data) return <Waiting label="Opening AI control" />;
  return (
    <div>
      <PageTitle title="AI control" eyebrow={`Today: ${data.aiToday.calls} answers, ${data.aiToday.tokens.toLocaleString("en-IN")} tokens`} />
      <Limits home={data} onSaved={reload} />
      <SectionTitle title="AI companies"><Btn kind="line" onClick={() => setEdit("new")}>Add a company</Btn></SectionTitle>
      {!data.canStore ? <p className="mb-3 rounded-card bg-yellow-tint p-3 text-sm">Keys cannot be saved yet. Set EDU_BHARAT_KEY_SECRET on Vercel, then deploy again.</p> : null}
      {edit ? <ProviderForm key={edit === "new" ? "new" : edit.id} old={edit === "new" ? null : edit} onDone={() => { setEdit(null); void reload(); }} onClose={() => setEdit(null)} /> : null}
      <Card>
        {data.providers.map((row, index) => (
          <div key={row.id} className="flex items-center gap-3 border-b border-line py-3 first:pt-0 last:border-0 last:pb-0">
            <span className="w-5 shrink-0 text-center font-bold tabular-nums text-muted">{index + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="leading-tight font-semibold">{companies.find(([id]) => id === row.name)?.[1] ?? row.name}</p>
              <p className="truncate text-sm text-muted">{row.model || "No model"}, key {row.hint}</p>
            </div>
            <Badge tone={row.active ? "green" : "plain"}>{row.active ? "On" : "Off"}</Badge>
            <Btn kind="line" onClick={() => setEdit(row)}>Change</Btn>
          </div>
        ))}
        {!data.providers.length ? <p className="text-sm text-muted">No key is saved in the app.{data.hostAi.length ? ` ${data.hostAi.join(", ")} from Vercel ${data.hostAi.length === 1 ? "is" : "are"} answering.` : " AI will not answer until you add one."}</p> : null}
        {data.providers.length && data.hostAi.length ? <p className="mt-3 text-sm text-muted">If all of these fail, {data.hostAi.join(", ")} from Vercel answers.</p> : null}
      </Card>
      <p className="mt-2 text-sm text-muted">Number 1 answers first. If it is down or its balance is over, the next one answers by itself.</p>
    </div>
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
      <Check label={<strong>AI is on for every school</strong>} on={on} onChange={setOn} />
      <div className="mt-1 grid grid-cols-2 gap-2">
        <Field label="Answers a day, one person" inputMode="numeric" value={user} onChange={(event) => setUser(event.target.value)} />
        <Field label="Answers a day, one school" inputMode="numeric" value={school} onChange={(event) => setSchool(event.target.value)} />
      </div>
      <Check label="Show the “Read on the NCERT site” button. Turn on only after NCERT gives written permission to link." on={ncert} onChange={setNcert} />
      <Btn className="mt-2" disabled={busy} onClick={() => void run(async () => { await saveLimits({ data: { enabled: on, user: Number(user) || 20, school: Number(school) || 200, ncertLinks: ncert } }); toast.success("Saved for every school."); await onSaved(); })}>Save</Btn>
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
      <h3 className="text-lg">{old ? "Change this AI" : "Add an AI company"}</h3>
      <div className="mt-2 grid gap-2 md:grid-cols-2">
        <Pick label="Company" items={companies.map(([id, label]) => [id, label] as const)} value={company} onChange={(next) => { setCompany(next); setBaseUrl(companies.find(([id]) => id === next)?.[2] ?? "https://"); setModels([]); setModel(""); }} />
        {company === "other" ? <Field label="Company name" value={name} onChange={(event) => setName(event.target.value)} /> : null}
        {company === "other" ? <Field label="API address" value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} /> : null}
        <Field label={old ? `New API key (now ${old.hint})` : "API key"} type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={old ? "Leave empty to keep the old key" : ""} />
      </div>
      <Btn className="mt-2" kind="line" disabled={busy} onClick={() => void run(async () => { const list = await listModels({ data: body }); setModels(list); if (list.length) toast.success(`${list.length} models found. Pick one.`); else toast("This key has no model list. Type the model name."); })}>Get the model list</Btn>
      <div className="mt-2 grid gap-2 md:grid-cols-2">
        {models.length ? <Pick label="Model" items={[["", "Choose a model"], ...models.map((id) => [id, id] as const)]} value={models.includes(model) ? model : ""} onChange={setModel} /> : <Field label="Model name" value={model} onChange={(event) => setModel(event.target.value)} />}
        <Field label="Turn, 1 answers first" inputMode="numeric" value={priority} onChange={(event) => setPriority(event.target.value)} />
      </div>
      <Check label="Use this AI" on={active} onChange={setActive} />
      <div className="mt-2 flex flex-wrap gap-2">
        <Btn disabled={busy} onClick={() => void run(async () => { await saveProvider({ data: { ...body, priority: Number(priority) || 10, active } }); toast.success("Saved. Every school uses it now."); onDone(); })}>Save</Btn>
        <Btn kind="line" disabled={busy || !model} onClick={() => void run(async () => setAnswer(await testProvider({ data: body })))}>{busy ? "Please wait…" : "Test it"}</Btn>
        <Btn kind="ghost" onClick={onClose}>Close</Btn>
        {old ? <Btn kind="line" className="ml-auto text-berry" disabled={busy} onClick={() => { if (window.confirm("Remove this AI and its key?")) void run(async () => { await removeProvider({ data: { id: old.id } }); onDone(); }); }}>Remove</Btn> : null}
      </div>
      {answer ? <p role="status" className={`mt-3 rounded-xl p-3 text-sm ${answer.ok ? "bg-mint" : "bg-red-tint"}`}>{answer.message}</p> : null}
    </Card>
  );
}

const services = [
  { id: "fast2sms" as const, title: "Calls and SMS, Fast2SMS", keys: [["FAST2SMS_API_KEY", "API key"], ["FAST2SMS_SENDER_ID", "DLT sender ID"], ["FAST2SMS_TEMPLATE_ID", "DLT message ID"]], help: "The voice file and the rate per call are under Overview. SMS works only with your approved DLT template." },
  { id: "whatsapp" as const, title: "WhatsApp receipts", keys: [["WHATSAPP_TOKEN", "Access token"], ["WHATSAPP_PHONE_ID", "Phone number ID"], ["WHATSAPP_RECEIPT_TEMPLATE", "Approved template name"], ["WHATSAPP_TEMPLATE_LANG", "Template language, such as en or hi"]], help: "The template needs six blanks in this order: school, child, fee, amount, receipt number, link. WhatsApp delivers only a template Meta has approved." },
];

export function ServiceKeys() {
  const { data, error, reload } = useLoad("control", () => controlHome());
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label="Opening the keys" />;
  return (
    <div>
      <PageTitle title="Calling and WhatsApp keys" />
      <p className="mb-3 text-sm text-muted">A key is locked before it is saved and is never shown again. A key saved here is used in place of the one on Vercel.</p>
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
      <h2 className="text-lg">{service.title}</h2>
      <p className="mt-1 text-sm text-muted">{service.help}</p>
      {service.keys.map(([name, label]) => {
        const now = home.keys.find((row) => row.name === name)!;
        return (
          <div key={name} className="mt-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1"><Field label={label!} type={/KEY|TOKEN/.test(name!) ? "password" : "text"} autoComplete="off" value={values[name!] ?? ""} onChange={(event) => setValues({ ...values, [name!]: event.target.value })} placeholder={now.from === "none" ? "Not set" : "Type to change"} /></div>
              {now.from === "app" ? <Btn kind="line" disabled={busy} onClick={() => void run(async () => { await saveServiceKey({ data: { name: name!, value: "" } }); await onSaved(); })}>Remove</Btn> : null}
            </div>
            <p className="mt-1 text-sm"><Badge tone={now.from === "none" ? "red" : "green"}>{now.from === "app" ? `Saved here ${now.hint}` : now.from === "host" ? "From Vercel" : "Not set"}</Badge></p>
          </div>
        );
      })}
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn disabled={busy || !changed.length} onClick={() => void run(async () => { for (const [name] of changed) await saveServiceKey({ data: { name: name!, value: values[name!]! } }); setValues({}); toast.success("Saved. It works from the next call."); await onSaved(); })}>Save</Btn>
        <Btn kind="line" disabled={busy} onClick={() => void run(async () => setAnswer(await testService({ data: { service: service.id } })))}>Check the saved key</Btn>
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
  if (!data) return <Waiting label="Opening the schools" />;
  const rows = data.schools.filter((row) => `${row.name} ${row.city} ${row.orgCode}`.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <div>
      <PageTitle title="Schools" eyebrow={`${data.schools.length} schools. Founding seats left: ${ws.foundingSlotsLeft}`} />
      <Fold title="Send a notice to schools" hint="It opens under Notices in every school you pick"><Broadcast /></Fold>
      <div className="mt-3"><Field label="Find a school" value={find} onChange={(event) => setFind(event.target.value)} placeholder="Name, city or ID" /></div>
      {rows.map((row) => <SchoolCard key={row.id} row={row} plans={data.plans} onSaved={reload} />)}
      {!rows.length ? <div className="mt-3"><Empty>No school matches.</Empty></div> : null}
      <p className="mt-4 text-sm text-muted">New requests and new schools are at <a className="font-semibold text-blue" href="/super-admin">the approval page</a>.</p>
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
    <Fold title={row.name} hint={`${row.city}, ${row.board.toUpperCase()}, ${row.students} students${row.lastDay ? `, last attendance ${row.lastDay}` : ", no attendance yet"}`}>
      <p className="flex flex-wrap gap-1.5"><Badge tone={toneOf(row.status)}>{row.status}</Badge><Badge>{formatOrgCode(row.orgCode) || "No ID"}</Badge><Badge>{row.staff} staff</Badge><Badge>{row.aiCalls} AI answers in 30 days</Badge></p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Pick label="Board" items={[["rbse", "RBSE"], ["cbse", "CBSE"]]} value={board} onChange={setBoard} />
        <Pick label="Status" items={[["active", "Active"], ["trial", "Trial"], ["founding", "Founding"], ["suspended", "Stopped"]]} value={status} onChange={setStatus} />
        <Pick label="Plan" items={plans.map((plan) => [plan.id, plan.name] as const)} value={planId} onChange={setPlanId} />
        <Field label="Students allowed" inputMode="numeric" value={cap} onChange={(event) => setCap(event.target.value)} />
        {status === "trial" ? <Field label="Trial's last day" type="date" value={trialEnds} onChange={(event) => setTrialEnds(event.target.value)} /> : null}
      </div>
      {board !== row.board ? <p className="mt-2 rounded-xl bg-yellow-tint p-3 text-sm">All {row.students} children will get {board.toUpperCase()} books and lessons.</p> : null}
      <h3 className="mt-4 text-base">What this school can use</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2">
        {FEATURES.map((feature) => <Check key={feature} label={FEATURE_NAMES[feature][0]} on={!off.includes(feature)} onChange={(on) => setOff(on ? off.filter((item) => item !== feature) : [...off, feature])} />)}
      </div>
      <Btn className="mt-2" disabled={busy} onClick={() => void run(async () => { await saveSchoolControl({ data: { schoolId: row.id, board, status, planId, cap: Number(cap) || 200, trialEnds: status === "trial" ? trialEnds : "", off } }); toast.success(`${row.name} is updated.`); await onSaved(); })}>Save this school</Btn>
      <Btn className="mt-2 ml-2" kind="line" disabled={busy} onClick={() => { if (window.confirm(`Give the office of ${row.name} a new password? The old one stops at once.`)) void run(async () => setLogin(await resetOffice({ data: { schoolId: row.id } }))); }}>Office forgot its password</Btn>
      {login ? <div className="mt-3 rounded-xl bg-mint p-3"><p>Email <strong className="select-all">{login.email}</strong></p><p>New password <strong className="text-lg select-all">{login.password}</strong></p><p className="text-sm">Shown only now. The office sets its own password after signing in.</p></div> : null}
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
      <Field label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
      <Area label="Message" value={body} onChange={(event) => setBody(event.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <Pick label="Who reads it" items={[["office", "School office"], ["all", "Office, teachers and families"]]} value={audience} onChange={(value) => setAudience(value as "office" | "all")} />
        <Pick label="Schools" items={[["", "All boards"], ["rbse", "RBSE only"], ["cbse", "CBSE only"]]} value={board} onChange={setBoard} />
      </div>
      <Btn disabled={busy || !title.trim() || !body.trim()} onClick={() => { if (window.confirm("Send this notice to the schools now?")) void run(async () => { const result = await broadcast({ data: { title, body, audience, board } }); setTitle(""); setBody(""); toast.success(`Sent to ${result.schools} schools.`); }); }}>Send notice</Btn>
    </div>
  );
}
