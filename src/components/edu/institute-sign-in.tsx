import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { authClient, signOut } from "@/lib/auth/client";
import { claimOrg } from "@/lib/edubharat/identity-api";
import { Btn, Field } from "./bits";

/** One door. Email and password. The campus code is optional until a school has given one. */
export function InstituteSignIn({ orgDefault = "" }: { orgDefault?: string }) {
  const [mode, setMode] = useState<"in" | "up">(orgDefault ? "in" : "up");
  const [name, setName] = useState("");
  const [orgCode, setOrgCode] = useState(orgDefault);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const org = orgCode.replace(/\D/g, "").slice(0, 6);
    if (org && org.length !== 6) {
      toast.error("The organization ID is 6 digits, or leave it empty.");
      return;
    }
    if (password.length < 8) {
      toast.error("Use at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      const result = mode === "up"
        ? await authClient.signUp.email({
            name: name.trim() || email.split("@")[0] || "Educator",
            email: email.trim(),
            password,
            callbackURL: "/app",
          })
        : await authClient.signIn.email({ email: email.trim(), password, callbackURL: "/app" });
      if (result.error) {
        toast.error(result.error.message || (mode === "up" ? "Could not create the account" : "Email or password is wrong."));
        return;
      }
      try {
        await claimOrg({ data: { orgCode: org, role: "" } });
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

  return (
    <form className="mt-6 grid gap-3" onSubmit={(event) => void submit(event)}>
      {mode === "up" ? <Field label="Your name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /> : null}
      <Field label="Email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      <div className="relative">
        <Field label="Password" type={show ? "text" : "password"} required minLength={8} autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} />
        <button type="button" className="absolute right-3 bottom-2 text-xs text-muted" onClick={() => setShow((value) => !value)}>{show ? "Hide" : "Show"}</button>
      </div>
      <Field label="Organization ID, if the school already gave you one" inputMode="numeric" value={orgCode} onChange={(event) => setOrgCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Optional" />
      <Btn type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "up" ? "Create account" : "Sign in"}</Btn>
      <button type="button" className="min-h-11 text-left text-sm text-muted underline" onClick={() => setMode(mode === "up" ? "in" : "up")}>
        {mode === "up" ? "I already have an account" : "Create a new account"}
      </button>
      <p className="text-sm text-muted">
        A new school registers after this account. A parent or teacher leaves the ID empty, then pastes the invite code. WhatsApp OTP is not connected. <Link to="/register" className="text-green">Register a school</Link>
      </p>
    </form>
  );
}
