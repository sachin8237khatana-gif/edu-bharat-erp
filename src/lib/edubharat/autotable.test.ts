import assert from "node:assert/strict";
import test from "node:test";
import { makeWeek, periodTimes, share } from "./autotable.ts";

const subjects = ["Hindi", "English", "Mathematics", "Science", "Social Science", "Sanskrit", "Computer"];
const classes = ["6", "7", "8", "9", "10"].map((label) => ({ label, subjects }));
const teachers = [
  { id: "h1", subjects: "Hindi, Sanskrit", classes: "*" }, { id: "h2", subjects: "Hindi", classes: "9,10" }, { id: "e1", subjects: "English", classes: "*" }, { id: "m1", subjects: "Maths", classes: "*" },
  { id: "s1", subjects: "Science", classes: "*" }, { id: "ss", subjects: "Social Science", classes: "*" }, { id: "c1", subjects: "Computer, English", classes: "*" }, { id: "m2", subjects: "Math, Science", classes: "6,7" },
];

test("no teacher is in two classes at once, and every place is filled", () => {
  const made = makeWeek(classes, teachers, 8, 7);
  const seen = new Set<string>();
  for (const row of made.lessons.filter((item) => item.staffId)) { const at = `${row.staffId}|${row.weekday}|${row.period}`; assert.ok(!seen.has(at), at); seen.add(at); }
  assert.equal(made.lessons.length, 5 * 6 * 8);
  assert.equal(new Set(made.lessons.map((row) => `${row.classLabel}|${row.weekday}|${row.period}`)).size, 240);
  assert.deepEqual(made.missing, []);
  assert.ok(made.noTeacher <= 6, String(made.noTeacher));
  for (const row of made.lessons.filter((item) => item.staffId === "h2")) assert.ok(["9", "10"].includes(row.classLabel));
});

test("the same seed makes the same week, a missing teacher is named", () => {
  assert.deepEqual(makeWeek(classes, teachers, 6, 3), makeWeek(classes, teachers, 6, 3));
  assert.deepEqual(makeWeek([{ label: "1", subjects: ["Hindi", "Drawing"] }], [teachers[0]!], 2, 1).missing, [{ classLabel: "1", subject: "Drawing" }]);
});

test("the week is shared out exactly, and the clock counts the break", () => {
  const week = share(subjects, 48);
  assert.equal([...week.values()].reduce((a, b) => a + b, 0), 48);
  assert.ok(week.get("Mathematics")! > week.get("Computer")!);
  assert.deepEqual(periodTimes("08:00", 40, 2, 20, 3), [{ from: "08:00", to: "08:40" }, { from: "08:40", to: "09:20" }, { from: "09:40", to: "10:20" }]);
});
