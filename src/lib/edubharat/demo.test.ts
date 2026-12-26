import assert from "node:assert/strict";
import test from "node:test";
import { swapQuotes } from "./pack.ts";
import { DEMO, DEMO_CLASSES, demoPhone, demoRoster, demoStaff, quarterFee, quartersOf, randomOf } from "./demo.ts";

test("the demo school has 1,000 children, one family and no real phone number", () => {
  const rows = demoRoster(randomOf(7), "2026-12-26");
  assert.equal(rows.length, DEMO.total);
  assert.deepEqual([...new Set(rows.map((row) => row.classLabel))], DEMO_CLASSES);
  assert.deepEqual(rows.filter((row) => row.mine).map((row) => row.name), ["Vihaan Verma", "Anaya Verma", "Aarav Verma"]);
  assert.equal(new Set(rows.map((row) => row.admissionNo)).size, DEMO.total);
  assert.equal(new Set(rows.map((row) => `${row.classLabel}${row.section}${row.rollNo}`)).size, DEMO.total);
  // Indian mobiles begin with 6 to 9, so a number that begins with 5 reaches nobody.
  assert.ok(rows.every((row) => /^5\d{9}$/.test(row.phone)));
  assert.ok(rows.every((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.dob) && row.dob < "2023"));
  assert.ok(rows.every((row) => row.photo.startsWith("data:image/svg+xml;base64,")));
  assert.match(demoPhone(3), /^5\d{9}$/);
});

test("a new seed gives other names", () => {
  const names = (seed: number) => demoRoster(randomOf(seed), "2026-12-26").map((row) => row.name).join();
  assert.notEqual(names(1), names(2));
  assert.equal(names(3), names(3));
});

test("the staff can teach every class, and one login is the teacher", () => {
  const staff = demoStaff(randomOf(7), "2026-12-26");
  assert.equal(staff.filter((row) => row.mine).length, 1);
  for (const label of DEMO_CLASSES) assert.ok(staff.some((row) => row.role === "Teacher" && row.classes.split(",").includes(label)), label);
  assert.equal(new Set(staff.map((row) => row.name)).size, staff.length);
});

test("fees follow the April to March year", () => {
  assert.deepEqual(quartersOf("2026-12-26").map((row) => row.title), ["Tuition fee, April to June 2026", "Tuition fee, July to September 2026", "Tuition fee, October to December 2026"]);
  assert.equal(quartersOf("2027-02-01").length, 4);
  assert.equal(quartersOf("2027-02-01")[3]!.due, "2027-01-20");
  assert.equal(quartersOf("2026-04-02").length, 1);
  assert.ok(quarterFee("LKG") < quarterFee("12"));
});

test("the packed answer comes back letter for letter", () => {
  const value = { name: 'A "quoted" name', note: "back`tick \\ and \n line", hi: "नमस्ते" };
  assert.deepEqual(JSON.parse(swapQuotes(swapQuotes(JSON.stringify(value)))), value);
  assert.ok(!swapQuotes(JSON.stringify({ a: "b" })).includes('"'));
});
