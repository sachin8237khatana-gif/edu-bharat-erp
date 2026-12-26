import { useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { InstituteSignIn } from "@/components/edu/institute-sign-in";
import { PublicPage, useSay } from "@/components/edu/public";
import { SchoolFront, type Door } from "@/components/edu/school-front";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    org: String(search.org ?? "").replace(/\D/g, "").slice(0, 6),
  }),
  component: Login,
});

function Login() {
  const { user, isPending } = useCurrentUserState();
  const { org } = Route.useSearch();
  const say = useSay();
  const [door, setDoor] = useState<Door | null>(null);
  // After "Another school" the ID in the address must not open the same school again.
  const [left, setLeft] = useState(false);
  if (isPending) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#bfe3f7] text-[#17224d]">
        <p role="status">Opening Edu Bharat…</p>
      </main>
    );
  }
  if (user) return <Navigate to="/app" />;
  if (door) return <SchoolFront door={door} say={say} onChange={() => { setDoor(null); setLeft(true); window.scrollTo(0, 0); }} />;
  return (
    <PublicPage say={say} scene="school" title={say.t("Open your school", "अपना स्कूल खोलें")}>
      <div className="rounded-card bg-surface p-5 shadow-lift"><InstituteSignIn orgDefault={left ? "" : org} t={say.t} onFound={(next) => { setDoor(next); window.scrollTo(0, 0); }} /></div>
      <div className="mt-3 flex flex-wrap justify-between gap-x-4 px-2">
        <Link to="/admit" search={{ org: "" }} className="inline-flex min-h-11 items-center font-semibold text-blue">{say.t("New admission", "नया प्रवेश")}</Link>
        <a href="/super-admin" className="inline-flex min-h-11 items-center text-muted">{say.t("Platform owner sign in", "Edu Bharat एडमिन")}</a>
      </div>
    </PublicPage>
  );
}
