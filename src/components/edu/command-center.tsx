import { rupees } from "./bits";
import type { Role } from "@/lib/edubharat/types";
import { useCampus } from "./provider";

const lanesFor = (role: Role) => {
  if (role === "student") {
    return [
      { id: "operate", label: "Operate", section: "home" },
      { id: "teach", label: "Teach & Evaluate", section: "learn" },
      { id: "reach", label: "Create & Reach", section: "papers" },
    ];
  }
  if (role === "parent") {
    return [
      { id: "operate", label: "Operate", section: "fees" },
      { id: "teach", label: "Teach & Evaluate", section: "home" },
      { id: "reach", label: "Create & Reach", section: "messages" },
    ];
  }
  if (role === "teacher") {
    return [
      { id: "operate", label: "Operate", section: "today" },
      { id: "teach", label: "Teach & Evaluate", section: "class" },
      { id: "reach", label: "Create & Reach", section: "homework" },
    ];
  }
  return [
    { id: "operate", label: "Operate", section: "people" },
    { id: "teach", label: "Teach & Evaluate", section: "academics" },
    { id: "reach", label: "Create & Reach", section: "records" },
  ];
};

export function CommandCenter({ section }: { section: string }) {
  const { ws, school, setSection } = useCampus();
  if (!school || ws.profile.activeRole === "platform") return null;
  const role = ws.profile.activeRole;
  const family = role === "student" || role === "parent";
  const desk = role === "school";
  const learners = ws.learners.filter((learner) => learner.schoolId === school.id);
  const learnerIds = new Set(learners.map((learner) => learner.id));
  const attendance = ws.attendance.filter((row) => row.day === ws.today && learnerIds.has(row.learnerId));
  const exceptions = attendance.filter((row) => row.status !== "present").length;
  const pending = ws.invoices
    .filter((row) => row.schoolId === school.id && row.status !== "paid" && learnerIds.has(row.learnerId))
    .reduce((sum, row) => sum + row.amountPaise, 0);
  const followUps = ws.notifications.filter((note) => !note.readAt).length;
  const lanes = lanesFor(role);
  const active = lanes.find((lane) => lane.section === section)?.id ?? lanes[0]?.id;
  const cards = [
    ["Students", String(learners.length)],
    family ? null : ["Staff", String(ws.staff.filter((person) => person.schoolId === school.id).length)],
    ["Attendance exceptions", String(exceptions)],
    ["Pending fees", rupees(pending)],
    desk ? ["Bus routes", String(ws.routes.filter((row) => row.schoolId === school.id).length)] : null,
    desk ? ["Draft scans", String(ws.openScans ?? 0)] : null,
    ["Open follow-ups", String(followUps)],
  ].filter((card): card is [string, string] => card !== null);
  const activity = ws.activity.filter((event) => event.schoolId === school.id).slice(0, 6);

  return (
    <section className="mb-6">
      <p className="font-mono text-[11px] tracking-[0.18em] text-marigold uppercase">Today's institute pulse</p>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {cards.map(([label, value]) => (
          <article key={label} className="min-w-36 flex-1 rounded-3xl border border-line bg-surface px-4 py-3 shadow-sm">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 font-display text-2xl tabular-nums">{value}</p>
          </article>
        ))}
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto">
        {lanes.map((lane) => (
          <button
            key={lane.id}
            type="button"
            onClick={() => setSection(lane.section)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${active === lane.id ? "bg-navy text-white" : "border border-line bg-surface"}`}
          >
            {lane.label}
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-3xl border border-line bg-surface p-4">
        <p className="font-mono text-[11px] tracking-[0.16em] text-muted uppercase">Context returns</p>
        {activity.length === 0 ? (
          <p className="mt-2 text-sm text-muted">New admissions, attendance, fees, homework and notices will show here.</p>
        ) : (
          <ol className="mt-2 space-y-2">
            {activity.map((event) => (
              <li key={event.id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span>{event.summary}</span>
                <span className="text-xs text-muted">{event.createdAt.slice(0, 16).replace("T", " ")}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
