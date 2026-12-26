import "@tanstack/react-start/server-only";
import type { Sql } from "@/lib/db";
import { birthDay } from "./entry";

/** Gives a register number to every child who has none, going on from the highest one in the school. Children who left keep theirs. */
export async function giveNumbers(sql: Sql, schoolId: string, only?: string[]): Promise<number> {
  const made = await sql.query(
    `with top as (select coalesce(max(g.admission_no::bigint), 1000) as n from learner_gov g where g.school_id = $1 and g.admission_no ~ '^[0-9]{1,8}$'),
      kids as (select l.id, row_number() over (order by l.class_label, l.section, l.name, l.id) as at from learners l left join learner_gov g on g.learner_id = l.id
        where l.school_id = $1 and coalesce(g.admission_no, '') = '' and ($2::jsonb is null or l.id in (select jsonb_array_elements_text($2::jsonb))))
     insert into learner_gov (learner_id, school_id, admission_no) select kids.id, $1, (top.n + kids.at)::text from kids, top
     on conflict (learner_id) do update set admission_no = excluded.admission_no where learner_gov.admission_no = '' returning learner_id`,
    [schoolId, only ? JSON.stringify(only) : null],
  );
  return made.length;
}

export type NewChild = {
  name: string; classLabel: string; section?: string; rollNo?: string; father?: string; mother?: string; phone?: string; dob?: string; gender?: string; address?: string;
  previousSchool?: string; admissionNo?: string; admittedOn?: string;
};

/** Every way into the school ends here: the admission form, a typed name, a file, a scanned register. The child gets a register number the same moment. */
export async function addChild(sql: Sql, school: Record<string, unknown>, child: NewChild): Promise<string> {
  const schoolId = String(school.id);
  const label = child.classLabel.trim() || "1";
  const section = child.section?.trim() || "A";
  const now = (await sql<{ all: number; roll: number }>`
    select count(*)::int as all, coalesce(max(case when class_label = ${label} and section = ${section} and roll_no ~ '^[0-9]{1,4}$' then roll_no::int end), 0)::int as roll from learners where school_id = ${schoolId}
  `)[0]!;
  if (Number(now.all) >= Number(school.student_cap ?? 0)) throw new Error("This plan's student limit is full");
  const number = child.admissionNo?.trim().slice(0, 30) ?? "";
  if (number) {
    const taken = await sql<{ name: string }>`select l.name from learner_gov g join learners_all l on l.id = g.learner_id where g.school_id = ${schoolId} and replace(upper(g.admission_no), ' ', '') = ${number.toUpperCase().replace(/\s/g, "")} limit 1`;
    if (taken[0]) throw new Error(`Register number ${number} is already with ${taken[0].name}.`);
  }
  const id = crypto.randomUUID();
  await sql`
    insert into learners (id, school_id, owner_user_id, name, class_label, section, roll_no, guardian_name, guardian_phone, board_id, stream, consent_on, sample, dob, gender, address, mother_name, previous_school)
    values (${id}, ${schoolId}, ${String(school.owner_user_id)}, ${child.name.trim().slice(0, 80)}, ${label}, ${section}, ${child.rollNo?.trim() || String(Number(now.roll) + 1)}, ${child.father?.trim() || child.mother?.trim() || "Guardian"},
      ${child.phone ?? ""}, ${String(school.board_id)}, ${null}, current_date, ${false}, ${birthDay(child.dob) || child.dob || ""}, ${child.gender ?? ""}, ${child.address ?? ""}, ${child.mother ?? ""}, ${child.previousSchool ?? ""})
  `;
  await sql`insert into learner_gov (learner_id, school_id, admission_no, admission_date) values (${id}, ${schoolId}, ${number}, ${birthDay(child.admittedOn) || null}) on conflict (learner_id) do nothing`;
  if (!number) await giveNumbers(sql, schoolId, [id]);
  return id;
}
