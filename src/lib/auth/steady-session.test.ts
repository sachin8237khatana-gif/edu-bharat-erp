import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { steadySession } from "./steady-session.ts";

const look = { hasUser: false, isPending: false, failed: false };

describe("steadySession", () => {
  it("waits for the first answer", () => {
    assert.equal(steadySession({ ...look, isPending: true }, false).isPending, true);
  });
  it("does not wait again when a signed-out person comes back to the tab", () => {
    assert.equal(steadySession({ ...look, isPending: true }, true).isPending, false);
  });
  it("says it is unsure, not signed out, when the network failed", () => {
    assert.deepEqual(steadySession({ ...look, failed: true }, true), { isPending: false, unsure: true });
    assert.equal(steadySession({ ...look, hasUser: true, failed: true }, true).unsure, false);
    assert.equal(steadySession(look, true).unsure, false);
  });
});
