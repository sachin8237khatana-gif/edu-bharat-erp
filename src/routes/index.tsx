import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Mark } from "@/components/edu/bits";
import { listLiveSchools } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/")({
  component: Home,
});

type LiveSchool = Awaited<ReturnType<typeof listLiveSchools>>[number];

const PHOTOS = {
  operate: "https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1400&q=80",
  teach: "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1400&q=80",
  reach: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1400&q=80",
  hero: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=1600&q=80",
};

const surfaces = [
  { id: "records", kicker: "The trusted core", title: "Institute records", rows: ["1 Students", "2 People", "3 Academics"], receives: "Admissions, people, classes, fees and attendance stay in one school record.", returns: "A confirmed row is what every other desk reads." },
  { id: "teacher", kicker: "Teach", title: "Teacher app", rows: ["Class", "Homework", "Marks"], receives: "The class list and the open lesson.", returns: "Homework, attendance and marks go back to that class only." },
  { id: "family", kicker: "Family", title: "Parent and student app", rows: ["One child", "Fees", "Papers"], receives: "Only the child linked to that login.", returns: "A paper or a fee note returns to that child's record." },
  { id: "website", kicker: "Public", title: "Institute website", rows: ["Live card", "Org ID", "App hub"], receives: "The public name, city and Organization ID.", returns: "A tap opens that school's own sign-in. No student list is public." },
  { id: "scan", kicker: "Capture", title: "OMR / Register scanner", rows: ["Photo", "Draft", "Confirm"], receives: "A staff photo of a register page.", returns: "Names stay editable until the office confirms them." },
  { id: "follow", kicker: "Follow-up", title: "Follow-up analysis", rows: ["Absent", "Fee due", "Link"], receives: "An absence or a pending fee for one child.", returns: "The office can call or text only after that school turns the channel on." },
  { id: "content", kicker: "Reach", title: "Content network", rows: ["Notice", "Print", "Share"], receives: "A notice written for parents, students, or everyone.", returns: "It lands on the right desks, and the timeline records it." },
] as const;

const loops = [
  { n: "01", title: "Operate", photo: PHOTOS.operate, steps: ["Enquiry and admission", "Student record", "Batch, fees and attendance", "Parent communication"] },
  { n: "02", title: "Teach and evaluate", photo: PHOTOS.teach, steps: ["Prepare and teach", "Capture the work", "Scan and review", "Assign the next action"] },
  { n: "03", title: "Create and reach", photo: PHOTOS.reach, steps: ["Start with the school", "Create the note", "Review and share", "Reach the right audience"] },
];

const lanes = [
  { id: "academic", title: "Academic", items: [["Lessons and practice", "Live"], ["Documents and papers", "Live"], ["Library books", "Live"], ["Register scanner", "Live"], ["OMR answer sheets", "Coming soon"], ["Slides workspace", "Coming soon"], ["Smart whiteboard", "Coming soon"]] },
  { id: "operations", title: "Operations", items: [["Admissions", "Live"], ["Students", "Live"], ["Fees and UPI note", "Live"], ["Attendance", "Live"], ["Timetable", "Live"], ["Bus routes", "Live"], ["Live bus map", "Live"], ["Staff and payroll", "Live"], ["Library, hostel, stock", "Live"], ["Expenses and leave", "Live"], ["In-app notices", "Live"]] },
  { id: "publish", title: "Create and publish", items: [["Notices and results", "Live"], ["Print centre", "Live"], ["WhatsApp share link", "Live"], ["School website", "Coming soon"], ["Poster studio", "Coming soon"], ["Photo gallery", "Coming soon"]] },
] as const;

const orbit = [
  { id: "records", top: "4%", left: "33%" },
  { id: "teacher", top: "18%", left: "68%" },
  { id: "family", top: "48%", left: "74%" },
  { id: "website", top: "72%", left: "58%" },
  { id: "scan", top: "72%", left: "12%" },
  { id: "follow", top: "48%", left: "0%" },
  { id: "content", top: "18%", left: "6%" },
] as const;

function Home() {
  const [schools, setSchools] = useState<LiveSchool[] | null>(null);
  const [surfaceId, setSurfaceId] = useState<(typeof surfaces)[number]["id"]>("records");
  const [lane, setLane] = useState<(typeof lanes)[number]["id"]>("academic");
  const surface = surfaces.find((item) => item.id === surfaceId) ?? surfaces[0];
  const laneItems = lanes.find((item) => item.id === lane) ?? lanes[0];

  useEffect(() => {
    void listLiveSchools().then(setSchools).catch(() => setSchools([]));
  }, []);

  return (
    <main className="min-h-screen bg-bg text-ink">
      <header className="sticky top-0 z-20 border-b border-line/80 bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Mark />
          <p className="font-display text-2xl leading-none">Edu Bharat</p>
          <Link to="/login" search={{ org: "" }} className="ml-auto inline-flex min-h-11 items-center rounded-full bg-navy px-4 text-sm text-white">Open the platform →</Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.15fr_0.85fr] md:items-center">
        <div>
          <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">Built for connected education</p>
          <h1 className="mt-3 font-display text-5xl leading-[1.02] md:text-7xl">One connected system. Every school. Every student.</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">Students, parents, teachers and management share one school record. A campus opens only after the platform admin issues an Organization ID.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/login" search={{ org: "" }} className="inline-flex min-h-11 items-center rounded-full bg-green px-5 text-green-ink">Enter a school</Link>
            <Link to="/admit" className="inline-flex min-h-11 items-center rounded-full border border-ink/20 bg-surface px-5">Online admission</Link>
            <Link to="/register" className="inline-flex min-h-11 items-center rounded-full border border-ink/20 bg-surface px-5">Register a school</Link>
          </div>
        </div>
        <Photo src={PHOTOS.hero} alt="A classroom" className="h-72 w-full rounded-3xl object-cover shadow-sm md:h-96" />
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">The connected architecture</p>
        <h2 className="mt-2 max-w-2xl font-display text-4xl md:text-5xl">Command Center. One shared context.</h2>
        <div className="mt-6 md:hidden">
          <div className="grid gap-2">
            {surfaces.map((item) => (
              <button key={item.id} type="button" onClick={() => setSurfaceId(item.id)} className={`min-h-14 rounded-2xl border px-4 text-left ${surfaceId === item.id ? "border-green bg-mint" : "border-line bg-surface"}`}>{item.title}</button>
            ))}
          </div>
        </div>
        <div className="relative mx-auto mt-8 hidden h-[560px] max-w-3xl md:block">
          <div className="absolute inset-10 rounded-full border border-line" />
          <div className="absolute inset-24 rounded-full border border-line" />
          <div className="absolute top-1/2 left-1/2 grid h-40 w-40 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-navy p-4 text-center text-white shadow-sm">
            <div>
              <p className="font-mono text-[10px] tracking-[0.16em] text-white/70 uppercase">Command Center</p>
              <p className="font-display text-xl leading-tight">One shared context</p>
            </div>
          </div>
          {orbit.map((spot) => {
            const item = surfaces.find((entry) => entry.id === spot.id)!;
            return (
              <button key={spot.id} type="button" onClick={() => setSurfaceId(spot.id)} style={{ top: spot.top, left: spot.left }} className={`absolute w-40 rounded-2xl border p-3 text-left shadow-sm ${surfaceId === spot.id ? "border-green bg-mint" : "border-line bg-surface"}`}>
                <p className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">{item.kicker}</p>
                <p className="font-display text-lg leading-tight">{item.title}</p>
              </button>
            );
          })}
        </div>
        <article className="mt-4 rounded-3xl border border-line bg-surface p-5 shadow-sm">
          <p className="font-mono text-[11px] tracking-[0.18em] text-marigold uppercase">{surface.kicker}</p>
          <h3 className="mt-1 font-display text-3xl">{surface.title}</h3>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div>
              <p className="text-sm font-medium">What it receives</p>
              <ul className="mt-2 space-y-1 text-sm text-muted">{surface.rows.map((row) => <li key={row}>{row}</li>)}</ul>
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

      <section className="border-y border-line bg-surface/50">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">Three connected loops</p>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {loops.map((loop) => (
              <article key={loop.n} className="overflow-hidden rounded-3xl border border-line bg-bg shadow-sm">
                <div className="relative h-48">
                  <Photo src={loop.photo} alt="" className="h-full w-full object-cover" />
                  <p className="absolute top-3 left-3 font-display text-4xl text-white drop-shadow">{loop.n}</p>
                  <p className="absolute right-3 bottom-3 max-w-44 rounded-full bg-navy px-3 py-1 text-[10px] tracking-wide text-white uppercase">Context returns — Command Center updated</p>
                </div>
                <div className="p-5">
                  <h3 className="font-display text-3xl">{loop.title}</h3>
                  <ol className="mt-3 space-y-2 text-sm">{loop.steps.map((step, index) => <li key={step}><span className="mr-2 font-mono text-xs text-marigold">{index + 1}</span>{step}</li>)}</ol>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">A day on Edu Bharat</p>
        <ol className="mt-6 grid gap-3 md:grid-cols-4">
          {[["07:45", "Shared plan", "The office and the first class open the same school."], ["11:30", "Teaching creates reusable knowledge", "A lesson or homework stays on that class."], ["16:00", "Results trigger follow-up", "An absence or a fee due can open a parent link."], ["20:15", "The story returns", "The Command Center shows what changed today."]].map(([time, title, body]) => (
            <li key={time} className="rounded-3xl border border-line bg-surface p-4">
              <p className="font-mono text-xs text-marigold">{time}</p>
              <p className="mt-2 font-display text-2xl">{title}</p>
              <p className="mt-2 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">Live schools</p>
          <h2 className="mt-2 font-display text-4xl md:text-5xl">{schools ? `${schools.length} Schools Live` : "Schools live"}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(schools ?? []).map((school) => (
              <Link key={school.orgCode} to="/login" search={{ org: school.orgCode }} className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
                <Photo src={school.coverUrl} alt="" className="h-36 w-full object-cover" />
                <div className="flex items-center gap-3 p-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl text-white" style={{ background: school.color }}>
                    {school.logoUrl ? <img src={school.logoUrl} alt="" className="h-full w-full object-cover" /> : school.displayName.slice(0, 1)}
                  </span>
                  <div>
                    <p className="font-display text-2xl leading-tight">{school.displayName}</p>
                    <p className="text-sm text-muted">{school.city}</p>
                  </div>
                  <span className="ml-auto rounded-full bg-navy px-2 py-1 font-mono text-[11px] text-white">{school.orgCode}</span>
                </div>
              </Link>
            ))}
          </div>
          {schools && schools.length === 0 ? <p className="mt-4 text-sm text-muted">No school is public yet. A request is reviewed before an Organization ID is issued.</p> : null}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <p className="font-mono text-[11px] tracking-[0.22em] text-marigold uppercase">The complete ecosystem</p>
        <div className="mt-5 flex gap-2 overflow-x-auto">
          {lanes.map((item) => (
            <button key={item.id} type="button" onClick={() => setLane(item.id)} className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${lane === item.id ? "bg-navy text-white" : "border border-line bg-surface"}`}>{item.title}</button>
          ))}
        </div>
        <ul className="mt-5 grid gap-2 sm:grid-cols-2">
          {laneItems.items.map(([name, state]) => (
            <li key={name} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
              <span>{name}</span>
              <span className={`rounded-full px-2 py-1 text-[11px] tracking-wide uppercase ${state === "Live" ? "bg-mint text-green" : "bg-bg text-muted"}`}>{state}</span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t border-line px-4 py-8 text-sm text-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <p>Edu Bharat</p>
          <p>Schools are activated by the platform admin. Payroll and salary stay off the family desks.</p>
        </div>
      </footer>
    </main>
  );
}

function Photo({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) return <div className={`${className ?? ""} bg-gradient-to-br from-[#145A41] to-[#111C36]`} />;
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}
