import type { Sql } from "@/lib/db";
import { assignOrg } from "./identity-api";

function plusDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function seedSampleCampus(sql: Sql, userId: string) {
  const schoolId = crypto.randomUUID();
  const learnerIds: Record<string, string> = {};
  await sql`
    insert into schools (
      id, owner_user_id, name, branch_name, district, state_name, board_id, medium,
      academic_year, plan_id, status, student_cap, founding, sample, phone, hostel_enabled, trial_ends_on
    ) values (
      ${schoolId}, ${userId}, ${"Kalyan Vidya Mandir"}, ${"Main campus"}, ${"Dausa"}, ${"Rajasthan"},
      ${"rbse"}, ${"Hindi"}, ${"2026-27"}, ${"starter"}, ${"founding"}, ${200}, ${true}, ${true},
      ${""}, ${false}, ${plusDays(365)}
    )
  `;
  await assignOrg(sql, schoolId, "Kalyan Vidya Mandir");
  await sql`update schools set is_live = ${true}, city = ${"Dausa"} where id = ${schoolId}`;

  const kids: [string, string, string, string, string, string, string | null][] = [
    ["Mira Choudhary", "UKG", "A", "12", "Smt. Anita Choudhary", "9000000012", null],
    ["Aanya Sharma", "5", "A", "7", "Shri Rakesh Sharma", "9000000007", null],
    ["Rehan Meena", "8", "B", "19", "Smt. Priya Meena", "9000000019", null],
    ["Kavya Saini", "10", "A", "4", "Shri Mohan Saini", "9000000004", null],
    ["Arjun Gurjar", "12", "A", "11", "Smt. Lali Gurjar", "9000000011", "science"],
  ];
  for (const [name, classLabel, section, roll, guardian, phone, stream] of kids) {
    const id = crypto.randomUUID();
    learnerIds[name] = id;
    const linked = name === "Aanya Sharma" ? userId : null;
    await sql`
      insert into learners (
        id, school_id, owner_user_id, name, class_label, section, roll_no, guardian_name,
        guardian_phone, board_id, stream, consent_on, sample, guardian_user_id, linked_user_id
      ) values (
        ${id}, ${schoolId}, ${userId}, ${name}, ${classLabel}, ${section}, ${roll}, ${guardian},
        ${phone}, ${"rbse"}, ${stream}, ${"2026-06-01"}, ${true}, ${linked}, ${linked}
      )
    `;
    await sql`
      insert into attendance_marks (id, school_id, owner_user_id, learner_id, day, status)
      values (
        ${crypto.randomUUID()}, ${schoolId}, ${userId}, ${id}, current_date,
        ${name === "Rehan Meena" ? "absent" : name === "Mira Choudhary" ? "late" : "present"}
      )
    `;
  }

  const neha = crypto.randomUUID();
  const imran = crypto.randomUUID();
  await sql`
    insert into staff (id, school_id, owner_user_id, name, role_title, subjects, assigned_classes)
    values
      (${neha}, ${schoolId}, ${userId}, ${"Neha Verma"}, ${"Teacher"}, ${"Mathematics"}, ${"*"}),
      (${imran}, ${schoolId}, ${userId}, ${"Imran Khan"}, ${"Teacher"}, ${"Science"}, ${"8,10,12"}),
      (${crypto.randomUUID()}, ${schoolId}, ${userId}, ${"Suman Yadav"}, ${"Principal"}, ${"Campus"}, ${"*"})
  `;

  await sql`
    insert into homework (id, school_id, owner_user_id, title, subject, class_label, due_on, instructions)
    values
      (
        ${crypto.randomUUID()}, ${schoolId}, ${userId}, ${"Equal parts of a roti"}, ${"Mathematics"},
        ${"5"}, ${plusDays(2)}, ${"Draw a roti cut into 2 equal parts and another into 4. Shade 1/2 and 2/4. Write one sentence on why they match."}
      ),
      (
        ${crypto.randomUUID()}, ${schoolId}, ${userId}, ${"Name the life processes"}, ${"Science"},
        ${"10"}, ${plusDays(4)}, ${"List nutrition, respiration, transport and excretion. Add one example for each from your notes. Do not copy a textbook page."}
      )
  `;

  await sql`
    insert into fee_invoices (
      id, school_id, owner_user_id, learner_id, title, amount_paise, status, method, reference_no, receipt_no, paid_on
    ) values (
      ${crypto.randomUUID()}, ${schoolId}, ${userId}, ${learnerIds["Kavya Saini"]}, ${"December activity fee"},
      ${150000}, ${"pending"}, ${null}, ${null}, ${null}, ${null}
    )
  `;
  await sql`
    insert into fee_invoices (
      id, school_id, owner_user_id, learner_id, title, amount_paise, status, method, reference_no, receipt_no, paid_on
    ) values (
      ${crypto.randomUUID()}, ${schoolId}, ${userId}, ${learnerIds["Aanya Sharma"]}, ${"December activity fee"},
      ${80000}, ${"paid"}, ${"cash"}, ${"desk"}, ${"R-SAMPLE-5"}, current_date
    )
  `;

  const examId = crypto.randomUUID();
  await sql`
    insert into assessments (id, school_id, owner_user_id, title, subject, class_label, kind, max_marks)
    values (${examId}, ${schoolId}, ${userId}, ${"Weekly algebra check"}, ${"Mathematics"}, ${"8"}, ${"weekly"}, ${20})
  `;
  await sql`
    insert into assessment_scores (id, assessment_id, learner_id, school_id, owner_user_id, marks)
    values (${crypto.randomUUID()}, ${examId}, ${learnerIds["Rehan Meena"]}, ${schoolId}, ${userId}, ${14})
  `;

  await sql`
    insert into notices (id, school_id, owner_user_id, title, body, audience, urgent)
    values (
      ${crypto.randomUUID()}, ${schoolId}, ${userId}, ${"Parent meeting"},
      ${"Friday, 4:30 pm, in the main classroom. This is a campus notice for the sample school, not a government circular."},
      ${"parents"}, ${false}
    )
  `;

  await sql`
    insert into school_events (id, school_id, owner_user_id, title, day, place)
    values (
      ${crypto.randomUUID()}, ${schoolId}, ${userId},
      ${"Campus revision window (set by the school, not an official board date)"},
      ${"2027-02-15"}, ${"Hall"}
    )
  `;

  const books = ["Local stories for UKG", "Fraction practice sheets", "Science revision notes"];
  for (const title of books) {
    await sql`
      insert into library_books (id, school_id, owner_user_id, title, copies, issued_to)
      values (${crypto.randomUUID()}, ${schoolId}, ${userId}, ${title}, ${2}, ${null})
    `;
  }
  await sql`
    insert into bus_routes (id, school_id, owner_user_id, name, stops, vehicle)
    values (${crypto.randomUUID()}, ${schoolId}, ${userId}, ${"Town route"}, ${"Collectorate, Bazaar, School"}, ${"Bus 2"})
  `;
  await sql`
    insert into inventory_items (id, school_id, owner_user_id, name, qty, unit, reorder_at)
    values (${crypto.randomUUID()}, ${schoolId}, ${userId}, ${"Chalk"}, ${4}, ${"boxes"}, ${10})
  `;
  await sql`
    insert into expenses (id, school_id, owner_user_id, category, amount_paise, note, spent_on)
    values (${crypto.randomUUID()}, ${schoolId}, ${userId}, ${"Electricity"}, ${240000}, ${"November bill"}, ${"2026-11-28"})
  `;
  await sql`
    insert into leave_requests (id, school_id, owner_user_id, staff_id, from_day, to_day, reason, status)
    values (
      ${crypto.randomUUID()}, ${schoolId}, ${userId}, ${neha}, ${plusDays(1)}, ${plusDays(2)},
      ${"Family function"}, ${"pending"}
    )
  `;
  await sql`
    insert into salary_slips (id, school_id, owner_user_id, staff_id, month_label, amount_paise, status)
    values (${crypto.randomUUID()}, ${schoolId}, ${userId}, ${imran}, ${"Dec 2026"}, ${3500000}, ${"draft"})
  `;

  const periods: [string, number, string, string][] = [
    ["UKG", 1, "Rhymes", "Class teacher"],
    ["UKG", 2, "Numbers", "Class teacher"],
    ["5", 1, "Mathematics", "Neha Verma"],
    ["5", 2, "EVS", "Class teacher"],
    ["8", 1, "Mathematics", "Neha Verma"],
    ["8", 2, "Science", "Imran Khan"],
    ["10", 1, "Mathematics", "Neha Verma"],
    ["10", 2, "Science", "Imran Khan"],
    ["12", 1, "Physics", "Imran Khan"],
    ["12", 2, "Mathematics", "Neha Verma"],
  ];
  for (const [classLabel, periodNo, subject, teacher] of periods) {
    await sql`
      insert into timetable_slots (id, school_id, owner_user_id, class_label, period_no, subject, teacher_name)
      values (${crypto.randomUUID()}, ${schoolId}, ${userId}, ${classLabel}, ${periodNo}, ${subject}, ${teacher})
    `;
  }

  for (const name of ["Aanya Sharma", "Kavya Saini"]) {
    await sql`
      insert into planner_tasks (id, user_id, learner_id, school_id, title, day_label, done)
      values (
        ${crypto.randomUUID()}, ${userId}, ${learnerIds[name]}, ${schoolId},
        ${"Revise today's lesson for 20 minutes"}, ${"Today"}, ${false}
      )
    `;
  }

  await sql`
    insert into audit_logs (id, user_id, school_id, action, detail)
    values (
      ${crypto.randomUUID()}, ${userId}, ${schoolId}, ${"campus.seeded"},
      ${"Sample campus created for the walkthrough. It is not a live government enrolment."}
    )
  `;

  return { schoolId, learnerId: learnerIds["Aanya Sharma"] ?? null };
}
