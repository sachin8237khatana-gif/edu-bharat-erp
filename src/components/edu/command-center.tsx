import { SectionTitle } from "./bits";
import { useCampus } from "./provider";
import { trNote } from "./words";

/** What changed on this desk lately. It closes the home screen instead of sitting above every section. */
export function RecentActivity() {
  const { ws, school } = useCampus();
  const rows = ws.activity.filter((event) => event.schoolId === school?.id).slice(0, 6);
  if (!rows.length) return null;
  return (
    <>
      <SectionTitle title={ws.profile.language === "hi" ? "हाल का काम" : "Recent activity"} />
      <ol className="rounded-card bg-surface px-4 shadow-lift">
        {rows.map((event) => (
          <li key={event.id} className="flex items-baseline justify-between gap-3 border-b border-line py-3 text-[0.95rem] last:border-0">
            <span className="min-w-0">{trNote(event.summary)}</span>
            <time className="shrink-0 text-sm text-muted">{event.createdAt.slice(5, 16).replace("T", " ")}</time>
          </li>
        ))}
      </ol>
    </>
  );
}
