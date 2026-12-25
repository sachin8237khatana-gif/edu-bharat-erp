import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { isInstallDesk, publicSchool } from "@/lib/edubharat/identity-api";
import { Mark } from "@/components/edu/bits";

export const Route = createFileRoute("/s/$slug/$desk")({
  component: RoleApp,
  head: ({ params }) => ({
    links: isInstallDesk(params.desk)
      ? [{ rel: "manifest", href: `/s/${params.slug}/${params.desk}/manifest.webmanifest` }]
      : [],
  }),
});

function RoleApp() {
  const { slug, desk } = Route.useParams();
  const [school, setSchool] = useState<Awaited<ReturnType<typeof publicSchool>> | null>(null);
  useEffect(() => {
    if (!isInstallDesk(desk)) return;
    void publicSchool({ data: { slug } }).then(setSchool).catch(() => setSchool(null));
  }, [slug, desk]);
  if (!isInstallDesk(desk)) return <main className="p-6">That app was not found.</main>;
  const label = desk === "office" ? "Management" : desk[0].toUpperCase() + desk.slice(1);
  return (
    <main className="min-h-dvh bg-bg px-4 py-8 text-ink">
      <div className="mx-auto max-w-md rounded-card bg-surface p-6 shadow-lift">
        <Mark />
        <h1 className="mt-3 text-3xl">{school?.displayName ?? "Edu Bharat"}</h1>
        <p className="font-semibold text-muted">{label} app</p>
        {desk === "driver" ? (
          <p className="mt-3 text-sm text-muted">Sign in with the driver ID from the school office. The phone shares the bus location while this page stays open.</p>
        ) : (
          <p className="mt-3 text-sm text-muted">
            On Android, open the browser menu and choose Add to Home Screen. The icon uses this campus name. Sign-in still checks the organization ID on the server.
          </p>
        )}
        {school ? (
          <Link to="/login" search={{ org: school.orgCode }} className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-green px-5 font-semibold text-green-ink">
            Sign in
          </Link>
        ) : null}
        <p className="mt-4 text-sm"><Link to="/s/$slug/download" params={{ slug }} className="text-green">All apps for this campus</Link></p>
      </div>
    </main>
  );
}
