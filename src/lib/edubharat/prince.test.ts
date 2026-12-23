import assert from "node:assert/strict";
import test from "node:test";
import { PRINCE_DEMO, princeRoster } from "./prince.ts";

test("Prince School roster is one thousand unique students", () => {
  const rows = princeRoster();
  assert.equal(rows.length, 1000);
  assert.equal(new Set(rows.map((row) => `${row.classLabel}-${row.section}-${row.rollNo}`)).size, 1000);
  const aarav = rows.find((row) => row.name === PRINCE_DEMO.childName);
  assert.equal(aarav?.classLabel, "8");
  assert.equal(aarav?.guardianPhone, PRINCE_DEMO.mobile);
  assert.equal(aarav?.attendance, "absent");
  assert.equal(aarav?.feeStatus, "pending");
  assert.equal(rows.filter((row) => row.classLabel === "5" && row.section === "A").length, 50);
});
