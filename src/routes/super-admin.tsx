import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { authClient, signOut } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Mark } from "@/components/edu/bits";
import { addSchool, approveSchool, openOwnerAccount, rejectSchool, seedPrinceSchool, setSchoolLive, superAdminHome } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/super-admin")({
  component: SuperAdmin,
});

type Home = Awaited<ReturnType<typeof superAdminHome>>;
type Opened = { orgCode: string; email: string; tempPassword: string; existingAccount: boolean; slug: string };

function SuperAdmin() {
  const { user, isPending } = useCurrentUserState();
  const [home, setHome] = useState<Home | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      setHome(await superAdminHome());
      setError("");
    } catch (loadError) {
      setHome(null);
      setError(loadError instanceof Error ? loadError.message : "This desk is only for the platform owner.");
    }
  }

  useEffect(() => {
    if (user) void load();
  }, [user]);

  if (isPending) return <main className="grid min-h-screen place-items-center bg-bg">Opening…</main>;
  if (!user) return <Gate />;
  return (
    <main className="min-h-screen bg-bg px-4 py-6 text-ink">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center gap-3">
          <Mark />
          <h1 className="font-display text-4xl">Platform owner</h1>
          <button type="button" className="ml-auto text-sm text-muted underline" onClick={() => void signOut().then(() => window.location.assign("/super-admin"))}>Sign out</button>
        </div>
        <p className="mt-2 text-sm text-muted">Approve a school, issue its Organization ID, and turn the public card on or off. WhatsApp delivery is not switched on.</p>
        {error ? <p className="mt-4 rounded-2xl bg-[#f3e6dc] p-4 text-sm">{error} Set SUPER_ADMIN_EMAIL on the host to the owner’s email, then sign in again.</p> : null}
        {opened ? <Slip opened={opened} /> : null}
        {home ? (
          <>
            <section className="mt-6">
              <h2 className="font-display text-3xl">Pending requests</h2>
              <div className="mt-3 grid gap-3">
                {home.requests.filter((item) => item.status === "pending").map((item) => (
                  <RequestCard key={item.id} item={item} onDone={(next) => { setOpened(next); void load(); }} />
                ))}
                {home.requests.every((item) => item.status !== "pending") ? <p className="text-sm text-muted">No pending requests.</p> : null}
              </div>
            </section>
            <ManualAdd onDone={(next) => { setOpened(next); void load(); }} />
            <PrinceDemo onDone={() => void load()} />
            <section className="mt-8">
              <h2 className="font-display text-3xl">Schools</h2>
              <div className="mt-3 grid gap-3">
                {home.schools.map((school) => (
                  <article key={school.id} className="rounded-3xl border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-2xl">{school.name}</p>
                        <p className="text-sm text-muted">{school.city} · {school.orgCode || "No ID yet"}</p>
                      </div>
                      <button
                        type="button"
                        className={`min-h-11 rounded-full px-4 text-sm ${school.live ? "bg-green text-green-ink" : "border border-line"}`}
                        onClick={() => void setSchoolLive({ data: { schoolId: school.id, live: !school.live } }).then(load).catch((liveError: unknown) => toast.error(liveError instanceof Error ? liveError.message : "Could not update"))}
                      >
                        {school.live ? "Live" : "Hidden"}
                      </button>
                    </div>
                    {school.slug ? <Hub slug={school.slug} /> : null}
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}

function Gate() {
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const { error } = await authClient.signIn.email({
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
      callbackURL: "/super-admin",
    });
    setBusy(false);
    if (error) toast.error(error.message || "Email or password is wrong.");
    else window.location.assign("/super-admin");
  }
  async function createOwner() {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    setBusy(true);
    try {
      await openOwnerAccount({ data: { email, password, name: "Platform owner" } });
      const { error } = await authClient.signIn.email({ email, password, callbackURL: "/super-admin" });
      if (error) toast.error(error.message || "The owner account was created, but sign-in failed.");
      else window.location.assign("/super-admin");
    } catch (createError) {
      toast.error(createError instanceof Error ? createError.message : "Could not create the owner");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-4 text-ink">
      <form ref={formRef} className="grid w-full max-w-md gap-3 rounded-3xl border border-line bg-surface p-6" onSubmit={(event) => void submit(event)}>
        <Mark />
        <h1 className="font-display text-4xl">Platform owner</h1>
        <p className="text-sm text-muted">Email and password. This is not a school Organization ID. The host must set SUPER_ADMIN_EMAIL to this address.</p>
        <input name="email" type="email" required placeholder="Email" className="min-h-11 rounded-2xl border border-line bg-bg px-3" />
        <input name="password" type="password" required minLength={8} placeholder="Password" className="min-h-11 rounded-2xl border border-line bg-bg px-3" />
        <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-navy text-white">{busy ? "Please wait…" : "Sign in"}</button>
        <button type="button" disabled={busy} className="min-h-11 text-sm text-muted underline" onClick={() => void createOwner()}>Create the platform owner</button>
      </form>
    </main>
  );
}

function RequestCard({ item, onDone }: { item: Home["requests"][number]; onDone: (opened: Opened) => void }) {
  const [busy, setBusy] = useState(false);
  async function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const opened = await approveSchool({
        data: {
          requestId: item.id,
          color: String(form.get("color") ?? "#145A41"),
          coverUrl: String(form.get("cover") ?? ""),
          teacher: form.get("teacher") === "on",
          parent: form.get("parent") === "on",
          student: form.get("student") === "on",
          driver: form.get("driver") === "on",
        },
      });
      onDone(opened);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not approve");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="rounded-3xl border border-line bg-surface p-4" onSubmit={(event) => void approve(event)}>
      <p className="font-display text-2xl">{item.schoolName}</p>
      <p className="text-sm text-muted">{item.principalName} · {item.city} · {item.mobile} · {item.email}</p>
      {item.message ? <p className="mt-2 text-sm">{item.message}</p> : null}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input name="color" defaultValue="#145A41" className="min-h-11 rounded-2xl border border-line bg-bg px-3" aria-label="Primary color" />
        <input name="cover" placeholder="Cover photo URL, optional" className="min-h-11 rounded-2xl border border-line bg-bg px-3" />
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-sm">
        <label><input name="teacher" type="checkbox" defaultChecked /> Teacher</label>
        <label><input name="parent" type="checkbox" defaultChecked /> Parent</label>
        <label><input name="student" type="checkbox" defaultChecked /> Student</label>
        <label><input name="driver" type="checkbox" /> Driver</label>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-green px-4 text-green-ink">Approve and issue ID</button>
        <button type="button" className="min-h-11 rounded-full border border-line px-4" onClick={() => void rejectSchool({ data: { requestId: item.id } }).then(() => window.location.reload())}>Reject</button>
      </div>
    </form>
  );
}

function ManualAdd({ onDone }: { onDone: (opened: Opened) => void }) {
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const opened = await addSchool({
        data: {
          name: String(form.get("name") ?? ""),
          principal: String(form.get("principal") ?? ""),
          email: String(form.get("email") ?? ""),
          mobile: String(form.get("mobile") ?? ""),
          city: String(form.get("city") ?? ""),
          color: "#145A41",
          coverUrl: "",
          logoUrl: "",
        },
      });
      onDone(opened);
      event.currentTarget.reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add the school");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="mt-8 grid gap-2 rounded-3xl border border-line bg-surface p-4" onSubmit={(event) => void submit(event)}>
      <h2 className="font-display text-3xl">Add a school directly</h2>
      <input name="name" required placeholder="School name" className="min-h-11 rounded-2xl border border-line bg-bg px-3" />
      <input name="principal" required placeholder="Principal name" className="min-h-11 rounded-2xl border border-line bg-bg px-3" />
      <input name="city" required placeholder="City" className="min-h-11 rounded-2xl border border-line bg-bg px-3" />
      <input name="mobile" required placeholder="Mobile" className="min-h-11 rounded-2xl border border-line bg-bg px-3" />
      <input name="email" type="email" required placeholder="Office email" className="min-h-11 rounded-2xl border border-line bg-bg px-3" />
      <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-navy text-white">Create and issue ID</button>
    </form>
  );
}

function PrinceDemo({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [slip, setSlip] = useState<Awaited<ReturnType<typeof seedPrinceSchool>> | null>(null);
  async function loadDemo() {
    setBusy(true);
    try {
      const next = await seedPrinceSchool();
      setSlip(next);
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load Prince School");
    } finally {
      setBusy(false);
    }
  }
  const text = slip
    ? [
        `Prince School ${slip.orgCode}`,
        `Office ${slip.officeEmail}`,
        slip.officePassword ? `Office password ${slip.officePassword}` : "Office password was shown only the first time.",
        slip.teacherCode ? `Teacher ${slip.teacherCode} / ${slip.teacherPassword}` : "",
        `Child ${slip.childName} ${slip.childClass}`,
        `Mobile ${slip.mobile}`,
        slip.parentCode ? `Parent invite ${slip.parentCode}` : "",
        slip.studentCode ? `Student invite ${slip.studentCode}` : "",
      ].filter(Boolean).join("\n")
    : "";
  return (
    <section className="mt-8 rounded-3xl border border-line bg-surface p-4">
      <h2 className="font-display text-3xl">Prince School demo</h2>
      <p className="mt-1 text-sm text-muted">Loads 1,000 generated students, today’s attendance, April fees, and one class test. Aarav Meena in 8-A is absent and has a fee due, so you can test the office, a teacher, a parent, and the AI teacher.</p>
      <button type="button" disabled={busy} className="mt-3 min-h-11 rounded-full bg-navy px-4 text-sm text-white" onClick={() => void loadDemo()}>
        {busy ? "Loading 1,000 students…" : "Load Prince School"}
      </button>
      {slip ? (
        <div className="mt-3 rounded-2xl bg-mint p-3 text-sm">
          <p className="font-display text-2xl">{slip.orgCode}</p>
          {slip.already ? <p>This school is already on the database. Passwords are not shown again.</p> : <p>{slip.students} students loaded. Write these logins down. They are shown once.</p>}
          <pre className="mt-2 whitespace-pre-wrap font-sans">{text}</pre>
          <button type="button" className="mt-2 min-h-11 rounded-full border border-line bg-surface px-4" onClick={() => void navigator.clipboard.writeText(text)}>Copy logins</button>
        </div>
      ) : null}
    </section>
  );
}

function Slip({ opened }: { opened: Opened }) {
  const link = `${window.location.origin}/login?org=${opened.orgCode}`;
  return (
    <div className="mt-4 rounded-3xl bg-mint p-4">
      <p className="font-mono text-[11px] tracking-[0.16em] text-green uppercase">Issued once</p>
      <p className="mt-1 font-display text-3xl">{opened.orgCode}</p>
      <p className="text-sm">Office email: {opened.email}</p>
      {opened.existingAccount ? <p className="text-sm">This email already had an account. No new password was created.</p> : <p className="text-sm">Temporary password: {opened.tempPassword}</p>}
      <p className="mt-2 text-sm break-all">{link}</p>
      <button type="button" className="mt-2 min-h-11 rounded-full border border-line bg-surface px-4 text-sm" onClick={() => void navigator.clipboard.writeText(`${opened.orgCode}\n${opened.email}\n${opened.tempPassword}\n${link}`)}>Copy slip</button>
    </div>
  );
}

function Hub({ slug }: { slug: string }) {
  const [qr, setQr] = useState("");
  const link = `/s/${slug}/download`;
  useEffect(() => {
    const absolute = `${window.location.origin}${link}`;
    void import("qrcode").then((mod) => {
      const qr = mod as unknown as { toDataURL?: (text: string, opts: object) => Promise<string>; default?: { toDataURL: (text: string, opts: object) => Promise<string> } };
      const draw = qr.toDataURL ?? qr.default?.toDataURL;
      if (!draw) throw new Error("QR unavailable");
      return draw(absolute, { margin: 1, width: 180 });
    }).then(setQr).catch(() => setQr(""));
  }, [link]);
  return (
    <div className="mt-3 flex items-center gap-3">
      {qr ? <img src={qr} alt="" className="h-20 w-20 rounded-xl bg-white" /> : null}
      <div>
        <p className="text-sm break-all">{link}</p>
        <button type="button" className="mt-1 text-sm text-green" onClick={() => void navigator.clipboard.writeText(`${window.location.origin}${link}`)}>Copy app hub</button>
      </div>
    </div>
  );
}
