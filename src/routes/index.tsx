import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BriefcaseBusiness, Bus, ChevronRight, NotebookPen, UserRound, Users } from "lucide-react";
import { Badge, Empty, Mark, Tabs, Waiting } from "@/components/edu/bits";
import { listLiveSchools } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/")({
  component: Home,
});

type LiveSchool = Awaited<ReturnType<typeof listLiveSchools>>[number];

const people = [
  { icon: BriefcaseBusiness, title: "School office", body: "See who came today, who is absent most, and which fee is due. Receipts, report cards and the UDISE+ file come from the same list." },
  { icon: NotebookPen, title: "Teacher", body: "Mark a class in a minute, give homework, check the work that comes back, and save marks." },
  { icon: Users, title: "Parent", body: "One child’s attendance, homework, marks, fee and bus. Send a leave note from home. Nothing about any other child." },
  { icon: UserRound, title: "Student", body: "Live classes, homework and an AI teacher at class level. Nursery to class 1 learn by listening and playing." },
  { icon: Bus, title: "Driver", body: "One button to share the bus location with that school’s parents." },
];

const lanes = [
  { id: "academic", title: "Academic", items: [["Lessons and practice", "Live"], ["Documents and papers", "Live"], ["Live classes", "Live"], ["Question paper maker with AI", "Live"], ["Listening games for LKG and UKG", "Live"], ["Exam dates and report cards", "Live"], ["Library books", "Live"], ["Register scanner", "Live"], ["OMR answer sheets", "Coming soon"], ["Slides workspace", "Coming soon"], ["Smart whiteboard", "Coming soon"]] },
  { id: "operations", title: "Operations", items: [["Admissions", "Live"], ["Students", "Live"], ["Fees and receipts", "Live"], ["Attendance", "Live"], ["Who is absent most", "Live"], ["UDISE+ data file", "Live"], ["ID cards", "Live"], ["New session", "Live"], ["Batches for coaching", "Live"], ["Timetable", "Live"], ["Bus routes", "Live"], ["Live bus map", "Live"], ["Staff and payroll", "Live"], ["Library, hostel, stock", "Live"], ["Expenses and leave", "Live"], ["In-app notices", "Live"]] },
  { id: "publish", title: "Create and publish", items: [["Notices and results", "Live"], ["Print centre", "Live"], ["WhatsApp share link", "Live"], ["School website", "Coming soon"], ["Poster studio", "Coming soon"], ["Photo gallery", "Live"]] },
] as const;

type Lane = (typeof lanes)[number]["id"];

function Home() {
  const navigate = useNavigate();
  const [schools, setSchools] = useState<LiveSchool[] | null>(null);
  const [lane, setLane] = useState<Lane>("academic");
  const [org, setOrg] = useState("");
  const laneItems = lanes.find((item) => item.id === lane) ?? lanes[0];

  useEffect(() => {
    void listLiveSchools().then(setSchools).catch(() => setSchools([]));
  }, []);

  return (
    <main className="min-h-dvh bg-bg text-ink">
      <div className="relative overflow-hidden bg-cover text-white">
        <img src="/photos/classroom.webp" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        <span aria-hidden className="absolute inset-0 bg-linear-to-b from-[#0c3a2a]/85 via-[#0c3a2a]/70 to-[#0c3a2a]/90" />
        <header className="relative mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <Mark className="h-9 w-9 rounded-[0.6rem] ring-1 ring-white/30" />
          <p className="text-xl font-bold">Edu Bharat</p>
          <Link to="/login" search={{ org: "" }} className="ml-auto inline-flex min-h-11 items-center rounded-xl bg-white px-4 font-semibold text-[#145a41]">Sign in</Link>
        </header>
        <section className="relative mx-auto grid max-w-6xl gap-8 px-4 pt-8 pb-12 md:grid-cols-[1.1fr_0.9fr] md:items-center md:pt-14 md:pb-20">
          <div>
            <h1 className="max-w-xl text-[2.6rem] leading-[1.05] font-bold md:text-6xl">The whole school in one app</h1>
            <p className="mt-4 max-w-lg text-lg text-white/90">Attendance, homework, fees, textbooks and notices. The office, teachers, parents and students all work from the same record.</p>
          </div>
          <form
            className="notebook-label w-full max-w-md px-7 pt-6 pb-7 md:justify-self-end"
            onSubmit={(event) => {
              event.preventDefault();
              void navigate({ to: "/login", search: { org: org.replace(/\D/g, "").slice(0, 6) } });
            }}
          >
            <h2 className="text-xl">Open your school</h2>
            <label className="mt-3 block text-sm text-[#56617f]">
              Organization ID
              <input value={org} onChange={(event) => setOrg(event.target.value.toUpperCase())} autoComplete="off" placeholder="EB-482931" className="mt-1 block min-h-12 w-full border-b-2 border-[#9fb0dd] bg-transparent text-2xl font-bold tracking-wide text-[#17224d] outline-none focus:border-[#2549c9]" />
            </label>
            <button type="submit" className="mt-5 min-h-12 w-full rounded-xl bg-[#145a41] px-4 font-semibold text-white">Continue</button>
            <p className="mt-3 text-sm text-[#56617f]">Your school office gives you this ID.</p>
          </form>
        </section>
      </div>

      <div className="mx-auto grid max-w-6xl gap-3 px-4 py-6 sm:grid-cols-2">
        <Link to="/admit" className="flex min-h-20 items-center justify-between gap-3 rounded-card bg-surface p-4 shadow-lift">
          <span><span className="block text-lg font-semibold">Apply for admission</span><span className="text-sm text-muted">One form, up to five schools</span></span>
          <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
        </Link>
        <Link to="/register" className="flex min-h-20 items-center justify-between gap-3 rounded-card bg-surface p-4 shadow-lift">
          <span><span className="block text-lg font-semibold">Bring your school</span><span className="text-sm text-muted">Send a request. We review it and issue your ID</span></span>
          <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
        </Link>
      </div>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="text-3xl">Schools on Edu Bharat</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(schools ?? []).map((school) => (
            <Link key={school.orgCode} to="/login" search={{ org: school.orgCode }} className="overflow-hidden rounded-card bg-surface shadow-lift">
              <Photo src={school.coverUrl} alt="" className="h-32 w-full object-cover" />
              <div className="flex items-center gap-3 p-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl text-lg font-bold text-white" style={{ background: school.color }}>
                  {school.logoUrl ? <img src={school.logoUrl} alt="" className="h-full w-full object-cover" /> : school.displayName.slice(0, 1)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-lg leading-tight font-semibold">{school.displayName}</p>
                  <p className="text-sm text-muted">{school.city}, ID {school.orgCode}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
        {!schools ? <Waiting label="Loading schools" /> : null}
        {schools && schools.length === 0 ? <Empty>No school is public yet. A school shows here after its request is approved.</Empty> : null}
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="text-3xl">What each person can do</h2>
        <ul className="mt-4 grid gap-x-10 md:grid-cols-2">
          {people.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4 border-b border-line py-4">
              <Icon aria-hidden className="mt-0.5 h-7 w-7 shrink-0 text-blue" />
              <div>
                <h3 className="text-lg">{title}</h3>
                <p className="mt-0.5 text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-8 pb-14">
        <h2 className="mb-4 text-3xl">What works today</h2>
        <Tabs items={lanes.map((item) => [item.id, item.title] as const)} value={lane} onChange={setLane} />
        <ul className="grid gap-2 sm:grid-cols-2">
          {laneItems.items.map(([name, state]) => (
            <li key={name} className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-surface px-4 shadow-lift">
              <span>{name}</span>
              <Badge tone={state === "Live" ? "green" : "plain"}>{state}</Badge>
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t border-line px-4 py-6 text-sm text-muted">
        <p className="mx-auto max-w-6xl">Edu Bharat. A school opens only after its request is approved. Salary and office records never show to parents or students.</p>
      </footer>
    </main>
  );
}

function Photo({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) return <img src="/photos/classroom.webp" alt={alt} className={className} />;
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}
