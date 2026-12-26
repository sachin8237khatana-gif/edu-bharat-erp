import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { databasePlace, vercelCity } from "./db-region.ts";

describe("databasePlace", () => {
  it("reads the place from Neon's host name, with or without the pooler", () => {
    assert.deepEqual(databasePlace("postgresql://u:p@ep-cool-1-pooler.ap-southeast-1.aws.neon.tech/db?sslmode=require"), { vercel: "sin1", city: "Singapore" });
    assert.equal(databasePlace("postgresql://u:p@ep-cool-1.c-2.us-east-1.aws.neon.tech/db")?.vercel, "iad1");
    assert.equal(databasePlace("postgresql://u:p@ep-cool-1.eastus2.azure.neon.tech/db")?.vercel, "iad1");
  });
  it("leaves the choice alone when it does not know the host", () => {
    for (const url of [undefined, "", "not a url", "postgresql://u:p@db.example.com/us-east-1", "postgresql://u:p@ep-1.mars-1.aws.neon.tech/db"]) assert.equal(databasePlace(url), null);
  });
  it("names a Vercel region by its city", () => {
    assert.equal(vercelCity("bom1"), "Mumbai");
    assert.equal(vercelCity("hnd1"), "hnd1");
  });
});
