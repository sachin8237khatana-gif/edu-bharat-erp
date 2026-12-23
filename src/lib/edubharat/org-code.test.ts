import assert from "node:assert/strict";
import test from "node:test";
import { formatOrgCode, parseOrgCode } from "./org-code.ts";

test("organization IDs accept the EB prefix", () => {
  assert.equal(parseOrgCode("EB-482931"), "482931");
  assert.equal(parseOrgCode("eb482931"), "482931");
  assert.equal(parseOrgCode("48293"), "");
  assert.equal(formatOrgCode("482931"), "EB-482931");
});
