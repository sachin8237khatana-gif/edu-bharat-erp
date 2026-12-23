import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { InstituteSignIn } from "@/components/edu/institute-sign-in";
import { Mark } from "@/components/edu/bits";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    org: String(search.org ?? "").replace(/\D/g, "").slice(0, 6),
  }),
  component: Login,
});

function Login() {
  const { user, isPending } = useCurrentUserState();
  const { org } = Route.useSearch();
  if (isPending) {
    return (
      <main className="grid min-h-screen place-items-center bg-bg text-ink">
        <p>Opening Edu Bharat…</p>
      </main>
    );
  }
  if (user) return <Navigate to="/app" />;
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-4 py-10 text-ink">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Mark />
          <p className="font-display text-2xl leading-none">Edu Bharat</p>
        </div>
        <p className="mt-2 text-sm text-muted">Institute management</p>
        <h1 className="mt-5 font-display text-4xl">Welcome</h1>
        <p className="mt-2 text-sm text-muted">Start with the Organization ID issued to your school. Your role is chosen next, and checked again on the server.</p>
        <InstituteSignIn orgDefault={org} />
        <p className="mt-5 text-xs text-muted">A code from another school cannot open this campus. The server never trusts a role sent by the page alone.</p>
      </div>
    </main>
  );
}
