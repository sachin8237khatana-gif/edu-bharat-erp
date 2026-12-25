import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { authClient, signOut } from "@/lib/auth/client";
import { perform } from "@/lib/edubharat/api";
import { claimOrg } from "@/lib/edubharat/identity-api";
import { lookupOrg, resolveFamily, resolveTeacher } from "@/lib/edubharat/platform-api";
import { Btn, Field } from "./bits";

type SchoolCard = Awaited<ReturnType<typeof lookupOrg>>;
type RoleName = "school" | "teacher" | "parent" | "student" | "driver";

export function InstituteSignIn({ orgDefault = "" }: { orgDefault?: string }) {
  const [orgCode, setOrgCode] = useState(orgDefault);
  const [school, setSchool] = useState<SchoolCard | null>(null);
  const [role, setRole] = useState<RoleName | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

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
      await signOut().catch(() => undefined);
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
      await signOut().catch(() => undefined);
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
      await signOut().catch(() => undefined);
      toast.error(error instanceof Error ? error.message : "Could not open the teacher desk.");
    } finally {
      setBusy(false);
    }
  }

  async function family(event: FormEvent, familyRole: "parent" | "student") {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const phone = String(form.get("phone") ?? "");
    const code = String(form.get("code") ?? "").trim();
    setBusy(true);
    try {
      const found = await resolveFamily({ data: { orgCode: school?.orgCode ?? orgCode, phone, code, role: familyRole } });
      const result = found.hasAccount
        ? await authClient.signIn.email({ email: found.email, password: code, callbackURL: "/app" })
        : await authClient.signUp.email({ name: familyRole === "parent" ? "Parent" : "Student", email: found.email, password: code, callbackURL: "/app" });
      if (result.error) {
        toast.error(result.error.message || "The invite could not open this account.");
        return;
      }
      await perform({ data: { type: "invite.accept", code } });
      await enterCampus(familyRole);
    } catch (error) {
      await signOut().catch(() => undefined);
      toast.error(error instanceof Error ? error.message : "Could not open the family desk.");
    } finally {
      setBusy(false);
    }
  }

  if (!school) {
    return (
      <form className="mt-6 grid gap-3" onSubmit={(event) => void findSchool(event)}>
        <Field label="Organization ID" value={orgCode} autoComplete="off" placeholder="EB-482931" onChange={(event) => setOrgCode(event.target.value.toUpperCase())} />
        <Btn type="submit" disabled={busy}>{busy ? "Please wait…" : "Continue"}</Btn>
        <p className="text-sm text-muted">The ID is checked against live schools only. It does not create an account.</p>
        <a href="/super-admin" className="text-xs text-muted underline">Platform Super Admin</a>
      </form>
    );
  }

  const choices: { id: RoleName; title: string; on: boolean }[] = [
    { id: "school", title: "Management / School office", on: true },
    { id: "teacher", title: "Teacher", on: school.roles.teacher },
    { id: "parent", title: "Parent", on: school.roles.parent },
    { id: "student", title: "Student", on: school.roles.student },
    { id: "driver", title: "Driver", on: school.roles.driver },
  ];

  return (
    <div className="mt-6">
      <div className="overflow-hidden rounded-3xl border border-line">
        <div className="h-24 bg-cover bg-center" style={{ backgroundImage: `linear-gradient(to top, #111C36cc, transparent), url(${school.coverUrl})` }} />
        <div className="flex items-center gap-3 p-4">
          <span className="grid h-12 w-12 place-items-center rounded-2xl text-sm text-white" style={{ background: school.color }}>
            {school.displayName.slice(0, 1)}
          </span>
          <div>
            <p className="font-display text-2xl leading-none">{school.displayName}</p>
            <p className="mt-1 text-sm text-muted">{school.city} · {school.orgCode}</p>
          </div>
        </div>
      </div>
      {role == null ? (
        <div className="mt-4 grid gap-2">
          {choices.filter((item) => item.on).map((item) => (
            <button key={item.id} type="button" className="min-h-14 rounded-2xl border border-line bg-surface px-4 text-left" onClick={() => setRole(item.id)}>
              {item.title}
            </button>
          ))}
          <button type="button" className="min-h-11 text-sm text-muted underline" onClick={() => setSchool(null)}>Use a different Organization ID</button>
        </div>
      ) : null}
      {role === "school" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void management(event)}>
          <Field label="Email" name="email" type="email" required autoComplete="username" />
          <Password show={show} setShow={setShow} />
          <Btn type="submit" disabled={busy}>Sign in to the office</Btn>
        </form>
      ) : null}
      {role === "teacher" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void teacher(event)}>
          <Field label="Teacher ID" name="teacherId" required autoComplete="username" placeholder="T0142" />
          <Password show={show} setShow={setShow} />
          <Btn type="submit" disabled={busy}>Sign in as teacher</Btn>
          <p className="text-sm text-muted">The office prints this ID and a temporary password. You will be asked to change it.</p>
        </form>
      ) : null}
      {role === "parent" || role === "student" ? (
        <form className="mt-4 grid gap-3" onSubmit={(event) => void family(event, role)}>
          <Field label="Registered mobile" name="phone" inputMode="tel" required autoComplete="tel" />
          <Field label="Invite code" name="code" required autoComplete="one-time-code" />
          <Btn type="submit" disabled={busy}>Open my desk</Btn>
          <p className="text-sm text-muted">WhatsApp OTP is not connected. The one-time invite from the school is the login until a provider is switched on.</p>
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
        <button type="button" className="mt-3 min-h-11 text-sm text-muted underline" onClick={() => setRole(null)}>Choose another role</button>
      ) : null}
    </div>
  );
}

function Password({ show, setShow }: { show: boolean; setShow: (value: boolean) => void }) {
  return (
    <div className="relative">
      <Field label="Password" name="password" type={show ? "text" : "password"} required minLength={8} autoComplete="current-password" />
      <button type="button" className="absolute right-3 bottom-2 text-xs text-muted" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
    </div>
  );
}
