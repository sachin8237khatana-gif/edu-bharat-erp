import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fillWords, findWords, NOTE_LINES } from "./words.ts";

const root = join(import.meta.dirname, "../../..");
const list = Object.fromEntries([...readFileSync(join(root, "src/components/edu/words-hi.ts"), "utf8").matchAll(/^ {2}("(?:[^"\\]|\\.)*"): ("(?:[^"\\]|\\.)*"),$/gm)].map((row) => [JSON.parse(row[1]!) as string, JSON.parse(row[2]!) as string]));

test("every line wrapped in tr() has its Hindi", () => {
  const missing: string[] = [];
  for (const folder of ["src/components/edu", "src/routes"]) {
    for (const file of readdirSync(join(root, folder)).filter((name) => name.endsWith(".tsx"))) {
      for (const row of readFileSync(join(root, folder, file), "utf8").matchAll(/\btr\(("(?:[^"\\]|\\.)*")/g)) {
        const text = (JSON.parse(row[1]!) as string).trim();
        if (!(text in list)) missing.push(`${file}: ${text}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("the Hindi keeps every blank of its English", () => {
  const holes = (text: string) => (text.match(/\{\d\}/g) ?? []).sort().join();
  assert.deepEqual(Object.entries(list).filter(([en, hi]) => holes(en) !== holes(hi)).map(([en]) => en), []);
});

test("values and the spaces around a line are kept", () => {
  assert.equal(findWords({ Save: "सहेजें" }, " Save "), " सहेजें ");
  assert.equal(fillWords("Class {0}, roll {1}", ["5", 0]), "Class 5, roll 0");
  assert.equal(findWords(list, "Something nobody wrote"), null);
});

test("a finished sentence from the server is read back into its blanks", () => {
  assert.equal(findWords(list, "Pages must be from 1 to 40.", "all"), "पन्ने 1 से 40 तक होने चाहिए।");
  assert.equal(findWords(list, "Asha is already in class 5 in period 2. Pick another teacher.", "all"), "Asha घंटी 2 में पहले से कक्षा 5 में हैं। दूसरा शिक्षक चुनें।");
  assert.equal(findWords(list, "2026-12-25: late", "note"), "2026-12-25: देर से");
  // A parent's or teacher's own words are never changed.
  for (const own of ["Bring two notebooks and a pencil on Monday.", "Open your book", "Class picnic tomorrow", "Call the office"]) assert.equal(findWords(list, own, "note"), null);
  assert.deepEqual(NOTE_LINES.filter((line) => !(line in list)), []);
});
