import { useEffect, useState, type FormEvent } from "react";
import { ChevronRight } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { perform } from "@/lib/edubharat/api";
import { claimOrg } from "@/lib/edubharat/identity-api";
import { familyEmail, familyStart } from "@/lib/edubharat/erp-api";
import { lookupOrg, resolveTeacher } from "@/lib/edubharat/platform-api";
import { Face } from "./art";
import { Btn, Field } from "./bits";
import { chosenLang, type Say } from "./public";
import { toast } from "./words";

type SchoolCard = Awaited<ReturnType<typeof lookupOrg>>;
type RoleName = "school" | "teacher" | "parent" | "student" | "driver";

const LAST = "eb-last-org";

export function InstituteSignIn({ orgDefault = "", t }: { orgDefault?: string; t: Say }) {
  const [orgCode, setOrgCode] = useState(orgDefault);
  const [school, setSchool] = useState<SchoolCard | null>(null);
  const [role, setRole] = useState<RoleName | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  // A family's first login, or a new password, needs the school's code. Every login after that needs only the password.
  const [first, setFirst] = useState(false);

  async function findSchool(event?: FormEvent) {
    event?.preventDefault();
    setBusy(true);
    try {
      const found = await lookupOrg({ data: { orgCode } });
      setSchool(found);
      setRole(null);
      try { localStorage.setItem(LAST, `EB-${found.orgCode.replace(/\D/g, "")}`); } catch { /* Only saves typing next time. */ }
    } catch (error) {
      setSchool(null);
      toast.error(error instanceof Error ? error.message : "No live school found for this Organization ID.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (orgDefault.replace(/\D/g, "").length >= 6) void findSchool();
    else try { setOrgCode(localStorage.getItem(LAST) ?? ""); } catch { /* A private window may refuse storage. */ }
    // The prefilled ID from a live-school card should open step 2 immediately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgDefault]);

  /** Signed in, but not to this desk. Close that session and stay here, so the reason can be read. signOut() would go to the home page. */
  async function closeAgain() {
    const session = await authClient.getSession().catch(() => null);
    if (session?.data) await authClient.signOut().catch(() => undefined);
  }

  async function enterCampus(nextRole: "school" | "teacher" | "parent" | "student" | "driver") {
    await claimOrg({ data: { orgCode: school?.orgCode ?? orgCode, role: nextRole } });
    const language = chosenLang();
    if (language) await perform({ data: { type: "profile", language } }).catch(() => undefined);
    window.location.assign("/app");
  }

  async function management(event: FormEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    setBusy(true);
    try {
      const { error } = await authClient.signIn.email({
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
        callbackURL: "/app",
      });
      if (error) {
        toast.error(error.message || "Email or password is wrong.");
        return;
      }
      await enterCampus("school");
    } catch (error) {
      await closeAgain();
      toast.error(error instanceof Error ? error.message : "This account is not the school office.");
    } finally {
      setBusy(false);
    }
  }

  async function driver(event: FormEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    setBusy(true);
    try {
      const found = await resolveTeacher({
        data: { orgCode: school?.orgCode ?? orgCode, teacherId: String(form.get("driverId") ?? "") },
      });
      const { error } = await authClient.signIn.email({
        email: found.email,
        password: String(form.get("password") ?? ""),
        callbackURL: "/app",
      });
      if (error) {
        toast.error(error.message || "Driver ID or password is wrong.");
        return;
      }
      await enterCampus("driver");
    } catch (error) {
      await closeAgain();
      toast.error(error instanceof Error ? error.message : "Could not open the driver desk.");
    } finally {
      setBusy(false);
    }
  }

  async function teacher(event: FormEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    setBusy(true);
    try {
      const found = await resolveTeacher({
        data: { orgCode: school?.orgCode ?? orgCode, teacherId: String(form.get("teacherId") ?? "") },
      });
      const { error } = await authClient.signIn.email({
        email: found.email,
        password: String(form.get("password") ?? ""),
        callbackURL: "/app",
      });
      if (error) {
        toast.error(error.message || "Teacher ID or password is wrong.");
        return;
      }
      await enterCampus("teacher");
    } catch (error) {
      await closeAgain();
      toast.error(error instanceof Error ? error.message : "Could not open the teacher desk.");
    } finally {
      setBusy(false);
    }
  }

  async function family(event: FormEvent, familyRole: "parent" | "student") {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const phone = String(form.get("phone") ?? "");
    const password = String(form.get("password") ?? "");
    const org = school?.orgCode ?? orgCode;
    setBusy(true);
    try {
      const start = first ? await familyStart({ data: { orgCode: org, phone, code: String(form.get("code") ?? ""), role: familyRole, password } }) : null;
      const email = start?.email ?? (await familyEmail({ data: { orgCode: org, phone, role: familyRole, password } })).email;
      const result = await authClient.signIn.email({ email, password, callbackURL: "/app" });
      if (result.error) {
        toast.error(result.error.status === 401 ? "Mobile or password is wrong. मोबाइल या पासवर्ड ग़लत है।" : result.error.message || "Could not sign in.");
        return;
      }
      if (start) await perform({ data: { type: "invite.accept", code: start.code } });
      await enterCampus(familyRole);
    } catch (error) {
      await closeAgain();
      toast.error(error instanceof Error ? error.message : "Could not open the family desk.");
    } finally {
      setBusy(false);
    }
  }

  const wait = t("Please wait…", "थोड़ा रुकें…");
  if (!school) {
    return (
      <form className="grid gap-3" onSubmit={(event) => void findSchool(event)}>
        <label className="block">
          <span className="text-lg font-semibold">{t("Organization ID", "स्कूल की Organization ID")}</span>
          <input value={orgCode} autoComplete="off" placeholder="EB-482931" onChange={(event) => setOrgCode(event.target.value.toUpperCase())} className="mt-1.5 min-h-14 w-full rounded-xl border border-line px-4 text-2xl font-bold tracking-wide text-ink" />
        </label>
        <Btn type="submit" disabled={busy} className="min-h-13 text-lg">{busy ? wait : t("Continue", "आगे बढ़ें")}</Btn>
        <p className="text-muted">{t("Your school office gives you this ID. It is also printed on the login slip.", "यह आईडी स्कूल का दफ़्तर देता है। लॉगिन की पर्ची पर भी छपी है।")}</p>
      </form>
    );
  }

  const choices: { id: RoleName; title: string; hint: string; on: boolean }[] = [
    { id: "parent", title: t("Parent", "अभिभावक"), hint: t("Mobile number", "मोबाइल नंबर"), on: school.roles.parent },
    { id: "student", title: t("Student", "विद्यार्थी"), hint: t("Mobile number", "मोबाइल नंबर"), on: school.roles.student },
    { id: "teacher", title: t("Teacher", "शिक्षक"), hint: t("Teacher ID", "Teacher ID"), on: school.roles.teacher },
    { id: "school", title: t("School office", "स्कूल दफ़्तर"), hint: t("Email", "ईमेल"), on: true },
    { id: "driver", title: t("Driver", "चालक"), hint: t("Driver ID", "Driver ID"), on: school.roles.driver },
  ];
  const chosen = choices.find((item) => item.id === role);

  return (
    <div>
      <div className="flex items-center gap-3 border-b border-line pb-4">
        <span className="grid h-13 w-13 shrink-0 place-items-center rounded-2xl text-2xl font-bold text-white" style={{ background: school.color }}>{school.displayName.slice(0, 1)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-xl leading-tight font-semibold">{school.displayName}</p>
          <p className="text-sm text-muted">{school.city}, ID {school.orgCode}</p>
        </div>
        <button type="button" className="min-h-11 shrink-0 font-semibold text-blue" onClick={() => { setSchool(null); setRole(null); }}>{t("Change", "बदलें")}</button>
      </div>
      {!chosen ? (
        <>
          <h2 className="mt-4 text-lg">{t("Who are you?", "आप कौन हैं?")}</h2>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {choices.filter((item) => item.on).map((item) => (
              <button key={item.id} type="button" className="flex flex-col items-center rounded-card border border-line bg-surface px-2 py-3.5 text-center transition active:scale-[0.97] last:odd:col-span-2" onClick={() => setRole(item.id)}>
                <Face who={item.id} className="h-20 w-20" />
                <span className="mt-2 block text-lg leading-tight font-semibold">{item.title}</span><span className="block text-sm text-muted">{item.hint}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setRole(null)} className="mt-4 flex w-full items-center gap-3 rounded-xl bg-sunk p-2 text-left">
          <Face who={chosen.id} className="h-12 w-12" />
          <span className="flex-1 text-lg font-semibold">{chosen.title}</span>
          <span className="flex items-center pr-1 text-sm font-semibold text-blue">{t("Choose another role", "कोई और")}<ChevronRight aria-hidden className="h-4 w-4" /></span>
        </button>
      )}
      {role === "school" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void management(event)}>
          <Field label={t("Email", "ईमेल")} name="email" type="email" required autoComplete="username" />
          <Password t={t} show={show} setShow={setShow} />
          <Btn type="submit" disabled={busy} className="min-h-13 text-lg">{busy ? wait : t("Sign in to the office", "दफ़्तर खोलें")}</Btn>
          <p className="text-sm text-muted">{t("Forgot the password? Edu Bharat support can give this office a new one.", "पासवर्ड भूल गए? Edu Bharat से नया पासवर्ड मिल सकता है।")}</p>
        </form>
      ) : null}
      {role === "teacher" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void teacher(event)}>
          <Field label="Teacher ID" name="teacherId" required autoComplete="username" placeholder="T0142" />
          <Password t={t} show={show} setShow={setShow} />
          <Btn type="submit" disabled={busy} className="min-h-13 text-lg">{busy ? wait : t("Sign in as teacher", "शिक्षक डेस्क खोलें")}</Btn>
          <p className="text-sm text-muted">{t("The office gives this ID and a first password. Forgot it? The office can give a new one.", "यह आईडी और पहला पासवर्ड दफ़्तर देता है। भूल गए तो दफ़्तर से नया लें।")}</p>
        </form>
      ) : null}
      {role === "parent" || role === "student" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void family(event, role)}>
          <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-sunk p-1">
            {([[false, t("I have a password", "पासवर्ड है")], [true, t("First time, or forgot", "पहली बार या भूल गए")]] as const).map(([value, name]) => (
              <button key={name} type="button" role="tab" aria-selected={first === value} onClick={() => setFirst(value)} className={`min-h-13 rounded-lg px-2 leading-tight font-semibold ${first === value ? "bg-surface text-ink shadow-lift" : "text-muted"}`}>{name}</button>
            ))}
          </div>
          <Field label={t("Registered mobile", "स्कूल में लिखा मोबाइल")} name="phone" inputMode="tel" required autoComplete="username" />
          {first ? <Field label={t("Code from the school", "स्कूल का कोड")} name="code" required autoComplete="one-time-code" autoCapitalize="characters" /> : null}
          <Password t={t} key={String(first)} show={show} setShow={setShow} label={first ? t("Make your password", "नया पासवर्ड बनाएँ") : t("Password", "पासवर्ड")} fresh={first} />
          <Btn type="submit" disabled={busy} className="min-h-13 text-lg">{busy ? wait : first ? t("Save password and open", "पासवर्ड सहेजें और खोलें") : t("Open my desk", "खोलें")}</Btn>
          <p className="text-sm text-muted">{first ? t("The office gives this code on paper or WhatsApp. It works once. After this, use your own password.", "यह कोड दफ़्तर पर्ची या व्हाट्सऐप पर देता है। एक बार चलता है। इसके बाद अपना पासवर्ड लिखें।") : t("If you signed in before with only a code, that code is your password. Forgot it? Ask the office for a new code.", "पहले सिर्फ़ कोड से खोला था तो वही कोड आपका पासवर्ड है। भूल गए तो दफ़्तर से नया कोड लें।")}</p>
        </form>
      ) : null}
      {role === "driver" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void driver(event)}>
          <Field label="Driver ID" name="driverId" required autoComplete="username" placeholder="D0142" />
          <Password t={t} show={show} setShow={setShow} />
          <Btn type="submit" disabled={busy} className="min-h-13 text-lg">{busy ? wait : t("Share the bus", "बस खोलें")}</Btn>
          <p className="text-sm text-muted">{t("The office gives this ID. Keep the page open while the bus is moving.", "यह आईडी दफ़्तर देता है। बस चलते समय पेज खुला रखें।")}</p>
        </form>
      ) : null}
    </div>
  );
}

function Password({ t, show, setShow, label = t("Password", "पासवर्ड"), fresh = false }: { t: Say; show: boolean; setShow: (value: boolean) => void; label?: string; fresh?: boolean }) {
  return (
    <div className="relative">
      <Field label={label} name="password" type={show ? "text" : "password"} required minLength={8} maxLength={72} autoComplete={fresh ? "new-password" : "current-password"} />
      <button type="button" className="absolute right-1 bottom-0 min-h-11 px-3 text-sm font-semibold text-blue" onClick={() => setShow(!show)}>{show ? t("Hide", "छिपाएँ") : t("Show", "दिखाएँ")}</button>
    </div>
  );
}
