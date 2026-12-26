import assert from "node:assert/strict";
import test from "node:test";
import { birthDay, codeFrom, registerKey } from "./entry.ts";

test("a birth date is read the way schools write it", () => {
  for (const value of ["2014-05-12", "12/05/2014", "12-5-2014", "12.05.14", "12 05 2014", "१२/०५/२०१४", "2014-05-12T00:00:00Z"]) assert.equal(birthDay(value), "2014-05-12", value);
  assert.equal(birthDay("01/02/98", new Date("2026-12-26")), "1998-02-01");
});
test("a wrong or half date matches nobody", () => {
  for (const value of ["", "31/02/2014", "13/13/2014", "May 2014", "2014", null]) assert.equal(birthDay(value), "", String(value));
});
test("register numbers ignore spaces and small letters", () => {
  assert.equal(registerKey(" sr 12/a "), "SR12/A");
});
test("a login code always has six digits", () => {
  for (const bytes of [[0, 0, 0, 0], [255, 255, 255, 255], [1, 2, 3, 4]]) assert.match(codeFrom(new Uint8Array(bytes)), /^[1-9]\d{5}$/);
});
