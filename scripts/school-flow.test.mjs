import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

async function schoolDb() {
  const pg = new PGlite();
  await pg.waitReady;
  const files = (await readdir("migrations")).filter((name) => name.endsWith(".sql")).sort();
  for (const name of files) await pg.exec(await readFile(`migrations/${name}`, "utf8"));
  await pg.query(
    `insert into schools (id, owner_user_id, name, branch_name, district, state_name, board_id, medium, academic_year, plan_id, status, student_cap)
     values ('sch', 'owner', 'Test Public School', 'Main', 'Dausa', 'Rajasthan', 'rbse', 'Hindi', '2026', 'plan', 'live', 1000)`,
  );
  await pg.query(`insert into memberships (id, user_id, school_id, role) values ('m1', 'owner', 'sch', 'school')`);
  await pg.query(
    `insert into staff (id, school_id, owner_user_id, name, role_title, subjects, assigned_classes, user_id)
     values ('st', 'sch', 'owner', 'Meena', 'Teacher', 'Maths', '8', 'teacher')`,
  );
  for (const [id, name, roll] of [["l1", "Asha", "1"], ["l2", "Bhanu", "2"], ["l3", "Charu", "3"], ["l4", "Dev", "4"]]) {
    await pg.query(
      `insert into learners (id, school_id, owner_user_id, name, class_label, section, roll_no, guardian_name, guardian_phone, board_id, consent_on)
       values ($1, 'sch', 'owner', $2, '8', 'A', $3, 'Parent', '9876543210', 'rbse', current_date)`,
      [id, name, roll],
    );
  }
  await pg.query(
    `insert into assessments (id, school_id, owner_user_id, title, subject, class_label, kind, max_marks)
     values ('exam', 'sch', 'owner', 'Unit', 'Maths', '8', 'test', 20)`,
  );
  await pg.query(`insert into assessments (id, school_id, owner_user_id, title, subject, class_label, kind, max_marks) values ('other', 'sch', 'owner', 'Old', 'Maths', '7', 'test', 100)`);
  await pg.query(`insert into assessment_scores (id, assessment_id, learner_id, school_id, owner_user_id, marks) values ('s1', 'exam', 'l1', 'sch', 'owner', 18), ('s2', 'exam', 'l2', 'sch', 'owner', 10), ('s3', 'other', 'l1', 'sch', 'owner', 90)`);
  await pg.query(`insert into attendance_marks (id, school_id, owner_user_id, learner_id, day, status) values ('a1', 'sch', 'owner', 'l3', current_date, 'absent')`);
  await pg.query(`insert into fee_invoices (id, school_id, owner_user_id, learner_id, title, amount_paise, status, receipt_no, paid_on) values ('f1', 'sch', 'owner', 'l1', 'April', 50000, 'paid', 'R-1', current_date)`);
  await pg.query(`insert into expenses (id, school_id, owner_user_id, category, amount_paise, note, spent_on) values ('e1', 'sch', 'owner', 'Chalk', 2000, 'box', current_date)`);
  await pg.query(`insert into timetable_slots (id, school_id, owner_user_id, class_label, period_no, subject, teacher_name) values ('t1', 'sch', 'owner', '8', 1, 'Maths', 'Meena')`);
  await pg.query(
    `insert into catalog_books (id, class_label, subject, title, board_id, school_id) values
     ('rbse-book', '8', 'Maths', 'RBSE Maths', 'rbse', 'sch'),
     ('cbse-book', '8', 'Maths', 'CBSE Maths', 'cbse', null)`,
  );
  return pg;
}

test("a class of children ranks, pays, and only sees its board book", async () => {
  const pg = await schoolDb();
  const rank = await pg.query(
    `select l.name,
      coalesce((select sum(s.marks)::int from assessment_scores s join assessments a on a.id = s.assessment_id
        where s.learner_id = l.id and a.school_id = l.school_id and a.class_label = l.class_label), 0) as got
     from learners l where l.school_id = 'sch' and l.class_label = '8' order by got desc, l.roll_no`,
  );
  assert.equal(rank.rows[0].name, "Asha");
  assert.equal(Number(rank.rows[0].got), 18);
  assert.equal(rank.rows.filter((row) => row.name === "Asha").length, 1);

  const cash = await pg.query(
    `select
      (select coalesce(sum(amount_paise),0)::int from fee_invoices where school_id = 'sch' and status = 'paid' and paid_on >= date_trunc('month', current_date)::date) as fees,
      (select coalesce(sum(amount_paise),0)::int from expenses where school_id = 'sch' and spent_on >= date_trunc('month', current_date)::date) as spent`,
  );
  assert.equal(Number(cash.rows[0].fees), 50000);
  assert.equal(Number(cash.rows[0].spent), 2000);

  const books = await pg.query(
    `select title from catalog_books b
     where b.class_label = '8' and (b.school_id is null or b.school_id = 'sch') and (b.board_id = 'both' or lower(b.board_id) = 'rbse')
     order by title`,
  );
  const titles = books.rows.map((row) => row.title);
  assert.ok(titles.includes("RBSE Maths"));
  // The class-wise list adds RBSE names of its own. No CBSE title may come with them.
  assert.ok(!titles.includes("CBSE Maths") && !titles.includes("Ganita Prakash"));

  const teacher = await pg.query(`select assigned_classes from staff where user_id = 'teacher' and school_id = 'sch'`);
  assert.equal(teacher.rows[0].assigned_classes, "8");
  const absent = await pg.query(`select count(*)::int as n from attendance_marks where school_id = 'sch' and status = 'absent' and day = current_date`);
  assert.equal(Number(absent.rows[0].n), 1);
  const taken = await pg.query(`select period_no from timetable_slots where school_id = 'sch' and class_label = '8'`);
  const open = [1, 2, 3, 4, 5, 6, 7, 8].filter((period) => !taken.rows.some((row) => Number(row.period_no) === period));
  assert.deepEqual(open, [2, 3, 4, 5, 6, 7, 8]);
});
