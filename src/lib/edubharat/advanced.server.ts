import "@tanstack/react-start/server-only";
import { getSql } from "@/lib/db";
import { demoRole } from "./demo-role";

type Row = Record<string, unknown>;
type Sql = Awaited<ReturnType<typeof getSql>>;

async function roleAt(sql: Sql, userId: string, schoolId: string) {
  const owned = await sql`select id, is_demo from schools where id = ${schoolId} and owner_user_id = ${userId}`;
  if (owned[0]) return owned[0].is_demo === true ? await demoRole(sql, userId) : "school";
  const member = await sql<{ role: string }>`
    select role from memberships where user_id = ${userId} and school_id = ${schoolId}
  `;
  return member[0]?.role ?? "";
}

async function office(sql: Sql, userId: string, schoolId: string) {
  const role = await roleAt(sql, userId, schoolId);
  if (role !== "school") throw new Error("Only this school's office can change this record.");
}

function clean(value: string, max: number) {
  return value.trim().slice(0, max);
}

export async function campusHome(userId: string, schoolId: string) {
  const sql = await getSql();
  const role = await roleAt(sql, userId, schoolId);
  if (!role || role === "parent" || role === "student" || role === "driver") throw new Error("Open the school office desk.");
  const school = (await sql<Row>`
    select recognition_no, affiliation, recognition_expires from schools where id = ${schoolId}
  `)[0];
  const stops = await sql<Row>`
    select s.id, s.name, s.sort_order, r.name as route_name, s.route_id
    from bus_stops s join bus_routes r on r.id = s.route_id
    where s.school_id = ${schoolId} order by r.name, s.sort_order limit 40
  `;
  const boardings = await sql<Row>`
    select b.id, b.kind, b.stop_name, b.created_at, l.name
    from bus_boardings b join learners l on l.id = b.learner_id
    where b.school_id = ${schoolId} order by b.created_at desc limit 20
  `;
  const loans = await sql<Row>`
    select n.id, n.due_on, n.returned_on, k.title, l.name
    from library_loans n
    join library_books k on k.id = n.book_id
    join learners l on l.id = n.learner_id
    where n.school_id = ${schoolId} and n.returned_on is null
    order by n.due_on limit 30
  `;
  const calendar = await sql<Row>`
    select id, title, day, kind from calendar_items where school_id = ${schoolId} and day >= current_date - 7 order by day limit 20
  `;
  const staffToday = await sql<Row>`
    select staff_id, status from staff_attendance where school_id = ${schoolId} and day = current_date
  `;
  const incidents = await sql<Row>`
    select id, kind, body, status, created_at from incidents where school_id = ${schoolId} order by created_at desc limit 20
  `;
  const books = await sql<Row>`select id, title, copies from library_books where school_id = ${schoolId} order by title limit 40`;
  const routes = await sql<Row>`select id, name from bus_routes where school_id = ${schoolId} order by name`;
  const lastPing = await sql<Row>`
    select recorded_at from bus_pings where school_id = ${schoolId} order by recorded_at desc limit 1
  `;
  return {
    recognitionNo: String(school?.recognition_no ?? ""),
    affiliation: String(school?.affiliation ?? ""),
    recognitionExpires: school?.recognition_expires ? String(school.recognition_expires).slice(0, 10) : "",
    stops: stops.map((row) => ({ id: String(row.id), name: String(row.name), route: String(row.route_name), routeId: String(row.route_id) })),
    boardings: boardings.map((row) => ({ id: String(row.id), kind: String(row.kind), stop: String(row.stop_name), name: String(row.name), at: String(row.created_at) })),
    loans: loans.map((row) => ({ id: String(row.id), book: String(row.title), name: String(row.name), due: String(row.due_on).slice(0, 10) })),
    calendar: calendar.map((row) => ({ id: String(row.id), title: String(row.title), day: String(row.day).slice(0, 10), kind: String(row.kind) })),
    staffToday: staffToday.map((row) => ({ staffId: String(row.staff_id), status: String(row.status) })),
    incidents: incidents.map((row) => ({ id: String(row.id), kind: String(row.kind), body: String(row.body), status: String(row.status) })),
    books: books.map((row) => ({ id: String(row.id), title: String(row.title), copies: Number(row.copies ?? 0) })),
    routes: routes.map((row) => ({ id: String(row.id), name: String(row.name) })),
    lastPing: lastPing[0] ? String(lastPing[0].recorded_at) : "",
    canEdit: role === "school",
  };
}

export async function saveRecognition(userId: string, data: { schoolId: string; recognitionNo: string; affiliation: string; expires: string }) {
  const sql = await getSql();
  await office(sql, userId, data.schoolId);
  const expires = /^\d{4}-\d{2}-\d{2}$/.test(data.expires) ? data.expires : null;
  await sql`
    update schools set recognition_no = ${clean(data.recognitionNo, 40)}, affiliation = ${clean(data.affiliation, 80)}, recognition_expires = ${expires}
    where id = ${data.schoolId}
  `;
  return { ok: true as const };
}

export async function addBusStop(userId: string, data: { schoolId: string; routeId: string; name: string }) {
  const sql = await getSql();
  await office(sql, userId, data.schoolId);
  const route = await sql`select id from bus_routes where id = ${data.routeId} and school_id = ${data.schoolId}`;
  if (!route[0]) throw new Error("That route is not on this campus.");
  await sql`
    insert into bus_stops (id, school_id, route_id, name, sort_order)
    values (${crypto.randomUUID()}, ${data.schoolId}, ${data.routeId}, ${clean(data.name, 80)}, ${0})
  `;
  return { ok: true as const };
}

export async function recordBoarding(userId: string, data: { schoolId: string; learnerId: string; routeId: string; kind: string; stopName: string }) {
  const sql = await getSql();
  const role = await roleAt(sql, userId, data.schoolId);
  if (role !== "school" && role !== "driver" && role !== "teacher") throw new Error("Only school staff can record boarding.");
  if (data.kind !== "board" && data.kind !== "drop") throw new Error("Choose board or drop.");
  const learner = await sql`select id from learners where id = ${data.learnerId} and school_id = ${data.schoolId}`;
  if (!learner[0]) throw new Error("That student is not on this campus.");
  await sql`
    insert into bus_boardings (id, school_id, learner_id, route_id, kind, stop_name, recorded_by)
    values (${crypto.randomUUID()}, ${data.schoolId}, ${data.learnerId}, ${data.routeId || null}, ${data.kind}, ${clean(data.stopName, 80)}, ${userId})
  `;
  return { ok: true as const };
}

export async function loanBook(userId: string, data: { schoolId: string; bookId: string; learnerId: string }) {
  const sql = await getSql();
  await office(sql, userId, data.schoolId);
  const book = await sql<{ copies: number }>`select copies from library_books where id = ${data.bookId} and school_id = ${data.schoolId}`;
  if (!book[0] || Number(book[0].copies) < 1) throw new Error("No copy is free.");
  const learner = await sql`select id from learners where id = ${data.learnerId} and school_id = ${data.schoolId}`;
  if (!learner[0]) throw new Error("That student is not on this campus.");
  await sql`update library_books set copies = copies - 1 where id = ${data.bookId} and school_id = ${data.schoolId}`;
  await sql`
    insert into library_loans (id, school_id, book_id, learner_id, due_on)
    values (${crypto.randomUUID()}, ${data.schoolId}, ${data.bookId}, ${data.learnerId}, current_date + 14)
  `;
  return { ok: true as const };
}

export async function returnBook(userId: string, data: { schoolId: string; loanId: string }) {
  const sql = await getSql();
  await office(sql, userId, data.schoolId);
  const loan = await sql<{ book_id: string }>`
    select book_id from library_loans where id = ${data.loanId} and school_id = ${data.schoolId} and returned_on is null
  `;
  if (!loan[0]) throw new Error("That loan is already closed.");
  await sql`update library_loans set returned_on = current_date where id = ${data.loanId}`;
  await sql`update library_books set copies = copies + 1 where id = ${String(loan[0].book_id)} and school_id = ${data.schoolId}`;
  return { ok: true as const };
}

export async function addCalendarItem(userId: string, data: { schoolId: string; title: string; day: string; kind: string }) {
  const sql = await getSql();
  await office(sql, userId, data.schoolId);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.day)) throw new Error("Pick a date.");
  const kind = ["event", "exam", "holiday"].includes(data.kind) ? data.kind : "event";
  await sql`
    insert into calendar_items (id, school_id, title, day, kind)
    values (${crypto.randomUUID()}, ${data.schoolId}, ${clean(data.title, 120)}, ${data.day}, ${kind})
  `;
  return { ok: true as const };
}

export async function markStaffDay(userId: string, data: { schoolId: string; staffId: string; status: string }) {
  const sql = await getSql();
  await office(sql, userId, data.schoolId);
  if (data.status !== "present" && data.status !== "absent") throw new Error("Choose present or absent.");
  const staff = await sql`select id from staff where id = ${data.staffId} and school_id = ${data.schoolId}`;
  if (!staff[0]) throw new Error("That staff member is not on this campus.");
  const existing = await sql`select id from staff_attendance where school_id = ${data.schoolId} and staff_id = ${data.staffId} and day = current_date`;
  if (existing[0]) {
    await sql`update staff_attendance set status = ${data.status} where id = ${String(existing[0].id)}`;
  } else {
    await sql`
      insert into staff_attendance (id, school_id, staff_id, day, status)
      values (${crypto.randomUUID()}, ${data.schoolId}, ${data.staffId}, current_date, ${data.status})
    `;
  }
  return { ok: true as const };
}

export async function addConcession(userId: string, data: { schoolId: string; learnerId: string; title: string; rupees: number }) {
  const sql = await getSql();
  await office(sql, userId, data.schoolId);
  const learner = await sql`select id from learners where id = ${data.learnerId} and school_id = ${data.schoolId}`;
  if (!learner[0]) throw new Error("That student is not on this campus.");
  const paise = Math.max(0, Math.min(1_000_000, data.rupees)) * 100;
  await sql`
    insert into fee_concessions (id, school_id, learner_id, title, amount_paise)
    values (${crypto.randomUUID()}, ${data.schoolId}, ${data.learnerId}, ${clean(data.title, 80)}, ${paise})
  `;
  return { ok: true as const };
}

export async function savePickup(userId: string, data: { schoolId: string; learnerId: string; pickupName: string; pickupPhone: string; note: string }) {
  const sql = await getSql();
  const role = await roleAt(sql, userId, data.schoolId);
  if (role !== "school" && role !== "parent") throw new Error("Only the office or the linked parent can set pickup.");
  const learner = await sql<Row>`select guardian_user_id from learners where id = ${data.learnerId} and school_id = ${data.schoolId}`;
  if (!learner[0]) throw new Error("That student is not on this campus.");
  if (role === "parent" && String(learner[0].guardian_user_id) !== userId) throw new Error("This is not your child.");
  const phone = data.pickupPhone.replace(/\D/g, "").slice(-10);
  await sql`
    insert into safety_contacts (learner_id, school_id, pickup_name, pickup_phone, note)
    values (${data.learnerId}, ${data.schoolId}, ${clean(data.pickupName, 80)}, ${phone}, ${clean(data.note, 160)})
    on conflict (learner_id) do update set pickup_name = ${clean(data.pickupName, 80)}, pickup_phone = ${phone}, note = ${clean(data.note, 160)}
  `;
  return { ok: true as const };
}

export async function fileIncident(userId: string, data: { schoolId: string; learnerId: string; kind: string; body: string }) {
  const sql = await getSql();
  const role = await roleAt(sql, userId, data.schoolId);
  if (!role) throw new Error("This campus is not open on this login.");
  const kind = ["bullying", "safety", "complaint", "suggestion"].includes(data.kind) ? data.kind : "complaint";
  const body = clean(data.body, 500);
  if (body.length < 4) throw new Error("Write what happened.");
  let learnerId: string | null = data.learnerId || null;
  if (role === "parent" || role === "student") {
    const column = role === "parent" ? "guardian_user_id" : "linked_user_id";
    const rows = await sql.query<Row>(`select id from learners where school_id = $1 and id = $2 and ${column} = $3`, [data.schoolId, data.learnerId, userId]);
    if (!rows[0]) throw new Error("This is not your child.");
    learnerId = String(rows[0].id);
  }
  await sql`
    insert into incidents (id, school_id, learner_id, kind, body, reported_by)
    values (${crypto.randomUUID()}, ${data.schoolId}, ${learnerId}, ${kind}, ${body}, ${userId})
  `;
  return { ok: true as const };
}

export async function closeIncident(userId: string, data: { schoolId: string; incidentId: string }) {
  const sql = await getSql();
  await office(sql, userId, data.schoolId);
  await sql`update incidents set status = ${"closed"} where id = ${data.incidentId} and school_id = ${data.schoolId}`;
  return { ok: true as const };
}

export async function familyCampus(userId: string) {
  const sql = await getSql();
  const profile = (await sql<Row>`select active_role, active_school_id, active_learner_id from profiles where user_id = ${userId}`)[0];
  const role = String(profile?.active_role || "");
  const schoolId = String(profile?.active_school_id || "");
  const learnerId = String(profile?.active_learner_id || "");
  if ((role !== "parent" && role !== "student") || !schoolId) throw new Error("Open the family desk first.");
  const column = role === "parent" ? "guardian_user_id" : "linked_user_id";
  const child = (await sql.query<Row>(`select id, name, class_label from learners where school_id = $1 and id = $2 and ${column} = $3`, [schoolId, learnerId, userId]))[0];
  if (!child) return { linked: false as const };
  const pickup = (await sql<Row>`select pickup_name, pickup_phone, note from safety_contacts where learner_id = ${String(child.id)}`)[0];
  const loans = await sql<Row>`
    select k.title, n.due_on from library_loans n join library_books k on k.id = n.book_id
    where n.learner_id = ${String(child.id)} and n.returned_on is null
  `;
  const boarding = (await sql<Row>`
    select kind, stop_name, created_at from bus_boardings where learner_id = ${String(child.id)} order by created_at desc limit 1
  `)[0];
  const calendar = await sql<Row>`
    select title, day, kind from calendar_items where school_id = ${schoolId} and day >= current_date order by day limit 8
  `;
  const marks = await sql<Row>`
    select a.title, a.subject, a.max_marks, s.marks from assessment_scores s
    join assessments a on a.id = s.assessment_id
    where s.learner_id = ${String(child.id)} and s.school_id = ${schoolId}
  `;
  return {
    linked: true as const,
    name: String(child.name),
    classLabel: String(child.class_label),
    pickupName: String(pickup?.pickup_name ?? ""),
    pickupPhone: String(pickup?.pickup_phone ?? ""),
    pickupNote: String(pickup?.note ?? ""),
    loans: loans.map((row) => ({ book: String(row.title), due: String(row.due_on).slice(0, 10) })),
    boarding: boarding ? { kind: String(boarding.kind), stop: String(boarding.stop_name), at: String(boarding.created_at) } : null,
    calendar: calendar.map((row) => ({ title: String(row.title), day: String(row.day).slice(0, 10), kind: String(row.kind) })),
    report: marks.map((row) => ({ title: String(row.title), subject: String(row.subject), marks: Number(row.marks ?? 0), max: Number(row.max_marks ?? 0) })),
  };
}

export async function meritList(userId: string, schoolId: string, classLabel: string) {
  const sql = await getSql();
  const role = await roleAt(sql, userId, schoolId);
  if (role !== "school" && role !== "teacher") throw new Error("Only this campus can see the merit list.");
  const rows = await sql<Row>`
    select l.name, round(avg(s.marks * 100.0 / nullif(a.max_marks, 0)))::int as pct
    from learners l
    left join assessment_scores s on s.learner_id = l.id and s.school_id = l.school_id
    left join assessments a on a.id = s.assessment_id
    where l.school_id = ${schoolId} and l.class_label = ${classLabel}
    group by l.id, l.name
    order by pct desc nulls last, l.name
    limit 30
  `;
  return rows.map((row, index) => ({ rank: index + 1, name: String(row.name), percent: row.pct == null ? null : Number(row.pct) }));
}
