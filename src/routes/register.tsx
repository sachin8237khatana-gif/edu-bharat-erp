import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Mark } from "@/components/edu/bits";
import { submitSchoolRequest } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/register")({
  component: Register,
});

function Register() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("logo");
    let logoUrl = "";
    if (file instanceof File && file.size > 0) {
      if (file.size > 120_000) {
        toast.error("Use a logo smaller than 120 KB.");
        return;
      }
      logoUrl = await readFile(file);
    }
    setBusy(true);
    try {
      await submitSchoolRequest({
        data: {
          schoolName: String(form.get("schoolName") ?? ""),
          principalName: String(form.get("principalName") ?? ""),
          city: String(form.get("city") ?? ""),
          mobile: String(form.get("mobile") ?? ""),
          email: String(form.get("email") ?? ""),
          message: String(form.get("message") ?? ""),
          logoUrl,
        },
      });
      setSent(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the request");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-bg px-4 py-8 text-ink">
      <form className="mx-auto grid max-w-lg gap-3" onSubmit={(event) => void submit(event)}>
        <Link to="/" className="w-fit"><Mark /></Link>
        <p className="font-mono text-[11px] tracking-[0.18em] text-marigold uppercase">School request</p>
        <h1 className="font-display text-5xl">Ask for a campus</h1>
        <p className="text-sm text-muted">This does not open a school by itself. The platform admin reviews the request and issues an Organization ID.</p>
        {sent ? (
          <div className="rounded-3xl border border-line bg-mint p-5">
            <p className="font-display text-3xl">Request received.</p>
            <p className="mt-2 text-sm">Our Super Admin will contact you to activate your school and issue your Organization ID.</p>
            <Link to="/" className="mt-4 inline-flex min-h-11 items-center text-green">Back to Edu Bharat</Link>
          </div>
        ) : (
          <>
            <Label name="schoolName" label="School name" required />
            <Label name="principalName" label="Principal name" required />
            <Label name="city" label="City" required />
            <Label name="mobile" label="Mobile" required />
            <Label name="email" label="Email" type="email" required />
            <label className="text-sm">
              <span className="text-muted">Message</span>
              <textarea name="message" className="mt-1 min-h-28 w-full rounded-2xl border border-line bg-surface px-3 py-2" />
            </label>
            <label className="text-sm">
              <span className="text-muted">Logo, optional, under 120 KB</span>
              <input name="logo" type="file" accept="image/*" className="mt-1 block w-full text-sm" />
            </label>
            <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-green px-4 text-green-ink">{busy ? "Sending…" : "Send request"}</button>
          </>
        )}
      </form>
    </main>
  );
}

function Label({ name, label, type = "text", required = false }: { name: string; label: string; type?: string; required?: boolean }) {
  return (
    <label className="text-sm">
      <span className="text-muted">{label}</span>
      <input name={name} type={type} required={required} className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3" />
    </label>
  );
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read the logo"));
    reader.readAsDataURL(file);
  });
}
