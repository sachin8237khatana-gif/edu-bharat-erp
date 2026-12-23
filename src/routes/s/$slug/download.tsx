import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { publicSchool } from "@/lib/edubharat/identity-api";
import { Mark } from "@/components/edu/bits";

export const Route = createFileRoute("/s/$slug/download")({
  component: Download,
});

const roles = [
  ["student", "Student"],
  ["parent", "Parent"],
  ["teacher", "Teacher"],
  ["office", "Management"],
  ["driver", "Driver"],
] as const;

function Download() {
  const { slug } = Route.useParams();
  const [school, setSchool] = useState<Awaited<ReturnType<typeof publicSchool>> | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    void publicSchool({ data: { slug } })
      .then(setSchool)
      .catch(() => setMissing(true));
  }, [slug]);
  return (
    <main className="min-h-screen bg-bg px-4 py-8 text-ink">
      <div className="mx-auto max-w-lg">
        <div className="flex items-center gap-3">
          <Mark />
          <p className="font-display text-2xl">Edu Bharat</p>
        </div>
        {missing ? <p className="mt-8">This campus link was not found.</p> : null}
        {school ? (
          <>
            <p className="mt-8 font-mono text-[11px] tracking-[0.18em] text-marigold uppercase">School app hub</p>
            <h1 className="mt-2 font-display text-4xl">{school.displayName}</h1>
            <p className="mt-2 text-sm text-muted">{school.district}, {school.stateName} · Organization ID {school.orgCode}</p>
            <p className="mt-4 text-sm">Install from the phone browser. This is not a Play Store file. Add to Home Screen uses the school name.</p>
            <div className="mt-5 grid gap-2">
              {roles.map(([id, label]) => (
                <Link key={id} to="/s/$slug/$desk" params={{ slug: school.slug, desk: id }} className="flex min-h-11 items-center justify-between rounded-2xl border border-line bg-surface px-4">
                  <span>{label}</span>
                  <span className="text-sm text-muted">{id === "driver" ? "Coming soon" : "Open"}</span>
                </Link>
              ))}
            </div>
          </>
        ) : missing ? null : <p className="mt-8">Opening the campus…</p>}
      </div>
    </main>
  );
}
