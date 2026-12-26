import assert from "node:assert/strict";
import test from "node:test";
import { bubbleAt, codeCells, readSheets, scoreOf, SHEET, type Gray } from "./omr.ts";

/** Draws a sheet the way paper looks from a phone: turned, dim on one side, a little noisy. */
function photo(sheets: { tag: number; no: number; answers: string; x: number; y: number; turn: number; scale: number }[], width = 1200, height = 1000): Gray {
  const data = new Uint8Array(width * height);
  let seed = 7;
  const noise = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed / 2147483648 - 0.5) * 18; };
  for (let py = 0; py < height; py += 1) for (let px = 0; px < width; px += 1) {
    let ink = 0;
    for (const sheet of sheets) {
      const dx = px - sheet.x, dy = py - sheet.y;
      const mx = (dx * Math.cos(sheet.turn) + dy * Math.sin(sheet.turn)) / sheet.scale;
      const my = (-dx * Math.sin(sheet.turn) + dy * Math.cos(sheet.turn)) / sheet.scale;
      if (mx < -8 || my < -8 || mx > SHEET.w + 8 || my > SHEET.h + 8) continue;
      for (const [cx, cy] of [[0, 0], [SHEET.w, 0], [0, SHEET.h], [SHEET.w, SHEET.h]] as const) if (Math.abs(mx - cx) < 3.5 && Math.abs(my - cy) < 3.5) ink = 1;
      for (const cell of codeCells(sheet.tag, sheet.no)) if (cell.on && Math.abs(mx - cell.x) < cell.size / 2 && Math.abs(my - cell.y) < cell.size / 2) ink = 1;
      for (let q = 0; q < sheet.answers.length; q += 1) for (let o = 0; o < 4; o += 1) {
        const at = bubbleAt(q, o);
        if (Math.abs(mx - at.x) > 2.6 || Math.abs(my - at.y) > 2.6) continue;
        const far = Math.sqrt((mx - at.x) ** 2 + (my - at.y) ** 2);
        if (far > 2.25 && far < 2.5) ink = Math.max(ink, 0.5);
        if (far < 2.2 && (sheet.answers[q] === "ABCD"[o] || (sheet.answers[q] === "*" && o < 2))) ink = Math.max(ink, 0.6);
      }
    }
    data[py * width + px] = Math.max(0, Math.min(255, (225 - (px / width) * 95) * (1 - ink * 0.88) + noise()));
  }
  return { data, width, height };
}

test("a turned, half-dark photo is read with its number, empty and double rows", () => {
  const answers = "ABCDABCD-A*CDAABBCCDDABCDDCBAA";
  for (const turn of [0, 0.16, -0.2, Math.PI / 2, Math.PI]) {
    const middle = { x: 600, y: 500 };
    const scale = turn === Math.PI / 2 ? 5 : 5.4;
    const x = middle.x - (90 * Math.cos(turn) - 62.5 * Math.sin(turn)) * scale;
    const y = middle.y - (90 * Math.sin(turn) + 62.5 * Math.cos(turn)) * scale;
    const [read, ...more] = readSheets(photo([{ tag: 9, no: 417, answers, x, y, turn, scale }]), 30);
    assert.equal(more.length, 0);
    assert.deepEqual({ tag: read?.tag, no: read?.sheetNo, answers: read?.answers }, { tag: 9, no: 417, answers }, `turned ${turn}`);
  }
});

test("two sheets on one page are read as two children", () => {
  const found = readSheets(photo([{ tag: 3, no: 1, answers: "A".repeat(60), x: 90, y: 60, turn: 0.02, scale: 5 }, { tag: 3, no: 2, answers: "D".repeat(60), x: 80, y: 760, turn: 0.02, scale: 5 }], 1080, 1460), 60);
  assert.deepEqual(found.map((row) => [row.sheetNo, row.answers[0], row.answers.length]).sort(), [[1, "A", 60], [2, "D", 60]]);
});

test("a photo with no sheet gives nothing", () => {
  assert.deepEqual(readSheets(photo([]), 30), []);
});

test("negative marking and a dropped question", () => {
  assert.deepEqual(scoreOf("AB-*C", "ABCDx", 4, 0.25), { good: 3, bad: 1, blank: 1, score: 11 });
});
