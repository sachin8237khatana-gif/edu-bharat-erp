import { createFileRoute, Navigate } from "@tanstack/react-router";
import { GROK_PROVIDERS, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Mark } from "@/components/edu/bits";

export const Route = createFileRoute("/login")({
  component: Login,
});

function Login() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) {
    return (
      <main className="grid min-h-screen place-items-center bg-bg text-ink">
        <p>Opening Edu Bharat…</p>
      </main>
    );
  }
  if (user) return <Navigate to="/app" />;
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 text-ink">
      <div className="w-full max-w-sm">
        <Mark />
        <h1 className="mt-4 font-display text-4xl">Sign in</h1>
        <p className="mt-2 text-sm text-muted">Use the account that will own the campus.</p>
        <div className="mt-6 flex flex-col gap-2">
          {GROK_PROVIDERS.map((provider) => (
            <button
              key={provider.providerId}
              type="button"
              onClick={() => signIn(provider.providerId, { callbackURL: "/app" })}
              className="min-h-11 rounded-full border border-line bg-surface px-4 text-sm"
            >
              Continue with {provider.label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
