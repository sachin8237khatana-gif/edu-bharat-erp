import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getPublicCatalog } from "@/lib/edubharat/api";
import { Mark } from "@/components/edu/bits";

export const Route = createFileRoute("/")({
  component: Home,
});

type Catalog = Awaited<ReturnType<typeof getPublicCatalog>>;

function Home() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  useEffect(() => {
    void getPublicCatalog()
      .then(setCatalog)
      .catch(() => setCatalog(null));
  }, []);

  return (
    <main className="min-h-screen bg-bg text-ink">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-5">
        <Mark />
        <p className="font-display text-xl">Edu Bharat</p>
        <nav className="ml-auto flex items-center gap-4 text-sm">
          <a href="#pricing" className="hidden sm:inline">Pricing</a>
          <Link to="/register" className="hidden sm:inline">Schools</Link>
          <Link to="/app" className="inline-flex min-h-11 items-center rounded-full bg-green px-4 text-green-ink">
            Open the platform
          </Link>
        </nav>
      </header>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-8 md:grid-cols-[1.3fr_0.7fr] md:items-end">
        <div>
          <p className="text-sm text-marigold">Dausa first · then every district</p>
          <h1 className="mt-3 max-w-xl font-display text-5xl leading-tight md:text-7xl">
            One platform. Every student. Every opportunity.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted">
            Play school through Class 12, for students, parents, teachers and the school office. Basic learning stays free. Schools subscribe.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/app" className="inline-flex min-h-11 items-center rounded-full bg-green px-5 text-green-ink">
              Enter a campus
            </Link>
            <Link to="/register" className="inline-flex min-h-11 items-center rounded-full border border-line px-5">
              Register a school
            </Link>
          </div>
        </div>
        <aside className="rounded-card border border-line bg-surface p-5">
          <p className="text-xs tracking-wide text-muted uppercase">On one campus</p>
          <ol className="mt-4 space-y-4">
            {[
              ["01", "Students", "Lessons, practice, planner and an AI teacher that stays at their class."],
              ["02", "Families", "Attendance, fees, results and notices for linked children."],
              ["03", "Schools", "People, exams, fees, library, transport and records."],
            ].map(([n, title, body]) => (
              <li key={n} className="grid grid-cols-[auto_1fr] gap-3">
                <span className="font-display text-marigold">{n}</span>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </section>
      <section className="border-y border-line">
        <div className="mx-auto grid max-w-6xl md:grid-cols-5">
          {[
            ["Play–UKG", "Letters, numbers, shapes, rhymes"],
            ["1–5", "Language, maths, EVS"],
            ["6–8", "Science, social science, projects"],
            ["9–10", "Board chapters and revision"],
            ["11–12", "Science, commerce, humanities"],
          ].map(([title, body]) => (
            <div key={title} className="border-line px-5 py-6 md:border-l">
              <p className="font-display text-2xl">{title}</p>
              <p className="text-sm text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-2">
        <div>
          <h2 className="font-display text-4xl">Founding schools in Dausa</h2>
          <p className="mt-3 text-muted">
            The first 10 eligible schools in Dausa district can take 12 months of the school tools without the licence fee, plus onboarding. Seats left: {catalog ? catalog.foundingSlotsLeft : "…"}.
          </p>
        </div>
        <div className="rounded-card border border-line bg-surface p-5 text-sm">
          <p>Basic student learning is free.</p>
          <p className="mt-2">No ads aimed at children. Student records are not sold.</p>
          <p className="mt-2">Built with India’s DPDP Act in mind. This product is not a legal certification.</p>
          <p className="mt-2 text-muted">Lessons here are original notes, not copied textbooks.</p>
        </div>
      </section>
      <section id="pricing" className="mx-auto max-w-6xl px-5 pb-20">
        <h2 className="font-display text-4xl">School plans</h2>
        <p className="mt-2 max-w-xl text-muted">Prices are monthly licences for the school, editable by the platform admin. They do not include a bank’s payment charges.</p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="py-3 font-medium">Plan</th>
                <th className="py-3 font-medium">Students</th>
                <th className="py-3 font-medium">Monthly</th>
              </tr>
            </thead>
            <tbody>
              {(catalog?.plans ?? []).map((plan) => (
                <tr key={plan.id} className="border-b border-line">
                  <td className="py-3">{plan.name}</td>
                  <td className="py-3 text-muted">{plan.blurb}</td>
                  <td className="py-3 tabular-nums">{plan.priceInr === 0 ? "Custom" : `₹${plan.priceInr.toLocaleString("en-IN")}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <footer className="border-t border-line px-5 py-8 text-sm text-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3">
          <p>Edu Bharat · Dausa, Rajasthan</p>
          <p>
            <a className="text-green" href="https://rajeduboard.rajasthan.gov.in">RBSE</a>
            {" · "}
            <a className="text-green" href="https://www.cbse.gov.in">CBSE</a>
            {" · "}
            <a className="text-green" href="https://scholarships.gov.in">Scholarships</a>
          </p>
        </div>
      </footer>
    </main>
  );
}
