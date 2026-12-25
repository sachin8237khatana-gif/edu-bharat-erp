import assert from "node:assert/strict";
import { test } from "node:test";
import { assignedClassList, chapterRanges, dayBillText, fast2smsAccepted, parseStarts } from "./books.ts";

test("chapter starts become page ranges that cover the rest of the book", () => {
  assert.deepEqual(chapterRanges(parseStarts("5, 20 41"), 60), [
    { title: "अध्याय 1", from: 5, to: 19 },
    { title: "अध्याय 2", from: 20, to: 40 },
    { title: "अध्याय 3", from: 41, to: 60 },
  ]);
  assert.deepEqual(chapterRanges([], 12), [{ title: "अध्याय 1", from: 1, to: 12 }]);
});

test("a start page out of order or past the end is refused", () => {
  assert.throws(() => chapterRanges([1, 9, 4], 20));
  assert.throws(() => chapterRanges([1, 21], 20));
  assert.throws(() => chapterRanges([1, 1], 20));
  assert.throws(() => chapterRanges([1], 0));
});

test("the default star is not an assigned class", () => {
  assert.deepEqual(assignedClassList("*"), []);
  assert.deepEqual(assignedClassList(""), []);
  assert.deepEqual(assignedClassList("8, 10,12"), ["8", "10", "12"]);
  assert.deepEqual(assignedClassList("1"), ["1"]);
});

test("only an accepted Fast2SMS reply is billed", () => {
  assert.equal(fast2smsAccepted(true, { return: true, request_id: "x" }), true);
  assert.equal(fast2smsAccepted(true, { return: true, numbers: 1 }), true);
  assert.equal(fast2smsAccepted(true, { return: false, message: "Insufficient wallet balance" }), false);
  assert.equal(fast2smsAccepted(true, { return: true, numbers: 0 }), false);
  assert.equal(fast2smsAccepted(false, { return: true }), false);
  assert.equal(fast2smsAccepted(true, null), false);
});

test("failed sends show as zero rupees", () => {
  assert.equal(dayBillText({ calls: 2, messages: 1, failed: 0, amountPaise: 175 }), "Calls 2 · SMS 1 · ₹1.75");
  assert.equal(dayBillText({ calls: 0, messages: 0, failed: 1, amountPaise: 0 }), "Calls 0 · SMS 0 · ₹0.00. 1 failed send at ₹0.");
});
