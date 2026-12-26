/**
 * The OMR answer sheet: where every mark is printed, and how a photo of it is read. Pure numbers, so the printed page,
 * the phone's camera and the tests all use one layout. Millimetres from the centre of the top left black square.
 */
export const SHEET = { w: 180, h: 125, square: 7, bubble: 5, rows: 15, cols: 4, letters: "ABCD" } as const;
export const MAX_QUESTIONS = SHEET.rows * SHEET.cols;
export const MAX_SHEETS = 1024;

const CODE = { x: 40, y: 24, step: 4.6, size: 3.6, bits: 20 } as const;

export function bubbleAt(question: number, option: number) {
  return { x: 15 + Math.floor(question / SHEET.rows) * 44 + option * 7.6, y: 34 + (question % SHEET.rows) * 6 };
}
export function codeCells(tag: number, sheetNo: number) {
  const value = (tag & 31) * MAX_SHEETS + (sheetNo & (MAX_SHEETS - 1));
  const word = value * 32 + checkOf(value);
  const bits = Array.from({ length: CODE.bits }, (_, index) => Math.floor(word / 2 ** (CODE.bits - 1 - index)) % 2 === 1);
  return [true, ...bits, true].map((on, index) => ({ on, x: CODE.x + index * CODE.step, y: CODE.y, size: CODE.size }));
}
const checkOf = (value: number) => ((value * 7 + 19) % 31) + 1;

export type Gray = { data: Uint8Array | Uint8ClampedArray; width: number; height: number };
type Point = { x: number; y: number };
/** One sheet found in a photo. In answers, "-" is an empty row and "*" is a row with two marks. */
export type Read = { tag: number; sheetNo: number; answers: string; corners: Point[] };

/** Dark spots by the light around them, so a shadow across the desk does not turn half the page black. */
function darkSpots({ data, width, height }: Gray) {
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) {
      row += data[y * width + x]!;
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1]! + row;
    }
  }
  const reach = Math.max(8, Math.round(Math.max(width, height) / 18));
  const dark = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const top = Math.max(0, y - reach);
    const low = Math.min(height, y + reach + 1);
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - reach);
      const right = Math.min(width, x + reach + 1);
      const sum = sums[low * (width + 1) + right]! - sums[top * (width + 1) + right]! - sums[low * (width + 1) + left]! + sums[top * (width + 1) + left]!;
      if (data[y * width + x]! < (sum / ((low - top) * (right - left))) * 0.66) dark[y * width + x] = 1;
    }
  }
  return dark;
}

type Blob = Point & { area: number };

/** Solid, squarish spots of a believable size, largest first. The four corner squares are always among them. */
function squares(image: Gray): Blob[] {
  const { width, height } = image;
  const dark = darkSpots(image);
  const stack = new Int32Array(width * height);
  const found: Blob[] = [];
  const least = (Math.max(width, height) * 0.011) ** 2;
  const most = (Math.max(width, height) * 0.09) ** 2;
  for (let start = 0; start < dark.length; start += 1) {
    if (dark[start] !== 1) continue;
    let size = 1;
    stack[0] = start;
    dark[start] = 2;
    let area = 0, sumX = 0, sumY = 0, x0 = width, x1 = 0, y0 = height, y1 = 0;
    while (size) {
      const at = stack[--size]!;
      const x = at % width;
      const y = (at - x) / width;
      area += 1; sumX += x; sumY += y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0 && dark[at - 1] === 1) { dark[at - 1] = 2; stack[size++] = at - 1; }
      if (x < width - 1 && dark[at + 1] === 1) { dark[at + 1] = 2; stack[size++] = at + 1; }
      if (y > 0 && dark[at - width] === 1) { dark[at - width] = 2; stack[size++] = at - width; }
      if (y < height - 1 && dark[at + width] === 1) { dark[at + width] = 2; stack[size++] = at + width; }
    }
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    if (area < least || area > most || w / h > 1.8 || h / w > 1.8 || area / (w * h) < 0.48) continue;
    found.push({ x: sumX / area, y: sumY / area, area });
  }
  return found.sort((a, b) => b.area - a.area);
}

/** Maps sheet millimetres to photo pixels from the four corners, so a tilted photo still reads. */
function mapper(corners: Point[]) {
  const [a, b, c, d] = corners as [Point, Point, Point, Point];
  const dx1 = b.x - c.x, dx2 = d.x - c.x, dy1 = b.y - c.y, dy2 = d.y - c.y;
  const sx = a.x - b.x + c.x - d.x, sy = a.y - b.y + c.y - d.y;
  const det = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(det) < 1e-6) return null;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  return (x: number, y: number): Point => {
    const u = x / SHEET.w, v = y / SHEET.h;
    const w = g * u + h * v + 1;
    return { x: ((b.x - a.x + g * b.x) * u + (d.x - a.x + h * d.x) * v + a.x) / w, y: ((b.y - a.y + g * b.y) * u + (d.y - a.y + h * d.y) * v + a.y) / w };
  };
}

function lightAt({ data, width, height }: Gray, map: (x: number, y: number) => Point, x: number, y: number, radius: number) {
  let sum = 0;
  let n = 0;
  for (let j = -2; j <= 2; j += 1) for (let i = -2; i <= 2; i += 1) {
    if (i * i + j * j > 5) continue;
    const at = map(x + (i / 2) * radius, y + (j / 2) * radius);
    const px = Math.round(at.x), py = Math.round(at.y);
    if (px < 0 || py < 0 || px >= width || py >= height) continue;
    sum += data[py * width + px]!;
    n += 1;
  }
  return n ? sum / n : 255;
}

function readCode(image: Gray, map: (x: number, y: number) => Point) {
  const bits: boolean[] = [];
  for (let index = 0; index < CODE.bits + 2; index += 1) {
    const x = CODE.x + index * CODE.step;
    const paper = Math.max(lightAt(image, map, x, CODE.y - 3.6, 0.5), lightAt(image, map, x, CODE.y + 3.6, 0.5));
    bits.push(lightAt(image, map, x, CODE.y, 1) < paper * 0.62);
  }
  if (!bits[0] || !bits.at(-1)) return null;
  const word = bits.slice(1, -1).reduce((sum, bit) => sum * 2 + (bit ? 1 : 0), 0);
  const value = Math.floor(word / 32);
  if (checkOf(value) !== word % 32) return null;
  return { tag: Math.floor(value / MAX_SHEETS), sheetNo: value % MAX_SHEETS };
}

function readAnswers(image: Gray, map: (x: number, y: number) => Point, questions: number) {
  const levels = Array.from({ length: questions }, (_, question) => Array.from({ length: 4 }, (_, option) => {
    const { x, y } = bubbleAt(question, option);
    const paper = [lightAt(image, map, x - 3.8, y, 0.4), lightAt(image, map, x + 3.8, y, 0.4), lightAt(image, map, x, y - 3, 0.3), lightAt(image, map, x, y + 3, 0.3)].sort((a, b) => b - a);
    return 1 - lightAt(image, map, x, y, 1.5) / Math.max(1, (paper[0]! + paper[1]!) / 2);
  }));
  // The printed letter and a dull print make an empty bubble a little grey. Everything is judged against that.
  const lows = levels.map((row) => [...row].sort((a, b) => a - b)[1]!).sort((a, b) => a - b);
  const empty = Math.max(0, lows[Math.floor(lows.length / 2)] ?? 0);
  const line = Math.max(0.24, empty + 0.15);
  return levels.map((row) => {
    const order = [0, 1, 2, 3].sort((a, b) => row[b]! - row[a]!);
    const best = row[order[0]!]!, next = row[order[1]!]!;
    if (best < line) return "-";
    if (next >= line && next - empty > (best - empty) * 0.55) return "*";
    return SHEET.letters[order[0]!]!;
  }).join("");
}

/** Every answer sheet in a photo. Four squares are a sheet only when the printed code between them adds up. */
export function readSheets(image: Gray, questions: number): Read[] {
  const spots = squares(image).slice(0, 16);
  const sheets: (Read & { size: number; used: Blob[] })[] = [];
  for (let a = 0; a < spots.length; a += 1) for (let b = a + 1; b < spots.length; b += 1) for (let c = b + 1; c < spots.length; c += 1) for (let d = c + 1; d < spots.length; d += 1) {
    const four = [spots[a]!, spots[b]!, spots[c]!, spots[d]!];
    if (four[0]!.area > four[3]!.area * 3.2) break;
    const mid = { x: four.reduce((sum, spot) => sum + spot.x, 0) / 4, y: four.reduce((sum, spot) => sum + spot.y, 0) / 4 };
    const round = [...four].sort((p, q) => Math.atan2(p.y - mid.y, p.x - mid.x) - Math.atan2(q.y - mid.y, q.x - mid.x));
    const side = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
    const s = round.map((spot, index) => side(spot, round[(index + 1) % 4]!));
    if (Math.max(s[0]!, s[2]!) > Math.min(s[0]!, s[2]!) * 1.7 || Math.max(s[1]!, s[3]!) > Math.min(s[1]!, s[3]!) * 1.7) continue;
    const ratio = (s[0]! + s[2]!) / (s[1]! + s[3]!);
    const wide = ratio > 1 ? ratio : 1 / ratio;
    if (wide < 0.95 || wide > 2.3) continue;
    // A square is 7 of 180 across, so its size and the sheet's size must agree.
    const expected = (Math.max(s[0]! + s[2]!, s[1]! + s[3]!) / 2) * (SHEET.square / SHEET.w);
    const edge = Math.sqrt(four.reduce((sum, spot) => sum + spot.area, 0) / 4);
    if (edge < expected * 0.6 || edge > expected * 1.5) continue;
    for (let turn = 0; turn < 4; turn += 1) {
      const corners = [0, 1, 2, 3].map((index) => round[(index + turn) % 4]!);
      const map = mapper(corners);
      const code = map && readCode(image, map);
      if (!map || !code) continue;
      sheets.push({ ...code, answers: readAnswers(image, map, questions), corners, size: s[0]! * s[1]!, used: four });
      break;
    }
  }
  const taken = new Set<Blob>();
  return sheets.sort((p, q) => p.size - q.size).filter((sheet) => {
    if (sheet.used.some((spot) => taken.has(spot))) return false;
    sheet.used.forEach((spot) => taken.add(spot));
    return true;
  }).map(({ tag, sheetNo, answers, corners }) => ({ tag, sheetNo, answers, corners }));
}

/** Marks for one sheet. A row with two marks counts as wrong, an empty row as nothing. "x" in the key gives everyone the marks. */
export function scoreOf(answers: string, key: string, right: number, minusPart: number) {
  let good = 0, bad = 0, blank = 0;
  for (let index = 0; index < key.length; index += 1) {
    const mark = answers[index] ?? "-";
    if (key[index] === "x" || mark === key[index]) good += 1;
    else if (mark === "-") blank += 1;
    else bad += 1;
  }
  const score = Math.round((good * right - bad * right * minusPart) * 100) / 100;
  return { good, bad, blank, score };
}
