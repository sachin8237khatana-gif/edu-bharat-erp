import { useEffect, useState, type FormEvent } from "react";
import { BriefcaseBusiness, Bus, ChevronRight, NotebookPen, UserRound, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth/client";
import { perform } from "@/lib/edubharat/api";
import { claimOrg } from "@/lib/edubharat/identity-api";
import { familyEmail, familyStart } from "@/lib/edubharat/erp-api";
import { lookupOrg, resolveTeacher } from "@/lib/edubharat/platform-api";
import { Btn, Field } from "./bits";

type SchoolCard = Awaited<ReturnType<typeof lookupOrg>>;
type RoleName = "school" | "teacher" | "parent" | "student" | "driver";

export function InstituteSignIn({ orgDefault = "" }: { orgDefault?: string }) {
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
    } catch (error) {
      setSchool(null);
      toast.error(error instanceof Error ? error.message : "No live school found for this Organization ID.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (orgDefault.replace(/\D/g, "").length >= 6) void findSchool();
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

  if (!school) {
    return (
      <form className="grid gap-3" onSubmit={(event) => void findSchool(event)}>
        <Field label="Organization ID" value={orgCode} autoComplete="off" placeholder="EB-482931" onChange={(event) => setOrgCode(event.target.value.toUpperCase())} />
        <Btn type="submit" disabled={busy}>{busy ? "Please wait…" : "Continue"}</Btn>
        <p className="text-sm text-muted">Your school office gives you this ID. It looks like EB-482931.</p>
        <a href="/super-admin" className="inline-flex min-h-11 items-center text-sm font-semibold text-blue">Platform owner sign in</a>
      </form>
    );
  }

  const choices: { id: RoleName; title: string; hint: string; icon: LucideIcon; on: boolean }[] = [
    { id: "school", title: "School office", hint: "Email and password", icon: BriefcaseBusiness, on: true },
    { id: "teacher", title: "Teacher", hint: "Teacher ID and password", icon: NotebookPen, on: school.roles.teacher },
    { id: "parent", title: "Parent", hint: "Mobile and password, or a school code", icon: Users, on: school.roles.parent },
    { id: "student", title: "Student", hint: "Mobile and password, or a school code", icon: UserRound, on: school.roles.student },
    { id: "driver", title: "Driver", hint: "Driver ID and password", icon: Bus, on: school.roles.driver },
  ];

  return (
    <div>
      <div className="-mx-5 -mt-5 overflow-hidden rounded-t-card border-b border-line">
        <div className="h-24 bg-cover bg-center" style={{ backgroundImage: `linear-gradient(to top, #111C36cc, transparent), url(${school.coverUrl})` }} />
        <div className="flex items-center gap-3 p-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-lg font-bold text-white" style={{ background: school.color }}>
            {school.displayName.slice(0, 1)}
          </span>
          <div>
            <p className="text-lg leading-tight font-semibold">{school.displayName}</p>
            <p className="text-sm text-muted">{school.city}, ID {school.orgCode}</p>
          </div>
        </div>
      </div>
      {role == null ? (
        <div className="mt-4 grid gap-2">
          {choices.filter((item) => item.on).map((item) => (
            <button key={item.id} type="button" className="flex min-h-16 items-center gap-3 rounded-xl border border-line px-4 text-left transition active:scale-[0.99]" onClick={() => setRole(item.id)}>
              <item.icon aria-hidden className="h-6 w-6 shrink-0 text-blue" />
              <span className="flex-1"><span className="block leading-tight font-semibold">{item.title}</span><span className="block text-sm text-muted">{item.hint}</span></span>
              <ChevronRight aria-hidden className="h-5 w-5 text-muted" />
            </button>
          ))}
          <button type="button" className="min-h-11 text-sm font-semibold text-blue" onClick={() => setSchool(null)}>Use a different Organization ID</button>
        </div>
      ) : null}
      {role === "school" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void management(event)}>
          <Field label="Email" name="email" type="email" required autoComplete="username" />
          <Password show={show} setShow={setShow} />
          <Btn type="submit" disabled={busy}>Sign in to the office</Btn>
          <p className="text-sm text-muted">Forgot the password? Edu Bharat support can give this office a new one.</p>
        </form>
      ) : null}
      {role === "teacher" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void teacher(event)}>
          <Field label="Teacher ID" name="teacherId" required autoComplete="username" placeholder="T0142" />
          <Password show={show} setShow={setShow} />
          <Btn type="submit" disabled={busy}>Sign in as teacher</Btn>
          <p className="text-sm text-muted">The office prints this ID and a temporary password. You will be asked to change it. Forgot the password? The office can give a new one.</p>
        </form>
      ) : null}
      {role === "parent" || role === "student" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void family(event, role)}>
          <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-sunk p-1">
            {([[false, "I have a password", "पासवर्ड है"], [true, "First time, or forgot", "पहली बार या भूल गए"]] as const).map(([value, en, hindi]) => (
              <button key={en} type="button" role="tab" aria-selected={first === value} onClick={() => setFirst(value)} className={`min-h-14 rounded-lg px-2 text-sm leading-tight font-semibold ${first === value ? "bg-surface text-ink shadow-lift" : "text-muted"}`}>{en}<span className="block font-normal">{hindi}</span></button>
            ))}
          </div>
          <Field label="Registered mobile / मोबाइल" name="phone" inputMode="tel" required autoComplete="username" />
          {first ? <Field label="Code from the school / स्कूल का कोड" name="code" required autoComplete="one-time-code" autoCapitalize="characters" /> : null}
          <Password key={String(first)} show={show} setShow={setShow} label={first ? "Make your password / नया पासवर्ड बनाएँ" : "Password / पासवर्ड"} fresh={first} />
          <Btn type="submit" disabled={busy}>{busy ? "Please wait…" : first ? "Save password and open" : "Open my desk"}</Btn>
          <p className="text-sm text-muted">{first ? "The school office gives this code on paper or WhatsApp. It works once. After this you sign in with your own password." : "If you signed in before with only a code, that code is your password. Forgot it? Ask the office for a new code."}</p>
        </form>
      ) : null}
      {role === "driver" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void driver(event)}>
          <Field label="Driver ID" name="driverId" required autoComplete="username" placeholder="D0142" />
          <Password show={show} setShow={setShow} />
          <Btn type="submit" disabled={busy}>Share the bus</Btn>
          <p className="text-sm text-muted">The office prints this ID. Keep the page open while the bus is moving.</p>
        </form>
      ) : null}
      {role != null ? (
        <button type="button" className="mt-3 min-h-11 text-sm font-semibold text-blue" onClick={() => setRole(null)}>Choose another role</button>
      ) : null}
    </div>
  );
}

function Password({ show, setShow, label = "Password", fresh = false }: { show: boolean; setShow: (value: boolean) => void; label?: string; fresh?: boolean }) {
  return (
    <div className="relative">
      <Field label={label} name="password" type={show ? "text" : "password"} required minLength={8} maxLength={72} autoComplete={fresh ? "new-password" : "current-password"} />
      <button type="button" className="absolute right-1 bottom-0 min-h-11 px-3 text-sm font-semibold text-blue" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
    </div>
  );
}
