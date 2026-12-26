import assert from "node:assert/strict";
import test from "node:test";
import { indiaDay, tenDigits, WA, WA_FOOTER, WA_KINDS, waMoves, waOpen, waRefusal, waText, waValue, waWish } from "./whatsapp.ts";

test("every wording follows Meta's rules", () => {
  for (const kind of WA_KINDS) for (const lang of ["en", "hi"] as const) {
    const { body, sample } = WA[kind][lang];
    const blanks = [...body.matchAll(/\{\{(\d+)\}\}/g)].map((row) => Number(row[1]));
    assert.deepEqual([...blanks].sort(), sample.map((_, at) => at + 1), `${kind} ${lang}: a sample for each blank`);
    assert.doesNotMatch(body, /^\{\{|\}\}[.।]?$/, `${kind} ${lang}: starts and ends with words`);
    assert.doesNotMatch(body, /\}\}\s*\{\{/, `${kind} ${lang}: blanks do not touch`);
    assert.doesNotMatch(body, /\n|\s{2}/);
    assert.ok(body.replace(/\{\{\d+\}\}/g, "").split(/\s+/).length > blanks.length * 3, `${kind} ${lang}: enough fixed words`);
    assert.ok(waText(kind, lang, sample).length < 900);
    assert.match(WA[kind].name, /^[a-z0-9_]+$/);
  }
  assert.equal(new Set(WA_KINDS.map((kind) => WA[kind].name)).size, WA_KINDS.length);
  assert.deepEqual([...WA_KINDS], ["absent", "corrected", "receipt", "fee"]);
  for (const line of Object.values(WA_FOOTER)) assert.ok(line.length <= 60);
});

test("a value is one clean line that Meta accepts", () => {
  assert.equal(waValue(" Bring\n two\t books. "), "Bring two books");
  assert.equal(waValue(""), "-");
  assert.equal(waValue("a".repeat(80), 10), "aaaaaaaaa…");
  assert.equal(waText("absent", "hi", ["स्कूल", "आन्या", "5 A", "26 दिसंबर"]).includes("कक्षा 5 A के विद्यार्थी आन्या"), true);
});

test("only an Indian mobile gets a message", () => {
  assert.deepEqual(["98765 43210", "+91 98765-43210", "09876543210"].map(tenDigits), Array(3).fill("9876543210"));
  for (const bad of ["", "12345", "1234567890", "0141-2345678", "919876"]) assert.equal(tenDigits(bad), "");
});

test("nothing goes at night in India", () => {
  assert.equal(waOpen(new Date("2026-12-26T06:00:00Z")).toISOString(), "2026-12-26T06:00:00.000Z");
  // 9:30 pm and 1:30 am in India both wait for the same 7 am.
  assert.equal(waOpen(new Date("2026-12-26T16:00:00Z")).toISOString(), "2026-12-27T01:30:00.000Z");
  assert.equal(waOpen(new Date("2026-12-26T20:00:00Z")).toISOString(), "2026-12-27T01:30:00.000Z");
  assert.equal(indiaDay(new Date("2026-12-26T19:00:00Z")), "2026-12-27");
});

test("a refusal is read the right way", () => {
  assert.equal(waRefusal(401, 190), "stop");
  assert.equal(waRefusal(400, 131042), "stop");
  assert.equal(waRefusal(400, 130429), "later");
  assert.equal(waRefusal(503, 0), "later");
  assert.equal(waRefusal(400, 131026), "drop");
});

test("late reports do not turn a read message back", () => {
  assert.equal(waMoves("sent", "delivered"), true);
  assert.equal(waMoves("read", "delivered"), false);
  assert.equal(waMoves("sent", "read"), true);
  assert.equal(waMoves("sent", "failed"), true);
  assert.equal(waMoves("delivered", "failed"), false);
  assert.equal(waMoves("cancelled", "delivered"), false);
});

test("STOP works in both languages, an ordinary message does not", () => {
  for (const word of ["STOP", "stop.", "बंद करो", "Band karo"]) assert.equal(waWish(word), "stop");
  assert.equal(waWish("चालू"), "start");
  for (const word of ["bus stop kahan hai", "ok", "Kal school band hai kya?"]) assert.equal(waWish(word), null);
});
