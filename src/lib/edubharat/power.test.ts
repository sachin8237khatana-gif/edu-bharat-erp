import assert from "node:assert/strict";
import { test } from "node:test";
import { absenceText, asksWhoIsAbsent, classSort, csvCell, govMissing, gradeOf, isSmall, nextClass, nextYear, type AbsenceReport, type GovRow } from "./power.ts";

test("every class moves up by one, and class 12 stays", () => {
  assert.equal(nextClass("Nursery"), "LKG");
  assert.equal(nextClass("UKG"), "1");
  assert.equal(nextClass("9"), "10");
  assert.equal(nextClass("12"), null);
  assert.equal(nextClass("Batch A"), null);
  assert.equal(nextYear("2026-27"), "2027-28");
  assert.equal(nextYear("2098-99"), "2099-00");
  assert.equal(nextYear("Session 5"), "Session 5");
});

test("classes sort the way a school says them", () => {
  assert.deepEqual(["10", "2", "UKG", "Nursery", "1"].sort(classSort), ["Nursery", "UKG", "1", "2", "10"]);
  assert.ok(isSmall("lkg") && isSmall("1") && !isSmall("2"));
});

test("grades change at the printed steps", () => {
  assert.deepEqual([100, 90.6, 90.4, 33, 32, 5].map(gradeOf), ["A1", "A1", "A2", "D", "E1", "E2"]);
});

const report: AbsenceReport = {
  days: 30, marked: 40, absent: 9,
  students: [
    { id: "a", name: "Rehan", classLabel: "8", section: "B", absent: 6, late: 0, marked: 20, streak: 3, lastDay: "2026-12-25" },
    { id: "b", name: "Mira", classLabel: "5", section: "A", absent: 3, late: 1, marked: 20, streak: 0, lastDay: "2026-12-20" },
  ],
  classes: [{ label: "5", marked: 20, absent: 3 }, { label: "8", marked: 20, absent: 6 }],
  weekdays: [{ day: 1, marked: 20, absent: 7 }, { day: 2, marked: 20, absent: 2 }],
};

test("the absence note names the right child, class and day", () => {
  const en = absenceText(report, false);
  assert.match(en, /Most absent: Rehan, class 8\. 6 of 20 marked days \(30%\)/);
  assert.match(en, /Rehan \(3\)/);
  assert.match(en, /Class 8 has the highest absence, 30%/);
  assert.match(en, /Monday, 35%/);
  assert.match(absenceText(report, true), /सबसे ज़्यादा अनुपस्थित: Rehan, कक्षा 8/);
  assert.match(absenceText({ ...report, marked: 0 }, false), /No attendance is saved/);
});

test("a question about the most absent child is understood in three ways of writing", () => {
  for (const q of ["Sabse jayda absent kon hai", "who is most absent", "सबसे ज़्यादा अनुपस्थित कौन है"]) assert.ok(asksWhoIsAbsent(q), q);
  for (const q of ["fees kitni baki hai", "Aaj kitne bacche absent hain"]) assert.ok(!asksWhoIsAbsent(q), q);
});

test("a government row says what is missing, and a CSV cell cannot run as a formula", () => {
  const row = { id: "x", name: "A", classLabel: "5", section: "A", rollNo: "1", gender: "Girl", dob: "2015-02-03", father: "B", mother: "C", phone: "9876543210", address: "D", admissionNo: "1", admissionDate: "2024-04-01", pen: "", apaar: "", category: "OBC", minority: "", motherTongue: "Hindi", bpl: false, specialNeeds: false, rte: false } satisfies GovRow;
  assert.deepEqual(govMissing(row), []);
  assert.deepEqual(govMissing({ ...row, dob: "2015", category: "" }), ["Date of birth", "Social category"]);
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell("Aanya"), '"Aanya"');
});
