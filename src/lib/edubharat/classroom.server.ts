import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";
import { childOf, count, day, log, officeOf, staffOf, tellFamilies, text, type Row } from "./access.server";
import { completeChat } from "./gateway";
import { gradeOf } from "./power";
import { smallImage } from "./principal.server";

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** Who is looking: a family login sees one class, staff see the classes of their desk. */
async function viewer(userId: string, schoolId: string) {
  const sql = await getSql();
  const profile = (await sql<Row>`select active_role from profiles where user_id = ${userId}`)[0];
  if (profile?.active_role === "parent" || profile?.active_role === "student") {
    const child = await childOf(userId);
    if (child.schoolId !== schoolId) throw new Error("This is not your school.");
    return { sql, family: true as const, learnerId: child.learnerId, sees: (label: string) => label === child.classLabel, office: false };
  }
  const staff = await staffOf(userId, schoolId);
  return { sql, family: false as const, learnerId: "", sees: staff.sees, office: staff.office };
}

/* Live classes */

function liveLink(value: string): string {
  const raw = value.trim();
  if (!raw) return `https://meet.jit.si/EduBharat-${crypto.randomUUID().replaceAll("-", "").slice(0, 20)}`;
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("Paste the full class link, starting with https://"); }
  if (url.protocol !== "https:" || url.username) throw new Error("Paste the full class link, starting with https://");
  return url.toString().slice(0, 400);
}

export async function liveList(userId: string, schoolId: string) {
  const who = await viewer(userId, schoolId);
  const rows = await who.sql<Row>`
    select c.id, c.class_label, c.subject, c.title, c.teacher_name, c.starts_at, c.minutes, c.link, c.recording, c.status, c.slides_on, c.slide_no, (select d.id from class_decks d where d.id = c.deck_id and d.school_id = c.school_id) as deck_id,
      (select count(*)::int from live_joins j where j.live_id = c.id) as joined, (select count(*)::int from learners l where l.school_id = c.school_id and l.class_label = c.class_label) as size
    from live_classes c where c.school_id = ${schoolId} and c.starts_at > now() - interval '30 days' order by c.starts_at desc limit 200
  `;
  return rows.filter((row) => who.sees(String(row.class_label))).slice(0, 60).map((row) => {
    const live = row.status === "live";
    return {
      id: String(row.id), classLabel: String(row.class_label), subject: String(row.subject), title: String(row.title), teacher: String(row.teacher_name),
      startsAt: new Date(row.starts_at as string).toISOString(), minutes: count(row.minutes), status: String(row.status),
      // A family gets the room link only while the class is running.
      link: !who.family || live ? String(row.link) : "",
      deckId: String(row.deck_id ?? ""), slidesOn: live && row.slides_on === true, slideNo: count(row.slide_no),
      recording: String(row.recording ?? ""), joined: who.family ? 0 : count(row.joined), size: who.family ? 0 : count(row.size),
    };
  });
}

export async function planLive(userId: string, input: { schoolId: string; classLabel: string; subject: string; title: string; teacher: string; startsAt: string; minutes: number; link: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true, feature: "live" });
  if (!sees(input.classLabel)) throw new Error("You can plan a class only for your own class.");
  if (text(input.subject, 60).length < 2) throw new Error("Write the subject.");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.startsAt)) throw new Error("Pick the day and time.");
  const starts = new Date(`${input.startsAt}:00+05:30`);
  if (Number.isNaN(starts.getTime()) || starts.getTime() < Date.now() - 3_600_000) throw new Error("Pick a time that has not passed.");
  await sql`
    insert into live_classes (id, school_id, class_label, subject, title, teacher_name, starts_at, minutes, link, created_by)
    values (${crypto.randomUUID()}, ${input.schoolId}, ${input.classLabel}, ${text(input.subject, 60)}, ${text(input.title, 120)}, ${text(input.teacher, 60)}, ${starts.toISOString()}, ${Math.max(10, Math.min(240, Math.round(input.minutes) || 40))}, ${liveLink(input.link)}, ${userId})
  `;
  await tellFamilies(sql, input.schoolId, { classLabel: input.classLabel }, "Live class", `${text(input.subject, 60)}, ${input.startsAt.replace("T", " at ")}`);
  return { ok: true as const };
}

export async function setLive(userId: string, input: { schoolId: string; id: string; status: "live" | "ended" | "removed"; recording: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: input.status === "live", feature: input.status === "live" ? "live" : undefined });
  const row = (await sql<Row>`select class_label, subject, status from live_classes where id = ${input.id} and school_id = ${input.schoolId}`)[0];
  if (!row || !sees(String(row.class_label))) throw new Error("That class was not found on your desk.");
  if (input.status === "removed") {
    await sql`delete from live_classes where id = ${input.id} and school_id = ${input.schoolId}`;
    return { ok: true as const };
  }
  const recording = input.recording.trim() ? liveLink(input.recording) : "";
  await sql`update live_classes set status = ${input.status}, slides_on = slides_on and ${input.status === "live"}, recording = case when ${recording} = '' then recording else ${recording} end where id = ${input.id} and school_id = ${input.schoolId}`;
  if (input.status === "live" && row.status !== "live") await tellFamilies(sql, input.schoolId, { classLabel: String(row.class_label) }, "Class has started", `${String(row.subject)} is live now. Open Live classes to join.`);
  return { ok: true as const };
}

export async function joinLive(userId: string, id: string) {
  const child = await childOf(userId, { feature: "live" });
  const row = (await child.sql<Row>`select id from live_classes where id = ${id} and school_id = ${child.schoolId} and class_label = ${child.classLabel} and status = ${"live"}`)[0];
  if (!row) throw new Error("This class is not running now.");
  await child.sql`insert into live_joins (live_id, learner_id) values (${id}, ${child.learnerId}) on conflict do nothing`;
  return { ok: true as const };
}

/* Leave notes from home */

export async function leaveList(userId: string, schoolId: string) {
  const who = await viewer(userId, schoolId);
  const rows = await who.sql<Row>`
    select n.id, n.learner_id, n.from_day::text as from_day, n.to_day::text as to_day, n.reason, n.status, l.name, l.class_label, l.section,
      (current_date between n.from_day and n.to_day) as now_on
    from leave_notes n join learners l on l.id = n.learner_id where n.school_id = ${schoolId} order by (n.status = 'pending') desc, n.from_day desc limit 200
  `;
  return rows.filter((row) => (who.family ? row.learner_id === who.learnerId : who.sees(String(row.class_label)))).slice(0, 80).map((row) => ({
    id: String(row.id), name: String(row.name), classLabel: `${row.class_label} ${row.section ?? ""}`.trim(), from: day(row.from_day), to: day(row.to_day), reason: String(row.reason), status: String(row.status), today: row.now_on === true,
  }));
}

export async function askLeave(userId: string, input: { from: string; to: string; reason: string }) {
  const child = await childOf(userId, { write: true });
  if (child.role !== "parent") throw new Error("Leave is sent from the parent login.");
  if (!isDay(input.from) || !isDay(input.to) || input.to < input.from) throw new Error("Check the leave dates.");
  if ((Date.parse(input.to) - Date.parse(input.from)) / 86_400_000 > 60) throw new Error("One leave note can cover up to 60 days.");
  if (text(input.reason, 300).length < 3) throw new Error("Write the reason.");
  const open = await child.sql`select id from leave_notes where learner_id = ${child.learnerId} and status <> ${"refused"} and from_day <= ${input.to} and to_day >= ${input.from}`;
  if (open[0]) throw new Error("A leave note for these days is already with the school.");
  await child.sql`
    insert into leave_notes (id, school_id, learner_id, from_day, to_day, reason, created_by)
    values (${crypto.randomUUID()}, ${child.schoolId}, ${child.learnerId}, ${input.from}, ${input.to}, ${text(input.reason, 300)}, ${userId})
  `;
  return { ok: true as const };
}

export async function decideLeave(userId: string, input: { schoolId: string; id: string; ok: boolean }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const row = (await sql<Row>`select n.learner_id, n.from_day::text as from_day, n.to_day::text as to_day, l.class_label from leave_notes n join learners l on l.id = n.learner_id where n.id = ${input.id} and n.school_id = ${input.schoolId}`)[0];
  if (!row || !sees(String(row.class_label))) throw new Error("That leave note is not on your desk.");
  await sql`update leave_notes set status = ${input.ok ? "approved" : "refused"} where id = ${input.id} and school_id = ${input.schoolId}`;
  await tellFamilies(sql, input.schoolId, { learnerId: String(row.learner_id) }, "Leave", `${day(row.from_day)} to ${day(row.to_day)}: ${input.ok ? "approved" : "not approved"}`);
  return { ok: true as const };
}

/* Exam dates and report cards */

export async function examList(userId: string, schoolId: string) {
  const who = await viewer(userId, schoolId);
  const rows = await who.sql<Row>`select id, class_label, exam_name, subject, day::text as day, start_time, max_marks from exam_days where school_id = ${schoolId} and day >= current_date - 60 order by day, start_time limit 400`;
  return rows.filter((row) => who.sees(String(row.class_label))).map((row) => ({
    id: String(row.id), classLabel: String(row.class_label), exam: String(row.exam_name), subject: String(row.subject), day: day(row.day), time: String(row.start_time ?? ""), max: count(row.max_marks),
  }));
}

export async function addExamDay(userId: string, input: { schoolId: string; classLabel: string; exam: string; subject: string; day: string; time: string; max: number }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  if (!sees(input.classLabel)) throw new Error("This class is not yours.");
  if (text(input.exam, 60).length < 2 || text(input.subject, 60).length < 2 || !isDay(input.day)) throw new Error("Write the exam, the subject and the day.");
  if (input.time && !/^\d{2}:\d{2}$/.test(input.time)) throw new Error("Pick the time.");
  await sql`
    insert into exam_days (id, school_id, class_label, exam_name, subject, day, start_time, max_marks)
    values (${crypto.randomUUID()}, ${input.schoolId}, ${input.classLabel}, ${text(input.exam, 60)}, ${text(input.subject, 60)}, ${input.day}, ${input.time}, ${Math.max(1, Math.min(1000, Math.round(input.max) || 100))})
  `;
  return { ok: true as const };
}

export async function removeExamDay(userId: string, input: { schoolId: string; id: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const row = (await sql<Row>`select class_label from exam_days where id = ${input.id} and school_id = ${input.schoolId}`)[0];
  if (!row || !sees(String(row.class_label))) throw new Error("That exam is not on your desk.");
  await sql`delete from exam_days where id = ${input.id}`;
  return { ok: true as const };
}

export async function reportCard(userId: string, input: { schoolId: string; learnerId: string }) {
  const who = await viewer(userId, input.schoolId);
  const id = who.family ? who.learnerId : input.learnerId;
  const row = (await who.sql<Row>`
    select l.id, l.name, l.class_label, l.section, l.roll_no, l.guardian_name, l.mother_name, l.dob, s.name as school, s.district, s.academic_year, s.board_id, p.image
    from learners l join schools s on s.id = l.school_id left join learner_photos p on p.learner_id = l.id where l.id = ${id} and l.school_id = ${input.schoolId}
  `)[0];
  if (!row || !who.sees(String(row.class_label))) throw new Error("Student not found.");
  const [marks, [seen]] = await Promise.all([
    who.sql<Row>`
      select a.subject, a.title, a.max_marks, x.marks from assessment_scores x join assessments a on a.id = x.assessment_id
      where x.learner_id = ${id} and x.school_id = ${input.schoolId} and a.class_label = ${String(row.class_label)} order by a.subject, a.title
    `,
    who.sql<Row>`select count(*)::int as marked, count(*) filter (where status <> 'absent')::int as here from attendance_marks where learner_id = ${id} and school_id = ${input.schoolId} and day > current_date - 365`,
  ]);
  const got = marks.reduce((sum, item) => sum + count(item.marks), 0);
  const max = marks.reduce((sum, item) => sum + count(item.max_marks), 0);
  return {
    school: String(row.school), district: String(row.district ?? ""), year: String(row.academic_year), board: String(row.board_id ?? "").toUpperCase(), name: String(row.name), classLabel: `${row.class_label} ${row.section ?? ""}`.trim(), rollNo: String(row.roll_no ?? ""),
    father: String(row.guardian_name ?? ""), mother: String(row.mother_name ?? ""), dob: day(row.dob), image: String(row.image ?? ""),
    rows: marks.map((item) => ({ subject: String(item.subject), title: String(item.title), marks: count(item.marks), max: count(item.max_marks), grade: gradeOf((count(item.marks) / Math.max(1, count(item.max_marks))) * 100) })),
    got, max, percent: max ? Math.round((got / max) * 1000) / 10 : 0, grade: max ? gradeOf((got / max) * 100) : "", marked: count(seen?.marked), here: count(seen?.here),
  };
}

/* Question papers */

export async function paperList(userId: string, schoolId: string) {
  const { sql, sees } = await staffOf(userId, schoolId);
  const rows = await sql<Row>`select id, class_label, subject, title, body, created_at::text as at from question_papers where school_id = ${schoolId} order by created_at desc limit 60`;
  return rows.filter((row) => sees(String(row.class_label))).slice(0, 25).map((row) => ({ id: String(row.id), classLabel: String(row.class_label), subject: String(row.subject), title: String(row.title), body: String(row.body), at: day(row.at) }));
}

export async function draftPaper(userId: string, input: { schoolId: string; classLabel: string; subject: string; topics: string; marks: number; minutes: number; lang: "en" | "hi"; level: string; answers: boolean }) {
  const { sql, sees, school } = await staffOf(userId, input.schoolId, { write: true, feature: "papers" });
  if (!sees(input.classLabel)) throw new Error("This class is not yours.");
  if (text(input.subject, 60).length < 2 || text(input.topics, 600).length < 3) throw new Error("Write the subject and the chapters.");
  const marks = Math.max(5, Math.min(100, Math.round(input.marks) || 40));
  const level = ["easy", "mixed", "hard"].includes(input.level) ? input.level : "mixed";
  const result = await completeChat(sql, {
    userId, schoolId: input.schoolId, alias: "smart_teacher", purpose: "question_paper", maxTokens: 3500, timeoutMs: 50000,
    system: `You write exam papers for Indian schools. Board: ${String(school.board_id ?? "").toUpperCase()}. Write in ${input.lang === "hi" ? "Hindi (Devanagari)" : "English"}. Plain text only: no markdown, no tables, no LaTeX. Sections A to D: one-mark objective, short answer, long answer, and one case or application question where the marks allow. Print the marks after every question in brackets. The marks must add up exactly to the total. Write your own questions; do not copy from any published book or old paper. ${input.answers ? "After the paper write a line 'ANSWER KEY' and give short answers with marking points." : "Do not give answers."}`,
    messages: [{ role: "user", content: `Class ${input.classLabel}. Subject ${text(input.subject, 60)}. Chapters or topics: ${text(input.topics, 600)}. Total marks ${marks}. Time ${Math.max(10, Math.min(240, Math.round(input.minutes) || 60))} minutes. Level ${level}.` }],
  });
  if (!result.ok) throw new Error(result.error);
  return { body: result.text, marks };
}

export async function savePaper(userId: string, input: { schoolId: string; id: string; classLabel: string; subject: string; title: string; body: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true, feature: "papers" });
  if (!sees(input.classLabel)) throw new Error("This class is not yours.");
  const title = text(input.title, 100) || `${text(input.subject, 60)}, class ${input.classLabel}`;
  const body = input.body.slice(0, 30000);
  if (body.trim().length < 20) throw new Error("The paper is empty.");
  const id = input.id || crypto.randomUUID();
  const saved = await sql`
    insert into question_papers (id, school_id, class_label, subject, title, body, created_by) values (${id}, ${input.schoolId}, ${input.classLabel}, ${text(input.subject, 60)}, ${title}, ${body}, ${userId})
    on conflict (id) do update set title = excluded.title, body = excluded.body where question_papers.school_id = ${input.schoolId} and question_papers.class_label = ${input.classLabel} returning id
  `;
  if (!saved[0]) throw new Error("That paper was not found.");
  return { id };
}

export async function removePaper(userId: string, input: { schoolId: string; id: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId, { write: true });
  const row = (await sql<Row>`select class_label from question_papers where id = ${input.id} and school_id = ${input.schoolId}`)[0];
  if (row && sees(String(row.class_label))) await sql`delete from question_papers where id = ${input.id}`;
  return { ok: true as const };
}

/* School photos */

export async function photoList(userId: string, schoolId: string) {
  const who = await viewer(userId, schoolId);
  const rows = await who.sql<Row>`select id, title, thumb, created_at::text as at from school_photos where school_id = ${schoolId} and kind = ${"gallery"} order by created_at desc limit 60`;
  return { office: who.office, photos: rows.map((row) => ({ id: String(row.id), title: String(row.title), thumb: String(row.thumb), at: day(row.at) })) };
}

export async function openPhoto(userId: string, input: { schoolId: string; id: string }) {
  const who = await viewer(userId, input.schoolId);
  const row = (await who.sql<{ image: string }>`select image from school_photos where id = ${input.id} and school_id = ${input.schoolId}`)[0];
  if (!row) throw new Error("That photo was removed.");
  return { image: row.image };
}

/** The photo behind the first screen. Every login of this school sees the same one. */
export async function coverPhoto(userId: string, schoolId: string) {
  const sql = await getSql();
  const mine = await sql`select 1 as ok from schools where id = ${schoolId} and owner_user_id = ${userId} union all select 1 from memberships where school_id = ${schoolId} and user_id = ${userId}`;
  if (!mine[0]) return { image: "" };
  const row = (await sql<{ image: string }>`select image from school_photos where school_id = ${schoolId} and kind = ${"cover"} order by created_at desc limit 1`)[0];
  return { image: row?.image ?? "" };
}

export async function addPhoto(userId: string, input: { schoolId: string; kind: "gallery" | "cover"; title: string; thumb: string; image: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true, feature: "photos" });
  const image = smallImage(input.image, 480_000);
  const thumb = input.kind === "gallery" ? smallImage(input.thumb, 60_000) : "";
  if (input.kind === "cover") await sql`delete from school_photos where school_id = ${input.schoolId} and kind = ${"cover"}`;
  else if (count((await sql<{ n: number }>`select count(*)::int as n from school_photos where school_id = ${input.schoolId} and kind = ${"gallery"}`)[0]?.n) >= 60) throw new Error("The album holds 60 photos. Remove an old one first.");
  await sql`insert into school_photos (id, school_id, kind, title, thumb, image, created_by) values (${crypto.randomUUID()}, ${input.schoolId}, ${input.kind}, ${text(input.title, 80)}, ${thumb}, ${image}, ${userId})`;
  await log(sql, userId, input.schoolId, "photo.add", input.kind);
  return { ok: true as const };
}

export async function removePhoto(userId: string, input: { schoolId: string; id: string; cover: boolean }) {
  const { sql } = await officeOf(userId, input.schoolId);
  if (input.cover) await sql`delete from school_photos where school_id = ${input.schoolId} and kind = ${"cover"}`;
  else await sql`delete from school_photos where school_id = ${input.schoolId} and id = ${input.id}`;
  return { ok: true as const };
}

/* Little learners */

export async function kidStars(userId: string) {
  const child = await childOf(userId);
  const rows = await child.sql<Row>`select item, stars from kid_progress where learner_id = ${child.learnerId}`;
  return rows.map((row) => ({ item: String(row.item), stars: count(row.stars) }));
}

export async function saveStars(userId: string, input: { item: string; stars: number }) {
  const child = await childOf(userId, { feature: "play" });
  if (!/^[a-z-]{2,30}$/.test(input.item)) throw new Error("Unknown game.");
  const stars = Math.max(0, Math.min(3, Math.round(input.stars)));
  await child.sql`
    insert into kid_progress (learner_id, item, stars) values (${child.learnerId}, ${input.item}, ${stars})
    on conflict (learner_id, item) do update set stars = greatest(kid_progress.stars, ${stars}), updated_at = now()
  `;
  return { ok: true as const };
}

export async function classStars(userId: string, input: { schoolId: string; classLabel: string }) {
  const { sql, sees } = await staffOf(userId, input.schoolId);
  if (!sees(input.classLabel)) throw new Error("This class is not yours.");
  const rows = await sql<Row>`
    select l.name, coalesce(sum(k.stars), 0)::int as stars, count(k.item)::int as games, max(k.updated_at)::text as at
    from learners l left join kid_progress k on k.learner_id = l.id where l.school_id = ${input.schoolId} and l.class_label = ${input.classLabel} group by l.id, l.name order by stars desc, l.name limit 80
  `;
  return rows.map((row) => ({ name: String(row.name), stars: count(row.stars), games: count(row.games), at: day(row.at) }));
}

/* Books: is the platform allowed to show the publisher's own page? */

export async function bookLinks() {
  const { setting } = await import("./secrets.server");
  return { ncert: (await setting(await getSql(), "ncert_links")) === "on" };
}
