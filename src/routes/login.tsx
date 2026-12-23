import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { EmailAuth } from "@/components/edu/email-auth";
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
        <p className="mt-2 text-sm text-muted">Create an account with email, or sign in if you already have one.</p>
        <EmailAuth next="/app" />
      </div>
    </main>
  );
}
