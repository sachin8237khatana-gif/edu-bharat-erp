import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inOneTrip } from "./one-trip.ts";

type Statement = { text: string; params: unknown[] };
function base(answer: (text: string) => unknown[], batchFails: unknown[] = []) {
  const trips: string[][] = [];
  const single = async <T>(text: string) => { trips.push([text]); return answer(text) as T[]; };
  const batch = async (list: Statement[]) => { trips.push(list.map((item) => item.text)); if (batchFails.length) throw batchFails.shift(); return list.map((item) => answer(item.text)); };
  return { run: inOneTrip(single, batch, 3, 1), trips };
}
const refusal = Object.assign(new Error("duplicate key"), { code: "23505" });

describe("inOneTrip", () => {
  it("sends what was asked together in one trip, in order", async () => {
    const { run, trips } = base((text) => [text]);
    assert.deepEqual(await Promise.all([run("select 1", []), run("select 2", [])]), [["select 1"], ["select 2"]]);
    assert.deepEqual(trips, [["select 1", "select 2"]]);
    await run("select 3", []);
    assert.deepEqual(trips.at(-1), ["select 3"]);
  });

  it("splits a long line", async () => {
    const { run, trips } = base((text) => [text]);
    await Promise.all([1, 2, 3, 4].map((n) => run(`select ${n}`, [])));
    assert.deepEqual(trips.map((trip) => trip.length), [3, 1]);
  });

  it("fails only the refused one", async () => {
    const { run, trips } = base((text) => { if (text.startsWith("insert bad")) throw refusal; return [text]; }, [refusal]);
    const [good, bad, other] = await Promise.allSettled([run("insert good", []), run("insert bad", []), run("select 1", [])]);
    assert.equal(good!.status, "fulfilled");
    assert.equal(bad!.status === "rejected" && (bad.reason as { code: string }).code, "23505");
    assert.equal(other!.status, "fulfilled");
    assert.equal(trips.length, 4);
  });

  it("asks reads again after a broken connection, and never a write", async () => {
    const down = () => new Error("fetch failed");
    const once = base((text) => [text], [down()]);
    assert.deepEqual(await Promise.all([once.run("select 1", []), once.run("with x as (select 1) select * from x", [])]), [["select 1"], ["with x as (select 1) select * from x"]]);
    assert.equal(once.trips.length, 2);
    const write = base((text) => [text], [down()]);
    const both = await Promise.allSettled([write.run("select 1", []), write.run("with x as (update t set a = 1 returning a) select * from x", [])]);
    assert.deepEqual(both.map((item) => item.status), ["rejected", "rejected"]);
    assert.equal(write.trips.length, 1);
  });
});
