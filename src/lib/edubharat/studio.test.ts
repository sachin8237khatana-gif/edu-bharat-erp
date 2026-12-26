import assert from "node:assert/strict";
import test from "node:test";
import { mapLink, readBoard, readSite, readSlides, slidesFromText } from "./studio.ts";

test("AI text becomes slides, with the question and its answer together", () => {
  const slides = slidesFromText("# **Fractions**\n- Parts of a whole\n\n# Slide 2: Halves\n- One of two parts\n* Same size\nQ: What is half of 8?\nA: 4");
  assert.deepEqual(slides.map((row) => [row.kind, row.title, row.body, row.side]), [["title", "Fractions", "Parts of a whole", ""], ["points", "Halves", "One of two parts\nSame size", ""], ["question", "What is half of 8?", "", "4"]]);
});

test("a board or slide from the network keeps only what the app can draw", () => {
  assert.deepEqual(readBoard("not json"), []);
  const [page] = readBoard(JSON.stringify([{ bg: "javascript:", ink: [{ t: "pen", c: "red", w: 4, p: [[1, 1]] }, { t: "pen", c: "#112233", w: 999, p: [[1, 1], [2, 2]] }, { t: "script", c: "#112233" }] }]));
  assert.deepEqual(page, { bg: "plain", ink: [{ t: "pen", c: "#112233", w: 80, p: [[1, 1], [2, 2]] }] });
  assert.equal(readSlides(JSON.stringify([{ kind: "photo", title: "A", image: "https://track.example/x.png" }]))[0]!.image, "");
});

test("a school page takes only a Google Maps link", () => {
  assert.equal(mapLink("https://maps.app.goo.gl/abc"), "https://maps.app.goo.gl/abc");
  for (const bad of ["javascript:alert(1)", "https://google.com.evil.example/maps", "http://maps.google.com/x", "https://www.google.com/search?q=a"]) assert.equal(mapLink(bad), "");
  assert.equal(readSite(JSON.stringify({ map: "https://evil.example", email: "x", notices: "yes" })).notices, false);
});
