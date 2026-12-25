import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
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
      <main className="grid min-h-dvh place-items-center bg-cover text-white">
        <p role="status">Opening Edu Bharat…</p>
      </main>
    );
  }
  if (user) return <Navigate to="/app" />;
  return (
    <main className="min-h-dvh bg-bg text-ink">
      <div className="relative overflow-hidden bg-cover px-4 pt-6 pb-28 text-white">
        <img src="/photos/yellow-room.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <span aria-hidden className="absolute inset-0 bg-[#0c3a2a]/72" />
        <Link to="/" className="relative mx-auto flex max-w-md items-center gap-3">
          <Mark className="h-10 w-10 rounded-xl ring-1 ring-white/30" />
          <span className="text-xl font-bold">Edu Bharat</span>
        </Link>
        <h1 className="relative mx-auto mt-6 max-w-md text-3xl">Open your school</h1>
      </div>
      <div className="relative mx-auto -mt-22 max-w-md px-4 pb-10">
        <div className="rounded-card bg-surface p-5 shadow-lift">
          <InstituteSignIn orgDefault={org} />
        </div>
      </div>
    </main>
  );
}
