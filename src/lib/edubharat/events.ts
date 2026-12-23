import type { Sql } from "@/lib/db";

export type EventAudience = "family" | "staff" | "office";

/** One line on the Command Center timeline. Never store a phone, file, or amount. */
export async function noteEvent(
  sql: Sql,
  event: {
    schoolId: string;
    actorUserId: string;
    entityType: string;
    entityId?: string;
    learnerId?: string | null;
    classLabel?: string | null;
    audience: EventAudience;
    summary: string;
  },
) {
  await sql`
    insert into institute_events (
      id, school_id, actor_user_id, entity_type, entity_id, learner_id, class_label, audience, summary
    ) values (
      ${crypto.randomUUID()},
      ${event.schoolId},
      ${event.actorUserId},
      ${event.entityType},
      ${event.entityId ?? ""},
      ${event.learnerId ?? null},
      ${event.classLabel ?? null},
      ${event.audience},
      ${event.summary.slice(0, 180)}
    )
  `;
}
