import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import type { Who } from "@/components/edu/art";
import { InstituteSignIn } from "@/components/edu/institute-sign-in";
import { readDraft, writeDraft } from "@/components/edu/login-draft";
import { PublicPage, useSay } from "@/components/edu/public";
import { SchoolFront, type Door } from "@/components/edu/school-front";
import { schoolDoor } from "@/lib/edubharat/entry-api";

const PEOPLE = ["school", "teacher", "parent", "student", "driver"] as const satisfies readonly Who[];
const digits = (value: unknown) => String(value ?? "").replace(/\D/g, "").slice(0, 6);

// The school and the kind of person are in the address, so the phone's back button and a reload both land where the person was.
export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { org: string; as?: Who } => ({
    org: digits(search.org),
    as: PEOPLE.find((who) => who === search.as),
  }),
  component: Login,
});

function Login() {
  const { user, isPending } = useCurrentUserState();
  const { org, as } = Route.useSearch();
  const navigate = useNavigate({ from: "/login" });
  const say = useSay();
  const [found, setFound] = useState<Door | null>(null);
  const door = found && org && digits(found.orgCode) === org ? found : null;

  // Someone who was already signed in goes straight to their desk. A sign-in that happens on this page is still choosing
  // the desk at that moment, so the school's page opens it when it is ready.
  const looked = useRef(false);
  useEffect(() => {
    if (isPending || looked.current) return;
    looked.current = true;
    if (user) void navigate({ to: "/app", search: {}, replace: true });
  }, [isPending, user, navigate]);

  // After a reload the school's page is back at once from this tab's copy, and is then brought up to date.
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const copy = org ? readDraft<Door>("door") : null;
    if (copy && digits(copy.orgCode) === org) {
      setFound(copy);
      void schoolDoor({ data: { orgCode: org } }).then((fresh) => { setFound(fresh); writeDraft("door", fresh); }).catch(() => undefined);
    }
    setChecked(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only for the address the page was opened with
  }, []);

  const open = useCallback((next: Door) => {
    setFound(next);
    writeDraft("door", next);
    const code = digits(next.orgCode);
    void navigate({ search: (now) => ({ org: code, as: now.org === code ? now.as : undefined }), replace: org === code });
    window.scrollTo(0, 0);
  }, [navigate, org]);

  if (door) {
    return (
      <SchoolFront door={door} say={say} role={as ?? null}
        onRole={(next) => void navigate({ search: { org, as: next ?? undefined }, replace: !next })}
        onChange={() => { void navigate({ search: { org: "" } }); window.scrollTo(0, 0); }} />
    );
  }
  return (
    <PublicPage say={say} scene="school" title={say.t("Open your school", "अपना स्कूल खोलें")}>
      <div className="rounded-card bg-surface p-5 shadow-lift"><InstituteSignIn orgDefault={checked ? org : ""} t={say.t} onFound={open} /></div>
      <div className="mt-3 flex flex-wrap justify-between gap-x-4 px-2">
        <Link to="/admit" search={{ org: "" }} className="inline-flex min-h-11 items-center font-semibold text-blue">{say.t("New admission", "नया प्रवेश")}</Link>
        <a href="/super-admin" className="inline-flex min-h-11 items-center text-muted">{say.t("Platform owner sign in", "Edu Bharat एडमिन")}</a>
      </div>
    </PublicPage>
  );
}
