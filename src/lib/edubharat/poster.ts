/** Draws a school poster on a canvas. Everything is measured on a page 1080 wide, so one drawing fits a status, a post and A4 paper. */

export const POSTERS = ["admission", "topper", "exam", "holiday", "festival", "event"] as const;
export type PosterKind = (typeof POSTERS)[number];
export const FESTIVALS = ["tricolour", "diwali", "holi", "eid", "christmas", "rangoli"] as const;
export type Festival = (typeof FESTIVALS)[number];
export const SIZES = { post: [1080, 1350], status: [1080, 1920], a4: [1080, 1527] } as const;
export type PosterSize = keyof typeof SIZES;
export type PosterText = { heading: string; name: string; big: string; lines: string; foot: string };
export type PosterInput = { kind: PosterKind; festival: Festival; size: PosterSize; color: string; school: string; place: string; text: PosterText; logo: CanvasImageSource | null; photo: (CanvasImageSource & { width: number; height: number }) | null };

type Draw = CanvasRenderingContext2D;
const FONT = "Anek, 'Noto Sans Devanagari', sans-serif";
const TAU = Math.PI * 2;

function wrap(draw: Draw, value: string, width: number): string[] {
  return value.split("\n").flatMap((part) => {
    const rows: string[] = [];
    let row = "";
    for (const word of part.split(/\s+/).filter(Boolean)) {
      const next = row ? `${row} ${word}` : word;
      if (row && draw.measureText(next).width > width) { rows.push(row); row = word; } else row = next;
    }
    return row ? [...rows, row] : rows;
  });
}

/** Writes text that shrinks until it fits, and returns where the next thing can start. */
function write(draw: Draw, value: string, box: { x: number; y: number; w: number; size: number; rows: number; weight?: number; color: string; align?: CanvasTextAlign; lead?: number }): number {
  if (!value.trim()) return box.y;
  let size = box.size;
  let rows: string[] = [];
  for (; size > 22; size -= 3) {
    draw.font = `${box.weight ?? 700} ${size}px ${FONT}`;
    rows = wrap(draw, value, box.w);
    if (rows.length <= box.rows && rows.every((row) => draw.measureText(row).width <= box.w)) break;
  }
  draw.fillStyle = box.color;
  draw.textAlign = box.align ?? "center";
  draw.textBaseline = "alphabetic";
  const x = box.align === "left" ? box.x : box.x + box.w / 2;
  const step = size * (box.lead ?? 1.18);
  rows.slice(0, box.rows).forEach((row, index) => draw.fillText(row, x, box.y + size * 0.92 + index * step));
  return box.y + Math.min(rows.length, box.rows) * step;
}

function cover(draw: Draw, image: NonNullable<PosterInput["photo"]>, x: number, y: number, w: number, h: number) {
  const ratio = Math.max(w / image.width, h / image.height);
  const sw = w / ratio, sh = h / ratio;
  draw.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 3, sw, sh, x, y, w, h);
}

function shade(hex: string, by: number) {
  const n = parseInt(hex.slice(1), 16);
  const part = (shift: number) => { const v = (n >> shift) & 255; return Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by); };
  return `rgb(${part(16)}, ${part(8)}, ${part(0)})`;
}

function schoolHead(draw: Draw, input: PosterInput, y: number, ink: string, soft: string) {
  if (input.logo) {
    draw.save();
    draw.beginPath(); draw.arc(540, y + 56, 56, 0, TAU); draw.clip();
    draw.fillStyle = "#fff"; draw.fillRect(484, y, 112, 112);
    draw.drawImage(input.logo, 484, y, 112, 112);
    draw.restore();
    y += 126;
  }
  y = write(draw, input.school, { x: 90, y, w: 900, size: 58, rows: 2, weight: 800, color: ink });
  return write(draw, input.place, { x: 90, y: y - 2, w: 900, size: 32, rows: 1, weight: 500, color: soft });
}

function foot(draw: Draw, input: PosterInput, h: number, paint: string, ink: string) {
  draw.fillStyle = paint;
  draw.fillRect(0, h - 118, 1080, 118);
  write(draw, input.text.foot, { x: 60, y: h - 86, w: 960, size: 42, rows: 1, weight: 700, color: ink });
}

function kite(draw: Draw, x: number, y: number, size: number, turn: number, a: string, b: string) {
  draw.save();
  draw.translate(x, y); draw.rotate(turn);
  for (const [side, color] of [[-1, a], [1, b]] as const) { draw.fillStyle = color; draw.beginPath(); draw.moveTo(0, -size); draw.lineTo(side * size * 0.82, 0); draw.lineTo(0, size); draw.fill(); }
  draw.strokeStyle = "rgba(23,34,77,.5)"; draw.lineWidth = 3;
  draw.beginPath(); draw.moveTo(0, -size); draw.lineTo(0, size); draw.moveTo(-size * 0.82, 0); draw.quadraticCurveTo(0, -size * 0.55, size * 0.82, 0); draw.stroke();
  draw.fillStyle = a; draw.beginPath(); draw.moveTo(0, size); draw.lineTo(-size * 0.2, size * 1.3); draw.lineTo(size * 0.2, size * 1.3); draw.fill();
  draw.beginPath(); draw.moveTo(0, size * 1.3); draw.bezierCurveTo(size * 0.6, size * 2.2, -size * 0.5, size * 3, size * 0.3, size * 4.4); draw.stroke();
  draw.restore();
}

function lamp(draw: Draw, x: number, y: number, s: number) {
  const glow = draw.createRadialGradient(x, y - s * 0.7, 0, x, y - s * 0.7, s * 2.4);
  glow.addColorStop(0, "rgba(255,196,77,.55)"); glow.addColorStop(1, "rgba(255,196,77,0)");
  draw.fillStyle = glow; draw.fillRect(x - s * 2.4, y - s * 3.1, s * 4.8, s * 4.8);
  draw.fillStyle = "#ffb52e"; draw.beginPath(); draw.moveTo(x, y - s * 1.35); draw.bezierCurveTo(x + s * 0.42, y - s * 0.7, x + s * 0.3, y - s * 0.12, x, y - s * 0.12); draw.bezierCurveTo(x - s * 0.3, y - s * 0.12, x - s * 0.42, y - s * 0.7, x, y - s * 1.35); draw.fill();
  draw.fillStyle = "#c65a2a"; draw.beginPath(); draw.moveTo(x - s, y - s * 0.15); draw.quadraticCurveTo(x, y + s * 1.25, x + s, y - s * 0.15); draw.quadraticCurveTo(x, y + s * 0.18, x - s, y - s * 0.15); draw.fill();
}

function rangoli(draw: Draw, x: number, y: number, r: number, colors: string[]) {
  draw.save(); draw.translate(x, y);
  [1, 0.76, 0.53, 0.3].forEach((part, ring) => {
    const petals = [24, 16, 12, 8][ring]!;
    for (let n = 0; n < petals; n += 1) {
      draw.save(); draw.rotate((n / petals) * TAU + ring * 0.13);
      draw.fillStyle = colors[(ring + n) % colors.length]!;
      draw.beginPath(); draw.moveTo(0, -r * (part - 0.25)); draw.quadraticCurveTo(r * 0.13 * part + 14, -r * (part - 0.1), 0, -r * part); draw.quadraticCurveTo(-r * 0.13 * part - 14, -r * (part - 0.1), 0, -r * (part - 0.25)); draw.fill();
      draw.restore();
    }
  });
  draw.restore();
}

function festivalBack(draw: Draw, festival: Festival, h: number): { ink: string; soft: string; bar: string; barInk: string } {
  if (festival === "tricolour") {
    draw.fillStyle = "#ffffff"; draw.fillRect(0, 0, 1080, h);
    const wave = (y: number, color: string, low: boolean) => { draw.fillStyle = color; draw.beginPath(); draw.moveTo(0, low ? h : 0); draw.lineTo(0, y); draw.bezierCurveTo(300, y + 70, 700, y - 90, 1080, y + 20); draw.lineTo(1080, low ? h : 0); draw.fill(); };
    wave(210, "#ff9a33", false); wave(h - 215, "#138743", true);
    draw.save(); draw.translate(540, h - 370); draw.strokeStyle = "#1a3a8f"; draw.lineWidth = 9; draw.beginPath(); draw.arc(0, 0, 96, 0, TAU); draw.stroke();
    draw.lineWidth = 4; for (let n = 0; n < 24; n += 1) { draw.rotate(TAU / 24); draw.beginPath(); draw.moveTo(0, 0); draw.lineTo(0, -92); draw.stroke(); }
    draw.fillStyle = "#1a3a8f"; draw.beginPath(); draw.arc(0, 0, 18, 0, TAU); draw.fill(); draw.restore();
    return { ink: "#17224d", soft: "#44507a", bar: "#0c5c2d", barInk: "#fff" };
  }
  if (festival === "diwali") {
    draw.fillStyle = "#2a1140"; draw.fillRect(0, 0, 1080, h);
    for (let n = 0; n < 7; n += 1) lamp(draw, 90 + n * 150, h - 200 - Math.sin((n / 6) * Math.PI) * 70, 46);
    draw.strokeStyle = "#ffcf6b"; draw.lineWidth = 3;
    for (const [x, y, r] of [[120, 130, 84], [965, 120, 96], [800, 70, 44], [290, 66, 40]] as const) for (let n = 0; n < 16; n += 1) { const a = (n / 16) * TAU; draw.beginPath(); draw.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35); draw.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); draw.stroke(); }
    return { ink: "#ffe9b8", soft: "#e8cfa0", bar: "#ffb52e", barInk: "#2a1140" };
  }
  if (festival === "holi") {
    draw.fillStyle = "#fffdfa"; draw.fillRect(0, 0, 1080, h);
    const spots: [number, number, number, string][] = [[120, 140, 230, "#e6307a"], [960, 90, 250, "#f59e0b"], [1010, h - 330, 260, "#2563eb"], [90, h - 300, 250, "#16a34a"], [560, h - 200, 170, "#7c3aed"]];
    for (const [x, y, r, color] of spots) {
      draw.fillStyle = color; draw.globalAlpha = 0.88; draw.beginPath();
      for (let n = 0; n <= 240; n += 1) { const a = (n / 240) * TAU; const d = r * (0.78 + 0.1 * Math.sin(a * 5 + x) + 0.07 * Math.sin(a * 9 + y) + 0.05 * Math.sin(a * 14)); draw.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      draw.fill();
      for (let n = 0; n < 14; n += 1) { const a = n * 2.4 + x; const d = r * (0.95 + (n % 5) * 0.09); draw.beginPath(); draw.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 5 + (n % 4) * 5, 0, TAU); draw.fill(); }
      draw.globalAlpha = 1;
    }
    return { ink: "#4a1048", soft: "#6b3a69", bar: "#e6307a", barInk: "#fff" };
  }
  if (festival === "eid") {
    const sky = draw.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#0b3b46"); sky.addColorStop(1, "#125a57");
    draw.fillStyle = sky; draw.fillRect(0, 0, 1080, h);
    draw.fillStyle = "#f4d58a"; draw.beginPath(); draw.arc(530, h - 400, 165, 0, TAU); draw.fill();
    draw.fillStyle = sky; draw.beginPath(); draw.arc(590, h - 430, 142, 0, TAU); draw.fill(); draw.fillStyle = "#f4d58a";
    for (const [x, y] of [[180, 170], [330, 90], [860, 130], [950, 250], [720, 80], [160, h - 520], [930, h - 560]] as const) { draw.beginPath(); for (let n = 0; n < 10; n += 1) { const a = (n / 10) * TAU - TAU / 4; const r = n % 2 ? 9 : 22; draw.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } draw.fill(); }
    return { ink: "#fdf3d7", soft: "#d8e4d3", bar: "#f4d58a", barInk: "#0b3b46" };
  }
  if (festival === "christmas") {
    draw.fillStyle = "#8c1c2f"; draw.fillRect(0, 0, 1080, h);
    draw.fillStyle = "#1f6b45"; for (let n = 0; n < 4; n += 1) { const y = h - 640 + n * 105, w = 110 + n * 62; draw.beginPath(); draw.moveTo(540, y); draw.lineTo(540 + w, y + 160); draw.lineTo(540 - w, y + 160); draw.fill(); }
    draw.fillStyle = "#5b3420"; draw.fillRect(505, h - 165, 70, 60);
    draw.fillStyle = "#ffcf6b"; draw.beginPath(); for (let n = 0; n < 10; n += 1) { const a = (n / 10) * TAU - TAU / 4; const r = n % 2 ? 20 : 48; draw.lineTo(540 + Math.cos(a) * r, h - 650 + Math.sin(a) * r); } draw.fill();
    draw.fillStyle = "rgba(255,255,255,.85)"; for (let n = 0; n < 60; n += 1) { draw.beginPath(); draw.arc((n * 197) % 1080, (n * 331) % (h - 120), 3 + (n % 4) * 2, 0, TAU); draw.fill(); }
    return { ink: "#ffffff", soft: "#ffe1d8", bar: "#1f6b45", barInk: "#fff" };
  }
  draw.fillStyle = "#fff8ec"; draw.fillRect(0, 0, 1080, h);
  rangoli(draw, 540, h - 400, 265, ["#e6307a", "#f59e0b", "#2549c9", "#16a34a", "#c0273a"]);
  for (const x of [40, 1040]) rangoli(draw, x, 40, 170, ["#f59e0b", "#e6307a", "#16a34a"]);
  return { ink: "#5a1a3a", soft: "#7a4a55", bar: "#c0273a", barInk: "#fff" };
}

export function drawPoster(canvas: HTMLCanvasElement, input: PosterInput, scale = 1) {
  const [w, h] = SIZES[input.size];
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const draw = canvas.getContext("2d");
  if (!draw) return;
  draw.scale(scale, scale);
  const { text, color } = input;
  const dark = shade(color, -0.35);
  if (input.kind === "festival") {
    const look = festivalBack(draw, input.festival, h);
    const low = input.festival === "christmas" ? h - 790 : input.festival === "diwali" || input.festival === "holi" ? h - 560 : h - 760;
    let y = schoolHead(draw, input, input.festival === "christmas" ? 90 : input.festival === "tricolour" ? 250 : 210, look.ink, look.soft) + 34;
    y = write(draw, text.heading, { x: 90, y, w: 900, size: input.size === "post" ? 136 : 170, rows: input.festival === "christmas" || input.festival === "tricolour" ? 1 : 2, weight: 800, color: look.ink, lead: 1.08 }) + 22;
    if (y < low + 60) write(draw, text.lines, { x: 130, y, w: 820, size: 42, rows: Math.max(1, Math.floor((low + 90 - y) / 50)), weight: 500, color: look.soft });
    foot(draw, input, h, look.bar, look.barInk);
    return;
  }
  if (input.kind === "admission") {
    draw.fillStyle = color; draw.fillRect(0, 0, 1080, h);
    if (input.photo) { cover(draw, input.photo, 0, 0, 1080, h * 0.46); const fade = draw.createLinearGradient(0, h * 0.2, 0, h * 0.47); fade.addColorStop(0, `${color}00`); fade.addColorStop(1, color); draw.fillStyle = fade; draw.fillRect(0, 0, 1080, h * 0.47); }
    let y = input.photo ? h * 0.38 : 130;
    y = write(draw, text.heading, { x: 50, y, w: 980, size: input.photo ? 170 : 200, rows: input.photo ? 1 : 2, weight: 800, color: "#ffffff", lead: 1.04 }) + 26;
    // The paper label from a notebook cover carries the school's name.
    const box = { x: 90, y, w: 900, h: 300 };
    draw.fillStyle = "#fffefa"; draw.beginPath(); draw.roundRect(box.x, box.y, box.w, box.h, 18); draw.fill();
    for (const [gap, line, ink] of [[12, 5, "#c0273a"], [23, 3, "#2549c9"]] as const) { draw.strokeStyle = ink; draw.lineWidth = line; draw.beginPath(); draw.roundRect(box.x + gap, box.y + gap, box.w - gap * 2, box.h - gap * 2, 10); draw.stroke(); }
    schoolHead(draw, { ...input, logo: null }, box.y + 44, "#17224d", "#56617f");
    write(draw, text.name, { x: 130, y: box.y + 212, w: 820, size: 40, rows: 1, weight: 700, color: "#c0273a" });
    y += box.h + 34;
    write(draw, text.lines, { x: 90, y, w: 900, size: 50, rows: Math.max(1, Math.floor((h - 130 - y) / 58)), weight: 600, color: "#ffffff" });
    foot(draw, input, h, "#f3b52b", "#17224d");
  } else if (input.kind === "topper") {
    draw.fillStyle = dark; draw.fillRect(0, 0, 1080, h);
    const center = h * (input.size === "post" ? 0.37 : 0.4);
    for (let n = 0; n < 36; n += 2) { draw.fillStyle = color; draw.beginPath(); draw.moveTo(540, center); draw.arc(540, center, 1700, (n / 36) * TAU, ((n + 1) / 36) * TAU); draw.fill(); }
    schoolHead(draw, input, 50, "#ffffff", "rgba(255,255,255,.85)");
    const r = input.size === "status" ? 270 : 190;
    draw.fillStyle = "#f3b52b"; draw.beginPath(); for (let n = 0; n < 72; n += 1) { const a = (n / 72) * TAU; const d = n % 2 ? r + 26 : r + 52; draw.lineTo(540 + Math.cos(a) * d, center + Math.sin(a) * d); } draw.fill();
    draw.save(); draw.beginPath(); draw.arc(540, center, r, 0, TAU); draw.fillStyle = "#fff"; draw.fill(); draw.clip();
    if (input.photo) cover(draw, input.photo, 540 - r, center - r, r * 2, r * 2); else write(draw, text.name.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0] ?? "").join(""), { x: 540 - r, y: center - 105, w: r * 2, size: 190, rows: 1, weight: 800, color });
    draw.restore();
    let y = center + r + 56;
    y = write(draw, text.name, { x: 60, y, w: 960, size: 84, rows: 1, weight: 800, color: "#ffffff" }) + 2;
    y = write(draw, text.big, { x: 60, y, w: 960, size: input.size === "post" ? 150 : 170, rows: 1, weight: 800, color: "#f9cf63", lead: 1.02 });
    y = write(draw, text.heading, { x: 60, y, w: 960, size: 60, rows: 1, weight: 700, color: "#ffffff" });
    write(draw, text.lines, { x: 90, y: y + 6, w: 900, size: 38, rows: Math.max(1, Math.floor((h - 135 - y) / 46)), weight: 500, color: "rgba(255,255,255,.9)" });
    foot(draw, input, h, "#f3b52b", "#17224d");
  } else if (input.kind === "exam") {
    draw.fillStyle = "#fbfcff"; draw.fillRect(0, 0, 1080, h);
    draw.strokeStyle = "#e59aa6"; draw.lineWidth = 4; draw.beginPath(); draw.moveTo(118, 0); draw.lineTo(118, h - 118); draw.stroke();
    let y = write(draw, input.school, { x: 160, y: 56, w: 860, size: 54, rows: 1, weight: 800, color, align: "left" });
    y = write(draw, input.place, { x: 160, y, w: 860, size: 30, rows: 1, weight: 500, color: "#56617f", align: "left" });
    y = write(draw, text.heading, { x: 160, y: y + 26, w: 860, size: 118, rows: 2, weight: 800, color: "#17224d", align: "left", lead: 1.05 });
    if (text.name) y = write(draw, text.name, { x: 160, y: y + 4, w: 860, size: 46, rows: 1, weight: 600, color: "#c0273a", align: "left" });
    const rows = text.lines.split("\n").map((row) => row.trim()).filter(Boolean);
    const step = Math.min(92, (h - 150 - (y + 40)) / Math.max(1, rows.length));
    rows.forEach((row, index) => {
      const at = y + 40 + index * step;
      if (at > h - 170) return;
      const [left, ...right] = row.split(/\s[-–:]\s|\t/);
      draw.font = `600 ${Math.min(50, step * 0.6)}px ${FONT}`; draw.fillStyle = "#17224d"; draw.textAlign = "left"; draw.fillText(left!, 160, at + step * 0.6, 480);
      draw.fillStyle = color; draw.textAlign = "right"; draw.fillText(right.join(" "), 1020, at + step * 0.6, 360);
      draw.strokeStyle = "#b9c9ec"; draw.lineWidth = 3; draw.beginPath(); draw.moveTo(118, at + step * 0.86); draw.lineTo(1080, at + step * 0.86); draw.stroke();
    });
    foot(draw, input, h, color, "#ffffff");
  } else if (input.kind === "holiday") {
    const sky = draw.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#7cc4f4"); sky.addColorStop(1, "#dff2fd");
    draw.fillStyle = sky; draw.fillRect(0, 0, 1080, h);
    const kites: [number, number, number, number, string, string][] = [[180, 210, 92, -0.35, "#e6307a", "#f9a8c9"], [900, 170, 70, 0.4, "#f59e0b", "#fde08a"], [880, h - 460, 104, 0.25, "#16a34a", "#a7e3b8"], [190, h - 400, 76, -0.2, "#7c3aed", "#d2bdfb"]];
    for (const args of kites) kite(draw, ...args);
    let y = schoolHead(draw, input, h * 0.23, "#17224d", "#33416e") + 50;
    y = write(draw, text.heading, { x: 70, y, w: 940, size: 170, rows: 2, weight: 800, color: "#17224d", lead: 1.02 }) + 10;
    y = write(draw, text.big, { x: 70, y, w: 940, size: 84, rows: 1, weight: 800, color: "#b3123f" }) + 16;
    write(draw, text.lines, { x: 170, y, w: 740, size: 42, rows: Math.max(1, Math.floor((h - 170 - y) / 50)), weight: 500, color: "#17224d" });
    foot(draw, input, h, "#17224d", "#ffffff");
  } else {
    draw.fillStyle = shade(color, 0.9); draw.fillRect(0, 0, 1080, h);
    const flags = ["#c0273a", "#f3b52b", "#2549c9", "#14694b", "#e6307a"];
    for (const [row, top] of [[0, 0], [1, 92]] as const) for (let n = 0; n < 11; n += 1) { const x = n * 108 - 54 * row; const sag = Math.sin(((x + 54) / 1080) * Math.PI) * 44; draw.fillStyle = flags[(n + row * 2) % flags.length]!; draw.beginPath(); draw.moveTo(x, top + sag); draw.lineTo(x + 100, top + sag); draw.lineTo(x + 50, top + sag + 96); draw.fill(); }
    let y = schoolHead(draw, input, 290, "#17224d", "#56617f") + 40;
    y = write(draw, text.heading, { x: 70, y, w: 940, size: 165, rows: 2, weight: 800, color, lead: 1.04 }) + 44;
    if (text.big) { draw.fillStyle = color; draw.beginPath(); draw.roundRect(150, y, 780, 126, 24); draw.fill(); y = write(draw, text.big, { x: 180, y: y + 26, w: 720, size: 64, rows: 1, weight: 800, color: "#ffffff" }) + 58; }
    write(draw, text.lines, { x: 120, y, w: 840, size: 46, rows: Math.max(1, Math.floor((h - 150 - y) / 56)), weight: 600, color: "#17224d" });
    foot(draw, input, h, color, "#ffffff");
  }
}
