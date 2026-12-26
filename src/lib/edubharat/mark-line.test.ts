import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MarkLine } from "./mark-line.ts";
import type { Attendance } from "./types.ts";

const row = (status: Attendance["status"], learnerId = "a"): Attendance => ({ id: `${learnerId}:d`, schoolId: "s", learnerId, day: "d", status });

function desk(answer: (status: string) => Promise<string>, waits?: () => boolean) {
  let shown: string | null = null;
  const sent: string[] = [];
  const line = new MarkLine((next) => { sent.push(next.status); return answer(next.status); }, (_, next) => { shown = next?.status ?? null; }, waits);
  return { line, sent, shown: () => shown };
}

describe("MarkLine", () => {
  it("shows the mark before the server answers", async () => {
    let free = () => {};
    const { line, shown } = desk(() => new Promise((done) => { free = () => done("ok"); }));
    const job = line.tap(row("absent"), null);
    assert.equal(shown(), "absent");
    await Promise.resolve();
    free();
    assert.equal(await job, "ok");
  });

  it("sends only the newest of several quick taps, after the one on its way", async () => {
    const { line, sent, shown } = desk(async () => "ok");
    const jobs = [line.tap(row("absent"), null)];
    await Promise.resolve();
    jobs.push(line.tap(row("late"), null), line.tap(row("present"), null));
    assert.deepEqual(await Promise.all(jobs), ["ok", null, "ok"]);
    assert.deepEqual(sent, ["absent", "present"]);
    assert.equal(shown(), "present");
  });

  it("goes back to the last saved mark when one is refused", async () => {
    const { line, shown } = desk(async (status) => { if (status === "absent") throw new Error("no"); return "ok"; });
    await line.tap(row("present"), null);
    await assert.rejects(line.tap(row("absent"), row("present")));
    assert.equal(shown(), "present");
    assert.deepEqual(line.over([], 0).map((item) => item.status), ["present"]);
  });

  it("keeps a mark that waits for the network, until it is sent", async () => {
    const { line, shown } = desk(async () => { throw new Error("offline"); }, () => true);
    await assert.rejects(line.tap(row("absent"), null));
    assert.equal(shown(), "absent");
    assert.equal(line.over([row("present")], Date.now() + 9999)[0]?.status, "absent");
    line.settled();
    assert.equal(line.over([row("present")], 0)[0]?.status, "present");
  });

  it("shows a mark made without a network", () => {
    const { line, sent, shown } = desk(async () => "ok");
    line.hold(row("absent"), row("present"));
    assert.equal(shown(), "absent");
    assert.deepEqual(sent, []);
    assert.equal(line.over([row("present")], Date.now() + 9999)[0]?.status, "absent");
  });

  it("does not let an older answer from the server undo a newer tap", async () => {
    const { line } = desk(async () => "ok");
    const asked = Date.now();
    await line.tap(row("absent"), row("present"));
    assert.deepEqual(line.over([row("present"), row("late", "b")], asked).map((item) => `${item.learnerId}${item.status}`), ["blate", "aabsent"]);
    assert.equal(line.over([row("present")], Date.now() + 5)[0]?.status, "present");
  });
});
