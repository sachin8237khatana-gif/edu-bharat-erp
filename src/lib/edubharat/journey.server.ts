import "@tanstack/react-start/server-only";
import { getSql, type Sql } from "@/lib/db";
import { count, day, log, officeOf, text, type Row } from "./access.server";
import { birthDay } from "./entry";
import { noteEvent } from "./events";
import { CERTIFICATES, ENQUIRY_STATUS, FORM_STATUS, moneyYear, PAPER_KINDS, type CertificateFacts, type CertificateKind, type FormStatus, type PaperKind } from "./journey";
import { addChild } from "./numbers.server";
import { formatOrgCode, parseOrgCode } from "./org-code";
import { classSort, CLASS_ORDER } from "./power";
import { smallImage } from "./principal.server";

const uid = () => crypto.randomUUID();
const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const OPEN = ["new", "pending", "documents", "waiting"];
const indiaToday = async (sql: Sql) => (await sql<{ d: string }>`select (now() at time zone 'Asia/Kolkata')::date::text as d`)[0]!.d;

/* ---------- The public form ---------- */

async function rulesOf(sql: Sql, schoolId: string) {
  const row = (await sql<Row>`select *, open_on::text as opens, close_on::text as closes from admission_settings where school_id = ${schoolId}`)[0];
  const classes = String(row?.classes ?? CLASS_ORDER.join(",")).split(",").map((item) => item.trim()).filter(Boolean);
  return {
    openOn: row?.opens ? day(row.opens) : "", closeOn: row?.closes ? day(row.closes) : "", classes, seats: Number(row?.seats ?? 40), feeRupees: count(row?.fee_rupees),
    instructions: String(row?.instructions ?? ""), documents: String(row?.documents ?? "Photo, Birth certificate, Previous marksheet"),
  };
}
const stateOf = (rules: { openOn: string; closeOn: string }, today: string) => (rules.openOn && today < rules.openOn ? "soon" : rules.closeOn && today > rules.closeOn ? "closed" : "open") as "soon" | "closed" | "open";

async function liveSchool(sql: Sql, orgCode: string) {
  const code = parseOrgCode(orgCode);
  const row = code ? (await sql<Row>`select * from schools where org_code = ${code} and is_live = true and status <> ${"suspended"}`)[0] : undefined;
  if (!row) throw new Error("This school is not open on Edu Bharat.");
  return row;
}

/** What one school asks for, shown before the parent starts writing. */
export async function admissionInfo(orgCode: string) {
  const sql = await getSql();
  const school = await liveSchool(sql, orgCode);
  const rules = await rulesOf(sql, String(school.id));
  const taken = await sql<{ c: string; n: number }>`select applying_class as c, count(*)::int as n from admission_applications where school_id = ${String(school.id)} and status = ${"approved"} and created_at > now() - interval '300 days' group by applying_class`;
  return { ...rules, state: stateOf(rules, await indiaToday(sql)), full: rules.classes.filter((label) => (taken.find((row) => row.c === label)?.n ?? 0) >= rules.seats) };
}

export type FormInput = {
  orgCode: string; studentName: string; dob: string; gender: string; fatherName: string; motherName: string; phone: string; address: string; previousSchool: string; previousClass: string; applyingClass: string; documentNote: string;
  agreed: boolean; papers: { kind: string; image: string }[];
};

/** One child, one school. A second school can be chosen only after the first form is taken back or refused. */
export async function submitAdmission(input: FormInput) {
  const phone = input.phone.replace(/\D/g, "").slice(-10);
  if (input.studentName.trim().length < 2) throw new Error("Enter the student's name.");
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error("Enter a 10-digit mobile number.");
  const dob = birthDay(input.dob);
  if (!dob || dob > new Date().toISOString().slice(0, 10)) throw new Error("Enter the date of birth.");
  if (!input.agreed) throw new Error("Tick the box to let the school keep these details.");
  const papers = input.papers.filter((paper): paper is { kind: PaperKind; image: string } => paper.kind in PAPER_KINDS).slice(0, 4).map((paper) => ({ kind: paper.kind, image: smallImage(paper.image, 520_000) }));
  const sql = await getSql();
  const school = await liveSchool(sql, input.orgCode);
  const schoolId = String(school.id);
  const rules = await rulesOf(sql, schoolId);
  const state = stateOf(rules, await indiaToday(sql));
  if (state === "soon") throw new Error("Admissions at this school have not started.");
  if (state === "closed") throw new Error("Admissions at this school are closed.");
  const label = rules.classes.find((item) => item.toLowerCase() === input.applyingClass.trim().toLowerCase());
  if (!label) throw new Error("This school is not taking that class.");
  const recent = count((await sql<{ n: number }>`select count(*)::int as n from admission_applications where phone = ${phone} and created_at > now() - interval '1 day'`)[0]?.n);
  if (recent >= 5) throw new Error("One mobile number can send at most 5 forms a day.");
  const old = (await sql.query<Row>(
    `select a.number, a.school_id, coalesce(nullif(s.app_display_name, ''), s.name) as school from admission_applications a join schools s on s.id = a.school_id
     where a.phone = $1 and a.dob = $2::date and lower(regexp_replace(a.student_name, '\\s+', ' ', 'g')) = $3 and a.status = any(string_to_array($4, ',')) limit 1`,
    [phone, dob, input.studentName.trim().replace(/\s+/g, " ").toLowerCase(), OPEN.join(",")],
  ))[0];
  if (old) throw new Error(`This child's form is already with ${old.school}, number ${old.number}. Take it back before choosing another school.`);
  const taken = count((await sql<{ n: number }>`select count(*)::int as n from admission_applications where school_id = ${schoolId} and applying_class = ${label} and status = ${"approved"} and created_at > now() - interval '300 days'`)[0]?.n);
  const status: FormStatus = taken >= rules.seats ? "waiting" : "new";
  let number = "";
  for (let turn = 0; turn < 8 && !number; turn += 1) {
    const next = `ADM${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
    if (!(await sql`select id from admission_applications where number = ${next}`)[0]) number = next;
  }
  if (!number) throw new Error("Could not issue an application number. Try again.");
  const id = uid();
  await sql`
    insert into admission_applications (id, school_id, number, status, student_name, dob, gender, father_name, mother_name, phone, address, previous_school, previous_class, applying_class, document_note)
    values (${id}, ${schoolId}, ${number}, ${status}, ${text(input.studentName, 80)}, ${dob}, ${text(input.gender, 20)}, ${text(input.fatherName, 80)}, ${text(input.motherName, 80)}, ${phone}, ${text(input.address, 240)},
      ${text(input.previousSchool, 120)}, ${text(input.previousClass, 20)}, ${label}, ${text(input.documentNote, 400)})
  `;
  for (const paper of papers) await sql`insert into admission_papers (id, application_id, school_id, kind, image) values (${uid()}, ${id}, ${schoolId}, ${paper.kind}, ${paper.image})`;
  return { number, status, school: String(school.app_display_name || school.name) };
}

async function mine(sql: Sql, number: string, phone: string) {
  const row = (await sql<Row>`
    select a.id, a.number, a.status, a.reply, a.student_name, a.applying_class, a.learner_id, coalesce(nullif(s.app_display_name, ''), s.name) as school, s.org_code, s.phone as school_phone
    from admission_applications a join schools s on s.id = a.school_id where a.number = ${number.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 16)} and a.phone = ${phone.replace(/\D/g, "").slice(-10)}
  `)[0];
  if (!row) throw new Error("No application matches that number and mobile.");
  return row;
}

export async function trackAdmission(number: string, phone: string) {
  const sql = await getSql();
  const row = await mine(sql, number, phone);
  const child = row.learner_id ? (await sql<Row>`select g.admission_no from learners l join learner_gov g on g.learner_id = l.id where l.id = ${String(row.learner_id)}`)[0] : undefined;
  return {
    number: String(row.number), status: String(row.status), reply: String(row.reply ?? ""), studentName: String(row.student_name), applyingClass: String(row.applying_class), school: String(row.school),
    org: formatOrgCode(String(row.org_code ?? "")), schoolPhone: String(row.school_phone ?? ""), register: String(child?.admission_no ?? ""),
  };
}

export async function withdrawAdmission(number: string, phone: string) {
  const sql = await getSql();
  const row = await mine(sql, number, phone);
  if (!OPEN.includes(String(row.status))) throw new Error("The school has already decided on this form.");
  await sql`update admission_applications set status = ${"withdrawn"} where id = ${String(row.id)}`;
  await sql`delete from admission_papers where application_id = ${String(row.id)}`;
  return { ok: true as const };
}

/* ---------- The office: forms ---------- */

export async function admissionDesk(userId: string, schoolId: string) {
  const { sql, school } = await officeOf(userId, schoolId);
  const rules = await rulesOf(sql, schoolId);
  const [forms, enquiries] = await Promise.all([
    sql<Row>`
      select a.*, a.dob::text as born, a.created_at::date::text as at, l.section, g.admission_no,
        (select coalesce(json_agg(json_build_object('id', p.id, 'kind', p.kind) order by p.created_at), '[]') from admission_papers p where p.application_id = a.id) as papers
      from admission_applications a left join learners l on l.id = a.learner_id left join learner_gov g on g.learner_id = a.learner_id where a.school_id = ${schoolId} and a.status <> ${"withdrawn"} order by a.created_at desc limit 200
    `,
    sql<Row>`select *, follow_on::text as follow, created_at::date::text as at from enquiries where school_id = ${schoolId} order by (status in ('form', 'lost')), follow_on nulls last, created_at desc limit 200`,
  ]);
  const sums = (await sql<Row>`
    select (select count(*)::int from enquiries where school_id = ${schoolId} and created_at > now() - interval '365 days') as asked,
      (select count(*)::int from admission_applications where school_id = ${schoolId} and status <> 'withdrawn' and created_at > now() - interval '365 days') as forms,
      (select count(*)::int from admission_applications where school_id = ${schoolId} and status = 'approved' and created_at > now() - interval '365 days') as admitted
  `)[0]!;
  return {
    today: await indiaToday(sql), org: formatOrgCode(String(school.org_code ?? "")),
    settings: { ...rules, classes: rules.classes.join(",") },
    sums: { asked: count(sums.asked), forms: count(sums.forms), admitted: count(sums.admitted) },
    forms: forms.map((row) => ({
      id: String(row.id), number: String(row.number), status: String(row.status), name: String(row.student_name), dob: row.born ? day(row.born) : "", gender: String(row.gender ?? ""), father: String(row.father_name ?? ""), mother: String(row.mother_name ?? ""), phone: String(row.phone),
      address: String(row.address ?? ""), oldSchool: String(row.previous_school ?? ""), oldClass: String(row.previous_class ?? ""), classLabel: String(row.applying_class), note: String(row.document_note ?? ""), reply: String(row.reply ?? ""), at: day(row.at), learnerId: String(row.learner_id ?? ""),
      register: String(row.admission_no ?? ""), papers: (row.papers as { id: string; kind: string }[]) ?? [],
    })),
    enquiries: enquiries.map((row) => ({
      id: String(row.id), child: String(row.child_name), parent: String(row.parent_name), phone: String(row.phone), classLabel: String(row.class_label), source: String(row.source), note: String(row.note), status: String(row.status), follow: row.follow ? day(row.follow) : "", at: day(row.at),
    })),
  };
}

export async function admissionPaper(userId: string, input: { schoolId: string; id: string }) {
  const { sql } = await officeOf(userId, input.schoolId);
  const row = (await sql<{ image: string }>`select image from admission_papers where id = ${input.id} and school_id = ${input.schoolId}`)[0];
  if (!row) throw new Error("That paper was removed.");
  return { image: row.image };
}

export async function saveAdmissionSettings(userId: string, input: { schoolId: string; openOn: string; closeOn: string; classes: string; seats: number; feeRupees: number; instructions: string; documents: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const [opens, closes] = [isDay(input.openOn) ? input.openOn : null, isDay(input.closeOn) ? input.closeOn : null];
  if (opens && closes && closes < opens) throw new Error("The last date is before the first date.");
  const classes = input.classes.split(",").map((item) => item.trim()).filter((item) => CLASS_ORDER.includes(item)).sort(classSort).join(",");
  if (!classes) throw new Error("Choose at least one class.");
  await sql`
    insert into admission_settings (school_id, open_on, close_on, classes, seats, fee_rupees, instructions, documents)
    values (${input.schoolId}, ${opens}, ${closes}, ${classes}, ${Math.max(0, Math.min(5000, Math.round(input.seats)))}, ${Math.max(0, Math.min(1_000_000, Math.round(input.feeRupees)))}, ${text(input.instructions, 500)}, ${text(input.documents, 300)})
    on conflict (school_id) do update set open_on = excluded.open_on, close_on = excluded.close_on, classes = excluded.classes, seats = excluded.seats, fee_rupees = excluded.fee_rupees, instructions = excluded.instructions, documents = excluded.documents
  `;
  return { ok: true as const };
}

/** Yes makes the child's whole record at once: the list, the register number, the photo, the papers and the admission fee. */
export async function decideAdmission(userId: string, input: { schoolId: string; id: string; status: string; section: string; reply: string }) {
  if (!FORM_STATUS.includes(input.status as FormStatus) || input.status === "withdrawn") throw new Error("That status is not valid.");
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const form = (await sql<Row>`select *, dob::text as born from admission_applications where id = ${input.id} and school_id = ${input.schoolId}`)[0];
  if (!form) throw new Error("Application not found on this campus.");
  if (form.status === "withdrawn") throw new Error("The parent took this form back.");
  let learnerId = String(form.learner_id ?? "");
  if (learnerId && input.status !== "approved") throw new Error("This child is already in the school. Give a transfer certificate instead.");
  if (input.status === "approved" && !learnerId) {
    learnerId = await addChild(sql, school, {
      name: String(form.student_name), classLabel: String(form.applying_class), section: text(input.section, 4).toUpperCase() || "A", father: String(form.father_name ?? ""), mother: String(form.mother_name ?? ""), phone: String(form.phone), dob: form.born ? day(form.born) : "",
      gender: String(form.gender ?? ""), address: String(form.address ?? ""), previousSchool: String(form.previous_school ?? ""), admittedOn: await indiaToday(sql),
    });
    // Two taps at once: the second one finds the child already made and takes its own copy back.
    const won = await sql`update admission_applications set learner_id = ${learnerId} where id = ${input.id} and learner_id is null returning id`;
    if (!won[0]) { await sql`delete from learners where id = ${learnerId}`; throw new Error("This form was already approved."); }
    for (const paper of await sql<{ kind: string; image: string }>`select kind, image from admission_papers where application_id = ${input.id}`) {
      if (paper.kind === "photo" && paper.image.length < 90_000) await sql`insert into learner_photos (learner_id, school_id, image) values (${learnerId}, ${input.schoolId}, ${paper.image}) on conflict (learner_id) do nothing`;
      await sql`
        insert into student_documents (id, school_id, learner_id, uploaded_by, category, file_key, file_name, mime_type, size_bytes, status, file_data)
        values (${uid()}, ${input.schoolId}, ${learnerId}, ${userId}, ${paper.kind}, ${uid()}, ${`${paper.kind}.jpg`}, ${"image/jpeg"}, ${Math.round(paper.image.length * 0.75)}, ${"pending"}, ${paper.image})
      `;
    }
    await sql`delete from admission_papers where application_id = ${input.id}`;
    const { feeRupees } = await rulesOf(sql, input.schoolId);
    if (feeRupees > 0) await sql`insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status) values (${uid()}, ${input.schoolId}, ${String(school.owner_user_id)}, ${learnerId}, ${"Admission fee"}, ${feeRupees * 100}, ${"pending"})`;
    await noteEvent(sql, { schoolId: input.schoolId, actorUserId: userId, entityType: "admission", entityId: learnerId, learnerId, classLabel: String(form.applying_class), audience: "office", summary: `Admission approved: ${String(form.student_name)}` });
  }
  await sql`update admission_applications set status = ${input.status}, reply = ${text(input.reply, 300)} where id = ${input.id} and school_id = ${input.schoolId}`;
  await log(sql, userId, input.schoolId, "admission.decide", `${form.number}: ${input.status}`);
  return { ok: true as const, learnerId };
}

/* ---------- The office: people who asked ---------- */

export async function saveEnquiry(userId: string, input: { schoolId: string; id: string; child: string; parent: string; phone: string; classLabel: string; source: string; note: string; status: string; follow: string }) {
  const { sql } = await officeOf(userId, input.schoolId, { write: true });
  const child = text(input.child, 80);
  if (child.length < 2) throw new Error("Write the child's name.");
  const phone = input.phone.replace(/\D/g, "").slice(-10);
  if (phone.length !== 10) throw new Error("The mobile number needs 10 digits.");
  const status = ENQUIRY_STATUS.includes(input.status as (typeof ENQUIRY_STATUS)[number]) ? input.status : "new";
  const follow = isDay(input.follow) ? input.follow : null;
  const id = input.id || uid();
  await sql`
    insert into enquiries (id, school_id, child_name, parent_name, phone, class_label, source, note, status, follow_on, created_by)
    values (${id}, ${input.schoolId}, ${child}, ${text(input.parent, 80)}, ${phone}, ${text(input.classLabel, 20)}, ${text(input.source, 40)}, ${text(input.note, 400)}, ${status}, ${follow}, ${userId})
    on conflict (id) do update set child_name = excluded.child_name, parent_name = excluded.parent_name, phone = excluded.phone, class_label = excluded.class_label, source = excluded.source, note = excluded.note, status = excluded.status,
      follow_on = excluded.follow_on, updated_at = now() where enquiries.school_id = ${input.schoolId}
  `;
  return { ok: true as const };
}

/* ---------- Certificates, and the day a child leaves ---------- */

export async function certificateDesk(userId: string, schoolId: string) {
  const { sql, school } = await officeOf(userId, schoolId);
  const logo = String(school.logo_url ?? "");
  const [made, left] = await Promise.all([
    sql<Row>`select c.id, c.kind, c.number, c.facts, c.issued_on::text as at, l.name, l.class_label from certificates c join learners_all l on l.id = c.learner_id where c.school_id = ${schoolId} order by c.issued_on desc, c.number desc limit 100`,
    sql<Row>`
      select l.id, l.name, l.class_label, l.section, l.guardian_phone, l.left_on::text as at, l.left_reason, g.admission_no from learners_all l left join learner_gov g on g.learner_id = l.id
      where l.school_id = ${schoolId} and l.left_on is not null order by l.left_on desc, l.name limit 300
    `,
  ]);
  return {
    logo: logo.startsWith("https://") || logo.startsWith("data:image/") ? logo : "",
    made: made.map((row) => ({ id: String(row.id), kind: String(row.kind), number: String(row.number ?? ""), at: day(row.at), name: String(row.name), classLabel: String(row.class_label), facts: row.facts ? (JSON.parse(String(row.facts)) as CertificateFacts) : null })),
    left: left.map((row) => ({ id: String(row.id), name: String(row.name), classLabel: `${row.class_label} ${row.section ?? ""}`.trim(), phone: String(row.guardian_phone ?? ""), at: day(row.at), reason: String(row.left_reason ?? ""), register: String(row.admission_no ?? "") })),
  };
}

async function factsOf(sql: Sql, school: Row, learnerId: string, kind: CertificateKind): Promise<{ facts: CertificateFacts; duePaise: number; missing: string[] }> {
  const schoolId = String(school.id);
  const row = (await sql<Row>`select l.*, g.admission_no, g.admission_date::text as admitted, g.social_category from learners l left join learner_gov g on g.learner_id = l.id where l.id = ${learnerId} and l.school_id = ${schoolId}`)[0];
  if (!row) throw new Error("Student not found.");
  const today = await indiaToday(sql);
  const [from, to] = moneyYear(today);
  const [seenFound, moneyFound, [site]] = await Promise.all([
    sql<Row>`select count(*)::int as marked, count(*) filter (where status <> 'absent')::int as here from attendance_marks where learner_id = ${learnerId} and school_id = ${schoolId} and day > current_date - 365`,
    sql.query<Row>("select coalesce(sum(amount_paise) filter (where status <> 'paid'), 0)::bigint as due, coalesce(sum(amount_paise) filter (where status = 'paid' and paid_on between $3::date and $4::date), 0)::bigint as paid from fee_invoices where learner_id = $1 and school_id = $2", [learnerId, schoolId, from, to]),
    sql<{ body: string }>`select body from school_sites where school_id = ${schoolId}`,
  ]);
  const seen = seenFound[0]!;
  const money = moneyFound[0]!;
  const address = site ? String((JSON.parse(site.body) as { address?: string }).address ?? "") : "";
  const facts: CertificateFacts = {
    number: "", on: today, school: String(school.name), address: address || [school.city || school.district, school.state_name].filter(Boolean).join(", "), board: String(school.board_id ?? "").toUpperCase(), affiliation: String(school.affiliation ?? ""), udise: String(school.udise_code ?? ""),
    year: String(school.academic_year ?? ""), name: String(row.name), father: String(row.guardian_name ?? ""), mother: String(row.mother_name ?? ""), dob: birthDay(row.dob), admissionNo: String(row.admission_no ?? ""), admittedOn: row.admitted ? day(row.admitted) : "",
    classLabel: String(row.class_label), section: String(row.section ?? ""), rollNo: String(row.roll_no ?? ""), category: String(row.social_category ?? ""), came: count(seen.here), marked: count(seen.marked), paidPaise: count(money.paid), paidFrom: from, paidTo: to,
    leavingOn: kind === "tc" ? today : "", reason: "", conduct: "", result: "", purpose: "",
  };
  const missing = [!facts.dob && "date of birth", !facts.mother && "mother's name", kind === "tc" && !facts.admittedOn && "admission date"].filter((item): item is string => Boolean(item));
  return { facts, duePaise: count(money.due), missing };
}

export async function certificateDraft(userId: string, input: { schoolId: string; learnerId: string; kind: CertificateKind }) {
  const { sql, school } = await officeOf(userId, input.schoolId);
  return factsOf(sql, school, input.learnerId, input.kind);
}

export async function giveCertificate(userId: string, input: { schoolId: string; learnerId: string; kind: CertificateKind; reason: string; conduct: string; result: string; purpose: string; leavingOn: string; anyway: boolean }) {
  if (!CERTIFICATES.includes(input.kind)) throw new Error("Choose a certificate.");
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const { facts, duePaise } = await factsOf(sql, school, input.learnerId, input.kind);
  if (input.kind === "tc") {
    if (!text(input.reason, 120)) throw new Error("Write why the child is leaving.");
    if (duePaise > 0 && !input.anyway) throw new Error("Fees are still due. Take them first, or tick that the certificate is given anyway.");
    if (isDay(input.leavingOn) && input.leavingOn <= facts.on) facts.leavingOn = input.leavingOn;
  }
  if (input.kind === "fee" && !facts.paidPaise) throw new Error("No fee is marked paid in this money year.");
  Object.assign(facts, { reason: text(input.reason, 120), conduct: text(input.conduct, 60), result: text(input.result, 120), purpose: text(input.purpose, 120) });
  const year = facts.on.slice(0, 4);
  const last = count((await sql.query<{ n: number }>("select coalesce(max(split_part(number, '/', 3)::int), 0)::int as n from certificates where school_id = $1 and kind = $2 and number ~ ('^[A-Z]+/' || $3 || '/[0-9]+$')", [input.schoolId, input.kind, year]))[0]?.n);
  facts.number = `${{ tc: "TC", bonafide: "BON", character: "CC", fee: "FEE" }[input.kind]}/${year}/${String(last + 1).padStart(3, "0")}`;
  const id = uid();
  await sql`
    insert into certificates (id, school_id, owner_user_id, learner_id, kind, body, issued_on, number, facts)
    values (${id}, ${input.schoolId}, ${String(school.owner_user_id)}, ${input.learnerId}, ${input.kind}, ${`${facts.number}: ${facts.name}, class ${facts.classLabel}`}, ${facts.on}, ${facts.number}, ${JSON.stringify(facts)})
  `;
  if (input.kind === "tc") {
    await sql`update learners_all set left_on = ${facts.leavingOn}, left_reason = ${facts.reason} where id = ${input.learnerId} and school_id = ${input.schoolId} and left_on is null`;
    await sql`delete from hostel_beds where learner_id = ${input.learnerId}`;
    await sql`delete from batch_members where learner_id = ${input.learnerId}`;
  }
  await log(sql, userId, input.schoolId, "certificate.give", `${facts.number} ${facts.name}`);
  return { id, facts };
}

/** A child who came back, or a certificate made for the wrong child. The old class, marks and fees are as they were. */
export async function bringBack(userId: string, input: { schoolId: string; learnerId: string }) {
  const { sql, school } = await officeOf(userId, input.schoolId, { write: true });
  const n = count((await sql<{ n: number }>`select count(*)::int as n from learners where school_id = ${input.schoolId}`)[0]?.n);
  if (n >= count(school.student_cap)) throw new Error("This plan's student limit is full");
  const row = (await sql<{ name: string }>`update learners_all set left_on = null, left_reason = '' where id = ${input.learnerId} and school_id = ${input.schoolId} and left_on is not null returning name`)[0];
  if (!row) throw new Error("This child is not in the list of those who left.");
  await log(sql, userId, input.schoolId, "learner.back", row.name);
  return { ok: true as const };
}
