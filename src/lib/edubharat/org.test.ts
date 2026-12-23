import assert from "node:assert/strict";
import test from "node:test";
import { digits, hashOtp, randomOrgCode, slugify } from "./org.ts";

test("organization codes are six digits", () => {
  const code = randomOrgCode();
  assert.match(code, /^\d{6}$/);
  assert.equal(digits("48-29 31", 6), "482931");
});

test("slugs stay short and readable", () => {
  assert.equal(slugify("Kalyan Vidya Mandir", "abcd1234-ffff"), "kalyan-vidya-mandir-abcd");
});

test("otp hashes do not contain the code", () => {
  const hash = hashOtp("school", "9000000000", "123456");
  assert.equal(hash.includes("123456"), false);
  assert.equal(hash, hashOtp("school", "9000000000", "123456"));
  assert.notEqual(hash, hashOtp("school", "9000000000", "123457"));
});
