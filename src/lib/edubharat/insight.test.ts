import assert from "node:assert/strict";
import test from "node:test";
import { codedFacts, factLines, rangeOf, step, whysOf, type Facts } from "./insight.ts";

const facts: Facts = {
  span: "month", from: "2026-12-01", to: "2026-12-26", classLabel: "", students: 40, girls: 18, boys: 22, marked: 100, here: 90, late: 4, absent: 10, schoolDays: 3, trend: [],
  classes: [{ label: "9", students: 40, marked: 100, here: 90, absent: 10, due: 50000 }],
  top: [{ id: "x", name: "Kavita Meena", classLabel: "9", section: "A", marked: 20, absent: 9, late: 0, streak: 3 }],
  fees: { got: 1250000, count: 5, due: 50000, lateFamilies: 1, trend: [] }, subjects: [{ name: "Hindi", percent: 70, n: 9 }, { name: "Mathematics", percent: 41, n: 9 }],
  joined: 1, left: 0, forms: 2, homework: 0, handed: 0, leaves: 1, incidents: 0, spent: 0, staffAway: 0,
};

test("a month knows its last day and never runs past today", () => {
  assert.deepEqual(rangeOf("month", "2028-02", "2028-05-01"), { from: "2028-02-01", to: "2028-02-29" });
  assert.deepEqual(rangeOf("month", "2026-12", "2026-12-26"), { from: "2026-12-01", to: "2026-12-26" });
  assert.equal(rangeOf("month", "2027-01", "2026-12-26"), null);
  assert.equal(rangeOf("day", "2026-13-40", "2026-12-26"), null);
  assert.equal(step("month", "2026-01", -1), "2025-12");
  assert.equal(step("day", "2026-03-01", -1), "2026-02-28");
});

test("one bad day or a late fee alone does not put a child on the list", () => {
  assert.deepEqual(whysOf({ marked: 3, absent: 1, streak: 1, exams: [], feeDaysLate: 90 }), []);
  assert.equal(whysOf({ marked: 20, absent: 6, streak: 0, exams: [60, 62], feeDaysLate: 0 })[0]!.kind, "absent");
  assert.deepEqual(whysOf({ marked: 20, absent: 0, streak: 0, exams: [28, 50], feeDaysLate: 70 }).map((row) => row.kind), ["marks", "drop", "fee"]);
});

test("the AI gets numbers and codes, the office gets the name", () => {
  assert.ok(!/Kavita|Meena/.test(codedFacts(facts)));
  assert.match(codedFacts(facts), /S1 class 9, absent 9 of 20/);
  assert.match(factLines(facts, false).join(" "), /Kavita Meena.*₹12,500.*Mathematics, 41%/);
});
