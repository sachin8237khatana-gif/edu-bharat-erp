import { Link, useRouter } from "@tanstack/react-router";
import { BookOpen, CalendarDays, Clock, GraduationCap, KeyRound, Languages, MapPin, MessageCircle, Phone, X } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { authClient } from "@/lib/auth/client";
import { perform } from "@/lib/edubharat/api";
import { codeCheck, codeSend, newPassword, schoolDoor, studentCheck, studentEmail, studentPassword } from "@/lib/edubharat/entry-api";
import { familyEmail, familyStart } from "@/lib/edubharat/erp-api";
import { claimOrg } from "@/lib/edubharat/identity-api";
import { resolveTeacher } from "@/lib/edubharat/platform-api";
import { sitePhoto } from "@/lib/edubharat/studio-api";
import { Face, Scene, type Who } from "./art";
import { Btn, Field, Pick } from "./bits";
import { clearDrafts, useDraft } from "./login-draft";
import { chosenLang, LangSwitch, type useSay } from "./public";
import { dropSavedWorkspace } from "./saved-workspace";
import { useBusyPlain } from "./use-plain";
import { PlaceTile } from "./place-tile";
import { toast } from "./words";

export type Door = Awaited<ReturnType<typeof schoolDoor>>;
type Speech = ReturnType<typeof useSay>;

/** Signed in, but not to this desk. Close that session and stay here, so the reason can be read. signOut() would go to the home page. */
async function closeAgain() {
  const session = await authClient.getSession().catch(() => null);
  if (session?.data) await authClient.signOut().catch(() => undefined);
}

function useDoor(door: Door, say: Speech) {
  const { busy, run } = useBusyPlain();
  const enter = async (role: Who) => {
    await claimOrg({ data: { orgCode: door.orgCode, role, lang: chosenLang() } });
    clearDrafts();
    dropSavedWorkspace();
    window.location.assign("/app");
  };
  const go = (job: () => Promise<unknown>) => run(async () => { try { await job(); } catch (error) { await closeAgain(); throw error; } });
  const password = async (email: string, plain: string) => {
    const { error } = await authClient.signIn.email({ email, password: plain });
    if (error) throw new Error(error.status === 401 ? say.t("The ID, mobile or password is wrong.", "आईडी, मोबाइल या पासवर्ड ग़लत है।") : error.message || "Could not sign in.");
  };
  return { busy, run, go, enter, password };
}

const value = (event: FormEvent, name: string) => String(new FormData(event.currentTarget as HTMLFormElement).get(name) ?? "").trim();

function Secret({ say, label, fresh = false }: { say: Speech; label?: string; fresh?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Field label={label ?? say.t("Password", "पासवर्ड")} name="password" type={show ? "text" : "password"} required minLength={8} maxLength={72} autoComplete={fresh ? "new-password" : "current-password"} />
      <button type="button" className="absolute right-1 bottom-0 min-h-11 px-3 text-sm font-semibold text-blue" onClick={() => setShow(!show)}>{show ? say.t("Hide", "छिपाएँ") : say.t("Show", "दिखाएँ")}</button>
    </div>
  );
}

function Ways<T extends string>({ items, value: now, onChange }: { items: (readonly [T, string])[]; value: T; onChange: (next: T) => void }) {
  return (
    <div role="tablist" className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-sunk p-1">
      {items.map(([id, name]) => <button key={id} type="button" role="tab" aria-selected={now === id} onClick={() => onChange(id)} className={`min-h-13 rounded-lg px-1.5 leading-tight font-semibold ${now === id ? "bg-surface text-ink shadow-lift" : "text-muted"}`}>{name}</button>)}
    </div>
  );
}

const big = "min-h-13 w-full text-lg";

/* ---------- Office, teacher, driver ---------- */

function StaffLogin({ door, say, role }: { door: Door; say: Speech; role: "school" | "teacher" | "driver" }) {
  const { t } = say;
  const { busy, go, enter, password } = useDoor(door, say);
  const [typed, setTyped] = useDraft(`${door.orgCode}:${role}:who`, "");
  const id = { name: "who", value: typed, onChange: (event: ChangeEvent<HTMLInputElement>) => setTyped(event.target.value), required: true, autoComplete: "username" };
  return (
    <form className="grid gap-3" onSubmit={(event) => {
      event.preventDefault();
      const who = value(event, "who");
      const plain = value(event, "password");
      void go(async () => {
        const email = role === "school" ? who : (await resolveTeacher({ data: { orgCode: door.orgCode, teacherId: who } })).email;
        await password(email, plain);
        await enter(role);
      });
    }}>
      {role === "school" ? <Field label={t("Email", "ईमेल")} type="email" {...id} /> : <Field label={role === "teacher" ? "Teacher ID" : "Driver ID"} {...id} placeholder={role === "teacher" ? "T0142" : "D0142"} />}
      <Secret say={say} />
      <Btn type="submit" disabled={busy} className={big}>{busy ? t("Please wait…", "थोड़ा रुकें…") : t("Sign in", "खोलें")}</Btn>
      <p className="text-sm text-muted">{role === "school" ? t("Forgot the password? Edu Bharat support can give this office a new one.", "पासवर्ड भूल गए? Edu Bharat से नया पासवर्ड मिल सकता है।") : t("The office gives this ID and a first password. Forgot it? The office can give a new one.", "यह आईडी और पहला पासवर्ड दफ़्तर देता है। भूल गए तो दफ़्तर से नया लें।")}</p>
    </form>
  );
}

/* ---------- Students and parents ---------- */

/** The code goes to the mobile in the school's register. A right code signs in by itself; then a password can be made. */
function CodeLogin({ door, say, role }: { door: Door; say: Speech; role: "student" | "parent" }) {
  const { t, hi, lang } = say;
  const { busy, go, enter, run } = useDoor(door, say);
  // Reading the code means leaving for WhatsApp, so the page must still be waiting for it afterwards.
  const [who, setWho] = useDraft(`${door.orgCode}:${role}:who`, "");
  const [klass, setKlass] = useDraft(`${door.orgCode}:${role}:class`, "");
  const [sent, setSent] = useDraft<{ id: string; tail: string } | null>(`${door.orgCode}:${role}:sent`, null);
  const [inside, setInside] = useState(false);
  const ask = () => go(async () => setSent(await codeSend({ data: { orgCode: door.orgCode, role, who, classLabel: klass, lang } })));
  if (inside) {
    return (
      <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); const plain = value(event, "password"); void run(async () => { await newPassword({ data: { password: plain } }); await enter(role); }); }}>
        <p className="rounded-xl bg-mint p-3 font-semibold text-green">{t("The code is right. Make a password, so the next login needs no code.", "कोड सही है। पासवर्ड बना लें, अगली बार कोड नहीं चाहिए।")}</p>
        <Secret say={say} fresh label={t("New password, at least 8 letters", "नया पासवर्ड, कम से कम 8 अक्षर")} />
        <Btn type="submit" disabled={busy} className={big}>{t("Save and open", "सहेजें और खोलें")}</Btn>
        <Btn kind="ghost" disabled={busy} onClick={() => void run(() => enter(role))}>{t("Open without a password now", "अभी बिना पासवर्ड खोलें")}</Btn>
      </form>
    );
  }
  if (sent) {
    return (
      <form className="grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        const code = value(event, "code");
        void go(async () => {
          const { token } = await codeCheck({ data: { orgCode: door.orgCode, role, id: sent.id, code } });
          const opened = await authClient.$fetch("/one-time-token/verify", { method: "POST", body: { token } });
          if (opened.error) throw new Error("Could not sign in. Ask for a new code.");
          setInside(true);
        });
      }}>
        <p>{hi ? <>WhatsApp पर कोड भेजा है, मोबाइल के आख़िरी अंक <strong>{sent.tail}</strong>.</> : <>The code went on WhatsApp to the mobile ending <strong>{sent.tail}</strong>.</>}</p>
        <Field label={t("6-digit code", "6 अंकों का कोड")} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required autoFocus />
        <Btn type="submit" disabled={busy} className={big}>{busy ? t("Please wait…", "थोड़ा रुकें…") : t("Open", "खोलें")}</Btn>
        <div className="grid grid-cols-2 gap-2"><Btn kind="ghost" disabled={busy} onClick={() => void ask()}>{t("Send it again", "फिर से भेजें")}</Btn><Btn kind="ghost" disabled={busy} onClick={() => setSent(null)}>{role === "student" ? t("Change the number", "नंबर बदलें") : t("Change the mobile", "मोबाइल बदलें")}</Btn></div>
      </form>
    );
  }
  return (
    <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void ask(); }}>
      {role === "student" ? <ClassAndNumber door={door} say={say} klass={klass} setKlass={setKlass} number={who} setNumber={setWho} /> : <Field label={t("Mobile written at the school", "स्कूल में लिखा मोबाइल")} value={who} onChange={(event) => setWho(event.target.value)} inputMode="tel" autoComplete="tel" required />}
      <Btn type="submit" disabled={busy || (role === "student" && !klass)} className={big}><MessageCircle aria-hidden className="h-5 w-5" />{busy ? t("Sending…", "भेज रहे हैं…") : t("Send the code on WhatsApp", "WhatsApp पर कोड भेजें")}</Btn>
      <p className="text-sm text-muted">{role === "student" ? t("It goes to your parent's mobile in the school's register.", "कोड स्कूल के रजिस्टर में लिखे अभिभावक के मोबाइल पर जाता है।") : t("All your children on this mobile open together.", "इस मोबाइल वाले आपके सारे बच्चे एक साथ खुलेंगे।")}</p>
    </form>
  );
}

function ClassAndNumber({ door, say, klass, setKlass, number, setNumber }: { door: Door; say: Speech; klass: string; setKlass: (next: string) => void; number: string; setNumber: (next: string) => void }) {
  const { t, hi } = say;
  return (
    <div className="grid grid-cols-2 gap-2">
      <Pick label={t("Class", "कक्षा")} value={klass} onChange={setKlass} items={[["", t("Choose", "चुनें")], ...door.classes.map((label) => [label, /^\d/.test(label) ? (hi ? `कक्षा ${label}` : `Class ${label}`) : label] as const)]} />
      <Field label={t("Register number", "रजिस्टर नंबर")} value={number} onChange={(event) => setNumber(event.target.value)} autoComplete="username" autoCapitalize="characters" required />
    </div>
  );
}

/** The school's own code, for a family with no birth date in the register and no WhatsApp. */
function SchoolCode({ door, say, role }: { door: Door; say: Speech; role: "student" | "parent" }) {
  const { t } = say;
  const { busy, go, enter, password } = useDoor(door, say);
  const [mobile, setMobile] = useDraft(`${door.orgCode}:${role}:mobile`, "");
  return (
    <form className="grid gap-3" onSubmit={(event) => {
      event.preventDefault();
      const [phone, code, plain] = [value(event, "phone"), value(event, "code"), value(event, "password")];
      void go(async () => {
        const start = await familyStart({ data: { orgCode: door.orgCode, phone, code, role, password: plain } });
        await password(start.email, plain);
        await perform({ data: { type: "invite.accept", code: start.code } });
        await enter(role);
      });
    }}>
      <Field label={t("Mobile written at the school", "स्कूल में लिखा मोबाइल")} name="phone" value={mobile} onChange={(event) => setMobile(event.target.value)} inputMode="tel" required autoComplete="tel" />
      <Field label={t("Code from the school", "स्कूल का कोड")} name="code" required autoComplete="one-time-code" autoCapitalize="characters" />
      <Secret say={say} fresh label={t("Make your password", "नया पासवर्ड बनाएँ")} />
      <Btn type="submit" disabled={busy} className={big}>{busy ? t("Please wait…", "थोड़ा रुकें…") : t("Save password and open", "पासवर्ड सहेजें और खोलें")}</Btn>
      <p className="text-sm text-muted">{t("The office gives this code on paper. It works once.", "यह कोड दफ़्तर पर्ची पर देता है। एक बार चलता है।")}</p>
    </form>
  );
}

function StudentLogin({ door, say }: { door: Door; say: Speech }) {
  const { t, hi } = say;
  const [way, setWay] = useDraft<"first" | "password" | "code" | "school">(`${door.orgCode}:student:way`, "first");
  const { busy, go, enter, password } = useDoor(door, say);
  const [klass, setKlass] = useDraft(`${door.orgCode}:student:class`, "");
  const [number, setNumber] = useDraft(`${door.orgCode}:student:who`, "");
  const [ready, setReady] = useState<{ ticket: string; name: string; register: string } | null>(null);
  const wait = t("Please wait…", "थोड़ा रुकें…");
  return (
    <div className="grid gap-4">
      <Ways value={way === "school" ? "first" : way} onChange={(next) => { setWay(next); setReady(null); }} items={[["first", t("First time", "पहली बार")], ["password", t("I have a password", "पासवर्ड है")], ...(door.otp ? [["code", t("WhatsApp code", "WhatsApp कोड")] as const] : [])]} />
      {way === "first" && !ready ? (
        <form className="grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          const dob = value(event, "dob");
          void go(async () => setReady(await studentCheck({ data: { orgCode: door.orgCode, register: number, classLabel: klass, dob } })));
        }}>
          <ClassAndNumber door={door} say={say} klass={klass} setKlass={setKlass} number={number} setNumber={setNumber} />
          <Field label={t("Date of birth", "जन्म तिथि")} name="dob" type="date" required max={new Date().toISOString().slice(0, 10)} />
          <Btn type="submit" disabled={busy || !klass} className={big}>{busy ? wait : t("Continue", "आगे बढ़ें")}</Btn>
          <p className="text-sm text-muted">{t("No register number? Write the roll number of your class.", "रजिस्टर नंबर नहीं पता? अपनी कक्षा का रोल नंबर लिखें।")}</p>
        </form>
      ) : null}
      {way === "first" && ready ? (
        <form className="grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          const [plain, again] = [value(event, "password"), value(event, "again")];
          if (plain !== again) { toast.error(t("The two passwords are different.", "दोनों पासवर्ड अलग हैं।")); return; }
          void go(async () => { const { email } = await studentPassword({ data: { ticket: ready.ticket, password: plain } }); await password(email, plain); await enter("student"); });
        }}>
          <div className="rounded-xl bg-mint p-3.5 text-green">
            <p className="text-lg leading-tight font-semibold">{hi ? `नमस्ते ${ready.name}!` : `Hello ${ready.name}!`}</p>
            <p className="mt-0.5">{t("Your register number for every login:", "हर बार लॉगिन के लिए आपका रजिस्टर नंबर:")} <strong className="text-xl tracking-wide">{ready.register}</strong></p>
          </div>
          <Secret say={say} fresh label={t("Make your password, at least 8 letters", "अपना पासवर्ड बनाएँ, कम से कम 8 अक्षर")} />
          <Field label={t("The same password again", "वही पासवर्ड दोबारा")} name="again" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
          <Btn type="submit" disabled={busy} className={big}>{busy ? wait : t("Save password and open", "पासवर्ड सहेजें और खोलें")}</Btn>
        </form>
      ) : null}
      {way === "password" ? (
        <form className="grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          const [register, plain] = [value(event, "register"), value(event, "password")];
          void go(async () => { const { email } = await studentEmail({ data: { orgCode: door.orgCode, register, password: plain } }); await password(email, plain); await enter("student"); });
        }}>
          <Field label={t("Register number", "रजिस्टर नंबर")} name="register" required value={number} onChange={(event) => setNumber(event.target.value)} autoComplete="username" autoCapitalize="characters" />
          <Secret say={say} />
          <Btn type="submit" disabled={busy} className={big}>{busy ? wait : t("Open my desk", "खोलें")}</Btn>
          <p className="text-sm text-muted">{door.otp ? t("Forgot it? Use the WhatsApp code.", "भूल गए? WhatsApp कोड से खोलें।") : t("Forgot it? Ask the office for a new code.", "भूल गए? दफ़्तर से नया कोड लें।")}</p>
        </form>
      ) : null}
      {way === "code" ? <CodeLogin door={door} say={say} role="student" /> : null}
      {way === "school" ? <SchoolCode door={door} say={say} role="student" /> : <OtherWay onClick={() => setWay("school")} say={say} />}
    </div>
  );
}

function OtherWay({ onClick, say }: { onClick: () => void; say: Speech }) {
  return <button type="button" onClick={onClick} className="flex min-h-11 items-center justify-center gap-2 font-semibold text-blue"><KeyRound aria-hidden className="h-4.5 w-4.5" />{say.t("The school gave me a code", "स्कूल ने कोड दिया है")}</button>;
}

function ParentLogin({ door, say }: { door: Door; say: Speech }) {
  const { t } = say;
  const [way, setWay] = useDraft<"password" | "code" | "school">(`${door.orgCode}:parent:way`, door.otp ? "code" : "password");
  const [mobile, setMobile] = useDraft(`${door.orgCode}:parent:mobile`, "");
  const { busy, go, enter, password } = useDoor(door, say);
  return (
    <div className="grid gap-4">
      <Ways value={way} onChange={setWay} items={[...(door.otp ? [["code", t("WhatsApp code", "WhatsApp कोड")] as const] : []), ["password", t("I have a password", "पासवर्ड है")], ["school", t("School's code", "स्कूल का कोड")]]} />
      {way === "password" ? (
        <form className="grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          const [phone, plain] = [value(event, "phone"), value(event, "password")];
          void go(async () => { const { email } = await familyEmail({ data: { orgCode: door.orgCode, phone, role: "parent", password: plain } }); await password(email, plain); await enter("parent"); });
        }}>
          <Field label={t("Mobile written at the school", "स्कूल में लिखा मोबाइल")} name="phone" value={mobile} onChange={(event) => setMobile(event.target.value)} inputMode="tel" required autoComplete="username" />
          <Secret say={say} />
          <Btn type="submit" disabled={busy} className={big}>{busy ? t("Please wait…", "थोड़ा रुकें…") : t("Open", "खोलें")}</Btn>
        </form>
      ) : way === "code" ? <CodeLogin door={door} say={say} role="parent" /> : <SchoolCode door={door} say={say} role="parent" />}
      <p className="text-sm text-muted">{t("Two or three children in this school? One login shows them all.", "इस स्कूल में दो-तीन बच्चे हैं? एक ही लॉगिन में सब दिखेंगे।")}</p>
    </div>
  );
}

/* ---------- The page ---------- */

const listed = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

/** The school's own page after its Organization ID: its picture and name, a door for each kind of person, then what the school wrote about itself. */
export function SchoolFront({ door, say, role, onRole, onChange }: { door: Door; say: Speech; role: Who | null; onRole: (next: Who | null) => void; onChange: () => void }) {
  const { t, hi } = say;
  // The workspace is fetched while the person types, so it is already on the phone when they sign in.
  const router = useRouter();
  useEffect(() => { if (role) void router.preloadRoute({ to: "/app" }).catch(() => undefined); }, [role, router]);
  const [view, setView] = useState<{ title: string; image: string } | null>(null);
  const page = door.page;
  const cover = page?.photos[0];
  const tel = page?.phone.replace(/[^\d+]/g, "") ?? "";
  const people: { id: Who; title: string; hint: string; on: boolean }[] = [
    { id: "student", title: t("Student", "विद्यार्थी"), hint: t("Register number", "रजिस्टर नंबर"), on: door.roles.student },
    { id: "parent", title: t("Parent", "अभिभावक"), hint: t("Mobile number", "मोबाइल नंबर"), on: door.roles.parent },
    { id: "teacher", title: t("Teacher", "शिक्षक"), hint: "Teacher ID", on: door.roles.teacher },
    { id: "school", title: t("Principal and office", "प्रधानाचार्य और दफ़्तर"), hint: t("Email", "ईमेल"), on: true },
    { id: "driver", title: t("Driver", "चालक"), hint: "Driver ID", on: door.roles.driver },
  ];
  const chosen = people.find((item) => item.id === role && item.on);
  const facts = ([[GraduationCap, t("Board", "बोर्ड"), door.board], [Languages, t("Medium", "माध्यम"), t(door.medium, door.medium === "Hindi" ? "हिंदी" : door.medium === "English" ? "अंग्रेज़ी" : door.medium)], [CalendarDays, t("Session", "सत्र"), door.year], [Clock, t("Timings", "समय"), page?.timings ?? ""]] as const).filter(([, , text]) => text);
  const block = (title: string, body: ReactNode) => <section className="mt-3 rounded-card bg-surface p-5 shadow-lift"><h2 className="text-xl">{title}</h2>{body}</section>;
  return (
    <main lang={say.lang} className="min-h-dvh bg-bg pb-10 text-ink">
      <header className="relative overflow-hidden text-white" style={{ background: door.color }}>
        {cover ? <img src={cover.thumb} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <Scene name="school" className="absolute inset-0 h-full w-full opacity-60" />}
        <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${door.color}55 0%, ${door.color}cc 55%, ${door.color} 100%)` }} />
        <div className="relative mx-auto max-w-3xl px-4 pt-3 pb-20">
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={onChange} className="min-h-11 rounded-full bg-black/35 px-4 font-semibold">{t("Another school", "दूसरा स्कूल")}</button>
            <LangSwitch lang={say.lang} choose={say.choose} className="bg-white/90 !text-[#17224d]" />
          </div>
          <div className="mt-16 flex items-end gap-4">
            <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-3xl bg-white text-4xl font-bold shadow-lift" style={{ color: door.color }}>{door.logoUrl ? <img src={door.logoUrl} alt="" className="h-full w-full object-contain p-1.5" /> : door.displayName.slice(0, 1)}</span>
            <div className="min-w-0"><h1 className="text-[1.9rem] leading-[1.08] text-white md:text-4xl">{door.displayName}</h1><p className="mt-1 flex items-center gap-1.5 text-white/90"><MapPin aria-hidden className="h-4 w-4 shrink-0" />{[door.city, door.stateName].filter(Boolean).join(", ")}</p></div>
          </div>
          {page?.line ? <p className="mt-4 text-lg leading-snug">{page.line}</p> : null}
        </div>
      </header>
      <div className="relative mx-auto -mt-14 max-w-3xl px-3">
        <section className="rounded-card bg-surface p-4 shadow-lift md:p-6">
          {!chosen ? (
            <>
              <h2 className="text-xl">{t("Who are you?", "आप कौन हैं?")}</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-4">
                {people.filter((item) => item.on).map((item, index, all) => (
                  <button key={item.id} type="button" onClick={() => onRole(item.id)} className={`flex flex-col items-center rounded-card border border-line bg-surface px-2 py-3.5 text-center transition active:scale-[0.97] ${index === all.length - 1 && all.length % 2 ? "col-span-2 md:col-span-1" : ""}`}>
                    <Face who={item.id} className="h-20 w-20" />
                    <span className="mt-2 block text-lg leading-tight font-semibold">{item.title}</span><span className="block text-sm text-muted">{item.hint}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 flex items-center gap-3">
                <Face who={chosen.id} className="h-14 w-14" />
                <h2 className="flex-1 text-xl leading-tight">{chosen.title}</h2>
                <button type="button" onClick={() => onRole(null)} className="min-h-11 shrink-0 font-semibold text-blue">{t("Change", "बदलें")}</button>
              </div>
              {chosen.id === "student" ? <StudentLogin door={door} say={say} /> : chosen.id === "parent" ? <ParentLogin door={door} say={say} /> : <StaffLogin key={chosen.id} door={door} say={say} role={chosen.id} />}
            </>
          )}
        </section>

        <dl className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          {facts.map(([Icon, label, text]) => <div key={label} className="rounded-card bg-surface p-3.5 shadow-lift"><dt className="flex items-center gap-1.5 text-sm text-muted"><Icon aria-hidden className="h-4 w-4" />{label}</dt><dd className="mt-0.5 leading-tight font-semibold">{text}</dd></div>)}
        </dl>
        {page?.admission !== false ? (
          <Link to="/admit" search={{ org: door.orgCode.replace(/\D/g, "") }} className="mt-3 flex min-h-16 items-center gap-3 rounded-card p-4 text-white shadow-lift" style={{ background: door.color }}>
            <BookOpen aria-hidden className="h-7 w-7 shrink-0" /><span className="flex-1 text-lg leading-tight font-semibold">{t("Take admission in this school", "इस स्कूल में प्रवेश लें")}</span><span className="rounded-full bg-white px-4 py-2 font-semibold" style={{ color: door.color }}>{t("Fill form", "फ़ॉर्म भरें")}</span>
          </Link>
        ) : null}
        {page?.photos.length ? block(t("Our school", "हमारा स्कूल"), <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-4">{page.photos.map((photo) => <button key={photo.id} type="button" aria-label={photo.title || t("School photo", "स्कूल की तस्वीर")} className="aspect-square overflow-hidden rounded-xl" onClick={() => void sitePhoto({ data: { org: door.orgCode, id: photo.id } }).then((full) => setView({ title: photo.title, image: full.image })).catch(() => undefined)}><img src={photo.thumb} alt="" loading="lazy" className="h-full w-full object-cover" /></button>)}</div>) : null}
        {page?.about ? block(t("About the school", "स्कूल के बारे में"), <p className="mt-2 leading-relaxed whitespace-pre-line">{page.about}</p>) : null}
        {page && listed(page.facilities).length ? block(t("At this school", "यहाँ क्या-क्या है"), <ul className="mt-3 flex flex-wrap gap-2">{listed(page.facilities).map((item) => <li key={item} className="rounded-full bg-sunk px-3.5 py-2 font-medium">{item}</li>)}</ul>) : null}
        {page?.message ? block(t("From the principal", "प्रधानाचार्य की बात"), <><p className="mt-2 leading-relaxed whitespace-pre-line">{page.message}</p>{page.principal ? <p className="mt-2 font-semibold">{page.principal}</p> : null}</>) : null}
        {page?.notices.length ? block(t("Notices", "सूचनाएँ"), <ul className="mt-1">{page.notices.map((notice) => <li key={notice.on + notice.title + notice.body} className="border-b border-line py-3 last:border-0 last:pb-0"><p className="text-sm text-muted">{new Date(`${notice.on}T00:00:00Z`).toLocaleDateString(hi ? "hi-IN" : "en-IN", { day: "numeric", month: "long", timeZone: "UTC" })}</p><p className="font-semibold">{notice.title}</p><p>{notice.body}</p></li>)}</ul>) : null}
        {door.social.length ? block(t("Follow the school", "स्कूल से जुड़ें"), <ul className="mt-3 grid gap-2 sm:grid-cols-2">{door.social.map((item) => <li key={item.link}><a href={item.link} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-3 rounded-xl bg-sunk p-2 font-semibold"><PlaceTile kind={item.kind} /><span className="min-w-0 truncate">{item.name}</span></a></li>)}</ul>) : null}
        {page && (page.address || tel) ? block(t("Visit or call", "पता और फ़ोन"), <>{page.address ? <p className="mt-2 flex items-start gap-2.5"><MapPin aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-muted" />{page.address}</p> : null}{tel ? <a href={`tel:${tel}`} className="mt-1 flex min-h-11 items-center gap-2.5 font-semibold text-blue"><Phone aria-hidden className="h-5 w-5 shrink-0" />{page.phone}</a> : null}</>) : null}
      </div>
      {view ? <div role="dialog" aria-modal="true" aria-label={view.title || t("School photo", "स्कूल की तस्वीर")} className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-3" onClick={() => setView(null)}><img src={view.image} alt={view.title} className="max-h-[88dvh] max-w-full rounded-lg object-contain" /><button type="button" autoFocus aria-label={t("Close photo", "तस्वीर बंद करें")} className="absolute top-3 right-3 grid h-12 w-12 place-items-center rounded-full bg-black/60 text-white"><X aria-hidden className="h-6 w-6" /></button></div> : null}
    </main>
  );
}
