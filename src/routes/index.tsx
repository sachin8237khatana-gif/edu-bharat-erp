import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getPublicCatalog } from "@/lib/edubharat/api";
import { Mark } from "@/components/edu/bits";

export const Route = createFileRoute("/")({
  component: Home,
});

type Catalog = Awaited<ReturnType<typeof getPublicCatalog>>;

const surfaces = [
  {
    id: "records",
    kicker: "The trusted core",
    title: "Institute records",
    rows: ["1 Students", "2 People", "3 Academics"],
    receives: "Admissions, people, classes, fees and attendance stay in one campus record.",
    returns: "A confirmed row is what every other desk reads. Nothing is invented from a blank scan.",
  },
  {
    id: "teacher",
    kicker: "Teach",
    title: "Teacher app",
    rows: ["Class", "Homework", "Marks"],
    receives: "The class list and the open lesson, not another family's file.",
    returns: "Homework, attendance and marks go back to that class only.",
  },
  {
    id: "family",
    kicker: "Family",
    title: "Parent and student app",
    rows: ["One child", "Fees", "Papers"],
    receives: "Only the child linked to that login.",
    returns: "A submission, a paper, or a fee note returns to that child's record.",
  },
  {
    id: "website",
    kicker: "Public",
    title: "Institute website",
    rows: ["This page", "Plans", "Boards"],
    receives: "Public plans and founding seats. No student list.",
    returns: "A school that registers starts its own campus. The public page stays empty of private rows.",
  },
  {
    id: "scan",
    kicker: "Capture",
    title: "OMR and register scanner",
    rows: ["Photo", "Draft table", "Confirm"],
    receives: "A staff photo of a register page.",
    returns: "Names stay editable until the school desk confirms them.",
  },
  {
    id: "follow",
    kicker: "Follow-up",
    title: "Call and follow-up",
    rows: ["Absent", "Fee due", "WhatsApp link"],
    receives: "An absence or a pending fee for one child.",
    returns: "The parent opens WhatsApp or the phone message app. There is no SMS gateway.",
  },
  {
    id: "content",
    kicker: "Reach",
    title: "Content network",
    rows: ["Notice", "Print", "Share"],
    receives: "A notice written for parents, students, or everyone.",
    returns: "The notice lands on the right desks, and the timeline records that it was sent.",
  },
] as const;

const loops = [
  {
    n: "01",
    title: "Operate",
    steps: ["Admission or enquiry", "Student record", "Batch, fees and attendance", "Parent communication"],
    tone: "bg-mint",
    caption: "The office day starts with one student, not a new spreadsheet.",
  },
  {
    n: "02",
    title: "Teach and evaluate",
    steps: ["Prepare and teach", "Capture work", "Scan and review", "Assign the next action"],
    tone: "bg-surface",
    caption: "A lesson, a quiz, or a register photo stays attached to the class.",
  },
  {
    n: "03",
    title: "Create and reach",
    steps: ["Start with the campus", "Create the note", "Review and schedule", "Reach the right audience"],
    tone: "bg-[#f3e6dc]",
    caption: "Website, app, and a WhatsApp link. Not a second copy of the register.",
  },
];

const lanes = [
  {
    id: "academic",
    title: "Academic apps",
    items: [
      ["Lessons and practice", "Live"],
      ["Documents and papers", "Live"],
      ["Library books", "Live"],
      ["Register scanner", "Live"],
      ["OMR answer sheets", "Coming soon"],
      ["Slides workspace", "Coming soon"],
      ["Smart whiteboard", "Coming soon"],
    ],
  },
  {
    id: "operations",
    title: "Operations apps",
    items: [
      ["Admissions", "Live"],
      ["Students", "Live"],
      ["Fees and UPI note", "Live"],
      ["Attendance", "Live"],
      ["Timetable", "Live"],
      ["Bus routes", "Live"],
      ["Live bus map", "Coming soon"],
      ["Staff and payroll", "Live"],
      ["Library, hostel, stock", "Live"],
      ["Expenses and leave", "Live"],
      ["In-app notices", "Live"],
    ],
  },
  {
    id: "publish",
    title: "Create and publish",
    items: [
      ["Notices and results", "Live"],
      ["Fee note and report print", "Live"],
      ["WhatsApp share link", "Live"],
      ["Each school's own website", "Coming soon"],
      ["Poster studio", "Coming soon"],
      ["Photo gallery", "Coming soon"],
    ],
  },
] as const;

function Home() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [surfaceId, setSurfaceId] = useState<(typeof surfaces)[number]["id"]>("records");
  const [lane, setLane] = useState<(typeof lanes)[number]["id"]>("academic");
  const surface = surfaces.find((item) => item.id === surfaceId) ?? surfaces[0];
  const laneItems = lanes.find((item) => item.id === lane) ?? lanes[0];

  useEffect(() => {
    void getPublicCatalog()
      .then(setCatalog)
      .catch(() => setCatalog(null));
  }, []);

  return (
    <main className="min-h-screen bg-bg text-ink">
      <header className="sticky top-0 z-20 border-b border-line/80 bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Mark />
          <p className="font-display text-2xl leading-none">Edu Bharat</p>
          <Link to="/app" className="ml-auto inline-flex min-h-11 items-center rounded-full bg-navy px-4 text-sm text-white">
            Open the platform →
          </Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-12 pt-8 md:grid-cols-[1.25fr_0.75fr] md:items-end">
        <div>
          <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">Dausa first · then every district</p>
          <h1 className="mt-3 max-w-xl font-display text-5xl leading-[1.05] md:text-7xl">
            One platform. Every student. Every opportunity.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted">
            Play school through Class 12, for students, parents, teachers and the school office. Basic learning stays free. Schools subscribe.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/app" className="inline-flex min-h-11 items-center rounded-full bg-green px-5 text-green-ink">
              Enter a campus
            </Link>
            <Link to="/register" className="inline-flex min-h-11 items-center rounded-full border border-ink/20 bg-surface px-5">
              Register a school
            </Link>
          </div>
        </div>
        <aside className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
          <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">On one campus</p>
          <ol className="mt-4 space-y-4">
            {[
              ["01", "Students", "Lessons, practice, planner and an AI teacher that stays at their class."],
              ["02", "Families", "Attendance, fees, results and notices for one linked child."],
              ["03", "Schools", "People, exams, fees, library, transport and records."],
            ].map(([n, title, body]) => (
              <li key={n} className="grid grid-cols-[auto_1fr] gap-3">
                <span className="font-display text-2xl text-marigold">{n}</span>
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
        <div className="mx-auto grid max-w-6xl grid-cols-2 md:grid-cols-5">
          {[
            ["Play–UKG", "Letters, numbers, shapes, rhymes"],
            ["1–5", "Language, maths, EVS"],
            ["6–8", "Science, social science, projects"],
            ["9–10", "Board chapters and revision"],
            ["11–12", "Science, commerce, humanities"],
          ].map(([title, body]) => (
            <div key={title} className="border-t border-line px-4 py-5 md:border-t-0 md:border-l">
              <p className="font-display text-2xl">{title}</p>
              <p className="text-sm text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">The connected architecture</p>
        <h2 className="mt-2 max-w-xl font-display text-4xl md:text-5xl">One shared context. Every desk reads the same campus.</h2>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <SurfaceButton item={surfaces[0]} on={surfaceId === "records"} onPick={setSurfaceId} />
          <SurfaceButton item={surfaces[1]} on={surfaceId === "teacher"} onPick={setSurfaceId} />
          <SurfaceButton item={surfaces[2]} on={surfaceId === "family"} onPick={setSurfaceId} />
          <SurfaceButton item={surfaces[3]} on={surfaceId === "website"} onPick={setSurfaceId} />
          <div className="grid min-h-36 place-items-center rounded-3xl bg-navy p-6 text-center text-white shadow-sm">
            <div>
              <p className="font-mono text-[11px] tracking-[0.18em] text-white/70 uppercase">Command Center</p>
              <p className="mt-1 font-display text-3xl">One shared context</p>
            </div>
          </div>
          <SurfaceButton item={surfaces[4]} on={surfaceId === "scan"} onPick={setSurfaceId} />
          <SurfaceButton item={surfaces[5]} on={surfaceId === "follow"} onPick={setSurfaceId} />
          <SurfaceButton item={surfaces[6]} on={surfaceId === "content"} onPick={setSurfaceId} />
        </div>
        <article className="mt-4 rounded-3xl border border-line bg-surface p-5 shadow-sm">
          <p className="font-mono text-[11px] tracking-[0.18em] text-marigold uppercase">{surface.kicker}</p>
          <h3 className="mt-1 font-display text-3xl">{surface.title}</h3>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div>
              <p className="text-sm font-medium">What it receives</p>
              <ul className="mt-2 space-y-1 text-sm text-muted">
                {surface.rows.map((row) => (
                  <li key={row}>{row}</li>
                ))}
              </ul>
              <p className="mt-3 text-sm">{surface.receives}</p>
            </div>
            <div className="rounded-2xl bg-mint p-4">
              <p className="font-mono text-[11px] tracking-[0.16em] text-green uppercase">Context returns</p>
              <p className="mt-2 text-sm">{surface.returns}</p>
              <p className="mt-3 text-xs text-muted">Command Center updated</p>
            </div>
          </div>
        </article>
      </section>

      <section className="border-y border-line bg-surface/60">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">Three connected loops</p>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {loops.map((loop) => (
              <article key={loop.n} className="overflow-hidden rounded-3xl border border-line bg-bg shadow-sm">
                <div className={`relative min-h-36 p-5 ${loop.tone}`}>
                  <p className="font-display text-5xl text-navy/80">{loop.n}</p>
                  <p className="mt-1 font-display text-3xl">{loop.title}</p>
                  <p className="absolute right-4 bottom-4 max-w-40 rounded-full bg-navy px-3 py-1 text-[10px] tracking-wide text-white uppercase">
                    Context returns
                  </p>
                </div>
                <ol className="space-y-2 p-5 text-sm">
                  {loop.steps.map((step, index) => (
                    <li key={step} className="flex gap-3">
                      <span className="font-mono text-xs text-marigold">{index + 1}</span>
                      {step}
                    </li>
                  ))}
                </ol>
                <p className="px-5 pb-5 text-sm text-muted">{loop.caption}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">A day on Edu Bharat</p>
        <ol className="mt-6 grid gap-3 md:grid-cols-4">
          {[
            ["07:45", "Shared plan", "The office and the first class open the same campus."],
            ["11:30", "Teaching creates reusable knowledge", "A lesson or homework stays on that class."],
            ["16:00", "Results trigger follow-up", "An absence or a fee due can open a parent link."],
            ["20:15", "The story returns", "The Command Center shows what changed today."],
          ].map(([time, title, body]) => (
            <li key={time} className="rounded-3xl border border-line bg-surface p-4">
              <p className="font-mono text-xs text-marigold">{time}</p>
              <p className="mt-2 font-display text-2xl">{title}</p>
              <p className="mt-2 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">The complete ecosystem</p>
          <h2 className="mt-2 font-display text-4xl">Workspace lanes</h2>
          <div className="mt-5 flex gap-2 overflow-x-auto">
            {lanes.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLane(item.id)}
                className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${lane === item.id ? "bg-navy text-white" : "border border-line bg-surface"}`}
              >
                {item.title}
              </button>
            ))}
          </div>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {laneItems.items.map(([name, state]) => (
              <li key={name} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                <span>{name}</span>
                <span className={`rounded-full px-2 py-1 text-[11px] tracking-wide uppercase ${state === "Live" ? "bg-mint text-green" : "bg-bg text-muted"}`}>
                  {state}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted">Payroll, stock and salary stay on the school desk. A parent or student does not receive them.</p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-2">
        <div>
          <h2 className="font-display text-4xl">Founding schools in Dausa</h2>
          <p className="mt-3 text-muted">
            The first 10 eligible schools in Dausa district can take 12 months of the school tools without the licence fee, plus onboarding. Seats left: {catalog ? catalog.foundingSlotsLeft : "…"}.
          </p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-5 text-sm">
          <p>Basic student learning is free.</p>
          <p className="mt-2">No ads aimed at children. Student records are not sold.</p>
          <p className="mt-2">Built with India’s DPDP Act in mind. This product is not a legal certification.</p>
          <p className="mt-2 text-muted">Lessons here are original notes, not copied textbooks.</p>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl px-4 pb-20">
        <h2 className="font-display text-4xl">School plans</h2>
        <p className="mt-2 max-w-xl text-muted">Prices are monthly licences for the school. They do not include a bank’s payment charges. Edu Bharat does not collect the fee.</p>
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

      <footer className="border-t border-line px-4 py-8 text-sm text-muted">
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

function SurfaceButton({
  item,
  on,
  onPick,
}: {
  item: (typeof surfaces)[number];
  on: boolean;
  onPick: (id: (typeof surfaces)[number]["id"]) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(item.id)}
      className={`min-h-24 rounded-3xl border p-4 text-left shadow-sm ${on ? "border-green bg-mint" : "border-line bg-surface"}`}
    >
      <p className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">{item.kicker}</p>
      <p className="mt-1 font-display text-2xl">{item.title}</p>
    </button>
  );
}
