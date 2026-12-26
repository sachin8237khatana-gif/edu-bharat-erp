import assert from "node:assert/strict";
import test from "node:test";
import { mobile, readFront } from "./front.ts";

test("a mobile is read in any way it is typed", () => {
  for (const typed of ["98765 43210", "+91-9876543210", "09876543210", "919876543210"]) assert.equal(mobile(typed), "9876543210");
  assert.equal(mobile("12345"), "");
});

test("nothing set shows nothing, and a price or a quote is never made up", () => {
  const empty = readFront("not json");
  assert.equal(empty.whatsapp, "");
  assert.deepEqual(empty.prices.basic, { price: "", note: "" });
  assert.deepEqual(empty.quotes, []);
  assert.deepEqual(readFront({ quotes: [{ words: "Good", name: "" }, { words: "Fees are easy now", name: "R. Singh", role: "Principal", school: "A School" }] }).quotes.length, 1);
});
