import assert from "node:assert/strict";
import test from "node:test";
import { alike, childrenFrom, marksFrom, sheetFrom, whoIs } from "./scan.ts";

const kids = [{ id: "a", name: "Ramesh Kumar", rollNo: "1" }, { id: "b", name: "Sunita Yadav", rollNo: "2" }, { id: "c", name: "Ramesh Meena", rollNo: "3" }, { id: "d", name: "आरव मीणा", rollNo: "04" }];

test("a register page becomes rows, and nothing is made up", () => {
  const [one] = childrenFrom({ rows: [{ admissionNo: "१२०४", name: " Asha  Devi ", dob: "05/06/14", phone: "+91 98765 43210", gender: "छात्रा", fatherName: 7 }, { name: "" }, null] });
  assert.deepEqual([one!.admissionNo, one!.name, one!.dob, one!.phone, one!.gender, one!.mother], ["1204", "Asha Devi", "2014-06-05", "9876543210", "Girl", ""]);
  assert.equal(childrenFrom({ rows: [{ name: "Ravi", phone: "12345", dob: "32/13/2014" }] })[0]!.phone, "");
  assert.deepEqual(childrenFrom("no"), []);
});
test("attendance keeps an unclear box empty", () => {
  const sheet = sheetFrom({ month: "2026-12", days: [1, "2", 3, 40], rows: [{ roll: "1", name: "Ramesh", marks: "PA?" }, { roll: 2, marks: ["✓", "L", "H"] }] }, "2026-01");
  assert.deepEqual(sheet, { month: "2026-12", days: [1, 2, 3], rows: [{ roll: "1", name: "Ramesh", marks: ["present", "absent", ""] }, { roll: "2", name: "", marks: ["present", "late", ""] }] });
  assert.equal(sheetFrom({ month: "December", rows: [] }, "2026-01").month, "2026-01");
});
test("marks over the full marks are not taken", () => {
  assert.deepEqual(marksFrom({ subjects: [{ name: "Hindi", max: "50" }, { name: "Maths" }], rows: [{ roll: "1", marks: ["45", "101"] }, { roll: "2", marks: ["55", "ab"] }] }).rows.map((row) => row.marks), [[45, null], [null, null]]);
});
test("a child is found by roll and name together", () => {
  const none = new Set<string>();
  assert.deepEqual(whoIs({ roll: "1", name: "Sh. Ramesh Kr." }, kids, none), { id: "a", sure: true });
  assert.deepEqual(whoIs({ roll: "04", name: "आरव मीना" }, kids, none), { id: "d", sure: true });
  assert.deepEqual(whoIs({ roll: "", name: "SUNEETA YADAV" }, kids, none), { id: "b", sure: true });
  assert.deepEqual(whoIs({ roll: "2", name: "" }, kids, none), { id: "b", sure: false });
});
test("when roll and name disagree a person decides", () => {
  assert.equal(whoIs({ roll: "3", name: "Sunita Yadav" }, kids, new Set())!.sure, false);
  assert.equal(whoIs({ roll: "", name: "Ramesh" }, kids, new Set()), null);
  assert.equal(whoIs({ roll: "9", name: "Kabir Khan" }, kids, new Set()), null);
  assert.equal(whoIs({ roll: "1", name: "Ramesh Kumar" }, kids, new Set(["a"])), null);
});
test("two different names are not alike", () => {
  assert.ok(alike("Ramesh Kumar", "Suresh Yadav") < 0.5);
});
