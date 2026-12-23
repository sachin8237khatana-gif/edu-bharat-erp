import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { getPublicCatalog, perform } from "@/lib/edubharat/api";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { GROK_PROVIDERS, signIn } from "@/lib/auth/client";
import { Btn, Field, Mark } from "@/components/edu/bits";

export const Route = createFileRoute("/register")({
  component: Register,
});

function Register() {
  const { user, isPending } = useCurrentUserState();
  const navigate = useNavigate();
  const [boards, setBoards] = useState<{ id: string; name: string }[]>([]);
  const [slots, setSlots] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "",
    branchName: "Main campus",
    district: "Dausa",
    stateName: "Rajasthan",
    boardId: "rbse",
    medium: "Hindi",
    phone: "",
    foundingOptIn: true,
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getPublicCatalog()
      .then((catalog) => {
        setBoards(catalog.boards);
        setSlots(catalog.foundingSlotsLeft);
      })
      .catch(() => undefined);
  }, []);

  if (isPending) {
    return <main className="grid min-h-screen place-items-center bg-bg">Opening registration…</main>;
  }
  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center bg-bg px-6 text-ink">
        <div className="w-full max-w-sm">
          <Mark />
          <h1 className="mt-4 font-display text-4xl">Sign in to register</h1>
          <div className="mt-6 flex flex-col gap-2">
            {GROK_PROVIDERS.map((provider) => (
              <button
                key={provider.providerId}
                type="button"
                onClick={() => signIn(provider.providerId, { callbackURL: "/register" })}
                className="min-h-11 rounded-full border border-line bg-surface"
              >
                Continue with {provider.label}
              </button>
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg px-5 py-10 text-ink">
      <form
        className="mx-auto max-w-xl"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          void perform({ data: { type: "school.register", ...form } })
            .then(() => navigate({ to: "/app" }))
            .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not register"))
            .finally(() => setBusy(false));
        }}
      >
        <Mark />
        <h1 className="mt-4 font-display text-5xl">Register a school</h1>
        <p className="mt-2 text-sm text-muted">
          Founding seats remaining for Dausa: {slots ?? "…"}. Only a Dausa campus can take one, and only while seats remain.
        </p>
        <div className="mt-6 grid gap-3">
          <Field label="School name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Field label="Branch" required value={form.branchName} onChange={(event) => setForm({ ...form, branchName: event.target.value })} />
          <Field label="District" required value={form.district} onChange={(event) => setForm({ ...form, district: event.target.value })} />
          <Field label="State" required value={form.stateName} onChange={(event) => setForm({ ...form, stateName: event.target.value })} />
          <label className="text-sm">
            <span className="text-muted">Board</span>
            <select className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3" value={form.boardId} onChange={(event) => setForm({ ...form, boardId: event.target.value })}>
              {boards.map((board) => (
                <option key={board.id} value={board.id}>{board.name}</option>
              ))}
            </select>
          </label>
          <Field label="Medium" value={form.medium} onChange={(event) => setForm({ ...form, medium: event.target.value })} />
          <Field label="Campus phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={form.foundingOptIn} onChange={(event) => setForm({ ...form, foundingOptIn: event.target.checked })} />
            Apply for the Dausa founding year if a seat is open
          </label>
          <Btn type="submit" disabled={busy}>Save campus</Btn>
        </div>
      </form>
    </main>
  );
}
