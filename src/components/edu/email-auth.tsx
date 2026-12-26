import { useState, type FormEvent } from "react";
import { authClient, GROK_PROVIDERS, signIn } from "@/lib/auth/client";
import { Btn, Field } from "./bits";
import { dropSavedWorkspace } from "./saved-workspace";
import { toast, tr } from "./words";

function brokerHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host.endsWith(".grok-sandbox.com") || host.endsWith(".grok.me") || host === "localhost" || host === "127.0.0.1";
}

function authMessage(error: { message?: string; code?: string } | null | undefined, fallback: string): string {
  const code = error?.code ?? "";
  const message = error?.message ?? "";
  if (code.includes("PASSWORD_TOO_SHORT") || /too short/i.test(message)) return "Use at least 8 characters.";
  if (code.includes("USER_ALREADY_EXISTS") || /already exists/i.test(message)) return "That email already has an account. Sign in instead.";
  if (code.includes("INVALID_EMAIL_OR_PASSWORD") || /invalid email or password/i.test(message)) return "Email or password is wrong.";
  if (code.includes("INVALID_EMAIL") || /invalid email/i.test(message)) return "Enter a valid email address.";
  return message || fallback;
}

/** Email account for the published site. Google and X stay available only where the broker works. */
export function EmailAuth({ next }: { next: string }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const showBroker = brokerHost();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      toast.error("Use at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "up") {
        const { error } = await authClient.signUp.email({
          name: name.trim() || email.split("@")[0] || "Educator",
          email: email.trim(),
          password,
        });
        if (error) {
          toast.error(authMessage(error, "Could not create the account"));
          return;
        }
      } else {
        const { error } = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (error) {
          toast.error(authMessage(error, "Could not sign in"));
          return;
        }
      }
      dropSavedWorkspace();
      window.location.assign(next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      <form className="grid gap-3" onSubmit={(event) => void submit(event)}>
        {mode === "up" ? (
          <Field label={tr("Your name")} value={name} autoComplete="name" onChange={(event) => setName(event.target.value)} />
        ) : null}
        <Field label={tr("Email")} type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <Field label={tr("Password")} type="password" required minLength={8} autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} />
        <Btn type="submit" disabled={busy}>{busy ? tr("Please wait…") : mode === "up" ? tr("Create account") : tr("Sign in")}</Btn>
      </form>
      <button
        type="button"
        className="mt-3 min-h-11 text-sm font-semibold text-blue"
        onClick={() => setMode(mode === "up" ? "in" : "up")}
      >
        {mode === "up" ? tr("I already have an account") : tr("Create a new account")}
      </button>
      {showBroker ? (
        <div className="mt-4 flex flex-col gap-2">
          {GROK_PROVIDERS.map((provider) => (
            <button
              key={provider.providerId}
              type="button"
              onClick={() => signIn(provider.providerId, { callbackURL: next })}
              className="min-h-11 rounded-xl border border-line bg-surface px-4 font-semibold"
            >{tr("Continue with {0}", provider.label)}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
