import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { authClient, signIn, signOut } from "@/lib/auth/client";
import { claimOrg, requestPhoneOtp } from "@/lib/edubharat/identity-api";
import { Btn, Field } from "./bits";

function brokerHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host.endsWith(".grok-sandbox.com") || host.endsWith(".grok.me") || host === "localhost" || host === "127.0.0.1";
}

export function InstituteSignIn({ orgDefault = "" }: { orgDefault?: string }) {
  const [tab, setTab] = useState<"password" | "otp">("password");
  const [platform, setPlatform] = useState(false);
  const [orgCode, setOrgCode] = useState(orgDefault);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  async function passwordSignIn(event: FormEvent) {
    event.preventDefault();
    const org = orgCode.replace(/\D/g, "").slice(0, 6);
    if (!platform && org.length > 0 && org.length !== 6) {
      toast.error("The organization ID is 6 digits.");
      return;
    }
    if (password.length < 8) {
      toast.error("Use at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await authClient.signIn.email({ email: email.trim(), password, callbackURL: "/app" });
      if (error) {
        toast.error(error.message || "Email or password is wrong.");
        return;
      }
      try {
        await claimOrg({ data: { orgCode: platform ? "" : org, role: platform ? "platform" : "" } });
      } catch (claimError) {
        await signOut().catch(() => undefined);
        toast.error(claimError instanceof Error ? claimError.message : "This account is not on that campus.");
        return;
      }
      window.location.assign("/app");
    } finally {
      setBusy(false);
    }
  }

  async function askOtp(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await requestPhoneOtp({ data: { orgCode, phone } });
      toast("If a code can be sent, it will arrive on WhatsApp.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send a code");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      <div className="mb-4 grid grid-cols-2 rounded-full border border-line bg-bg p-1">
        <button type="button" className={`min-h-11 rounded-full text-sm ${tab === "password" ? "bg-navy text-white" : ""}`} onClick={() => setTab("password")}>
          Password
        </button>
        <button type="button" className={`min-h-11 rounded-full text-sm ${tab === "otp" ? "bg-navy text-white" : ""}`} onClick={() => setTab("otp")}>
          WhatsApp OTP
        </button>
      </div>
      {tab === "password" ? (
        <form className="grid gap-3" onSubmit={(event) => void passwordSignIn(event)}>
          {platform ? null : (
            <Field label="Organization ID" inputMode="numeric" autoComplete="off" value={orgCode} onChange={(event) => setOrgCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="482931" />
          )}
          <Field label="Email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          <div className="relative">
            <Field label="Password" type={show ? "text" : "password"} required minLength={8} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            <button type="button" className="absolute right-3 bottom-2 text-xs text-muted" onClick={() => setShow((value) => !value)}>
              {show ? "Hide" : "Show"}
            </button>
          </div>
          <Btn type="submit" disabled={busy}>{busy ? "Please wait…" : "Sign in to Edu Bharat"}</Btn>
          <button type="button" className="min-h-11 text-left text-sm text-muted underline" onClick={() => setPlatform((value) => !value)}>
            {platform ? "I have a school organization ID" : "I am the platform administrator"}
          </button>
        </form>
      ) : (
        <form className="grid gap-3" onSubmit={(event) => void askOtp(event)}>
          <Field label="Organization ID" inputMode="numeric" value={orgCode} onChange={(event) => setOrgCode(event.target.value.replace(/\D/g, "").slice(0, 6))} />
          <Field label="Mobile number" inputMode="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))} />
          <Btn type="submit" disabled={busy}>Send WhatsApp code</Btn>
          <p className="text-sm text-muted">If WhatsApp is not connected, ask the office for a one-time invite code.</p>
        </form>
      )}
      {brokerHost() ? (
        <button type="button" className="mt-4 min-h-11 w-full rounded-full border border-line bg-surface text-sm" onClick={() => signIn("grok-google", { callbackURL: "/app" })}>
          Continue with Google
        </button>
      ) : (
        <p className="mt-4 text-center text-xs text-muted">Google sign-in needs the auth broker. It is not available on this domain yet.</p>
      )}
      <p className="mt-4 text-sm text-muted">
        New campus? <Link to="/register" className="text-green">Register a school</Link>
      </p>
    </div>
  );
}
