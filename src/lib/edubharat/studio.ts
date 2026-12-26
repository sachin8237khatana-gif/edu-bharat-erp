/** Shapes and small rules shared by the whiteboard, the slides, the school's web page and the server that keeps them. */

export type XY = [number, number];
export type Ink =
  | { [K in "pen" | "glow"]: { t: K; c: string; w: number; p: XY[] } }["pen" | "glow"]
  | { [K in "line" | "arrow" | "box" | "oval"]: { t: K; c: string; w: number; a: XY; b: XY } }["line" | "arrow" | "box" | "oval"]
  | { t: "text"; c: string; s: number; at: XY; x: string };
export const PAPERS = ["plain", "ruled", "squares", "graph", "green"] as const;
export type Paper = (typeof PAPERS)[number];
export type BoardPage = { bg: Paper; ink: Ink[] };
export const BOARD = { w: 1600, h: 1000 } as const;

const isXY = (value: unknown): value is XY => Array.isArray(value) && value.length === 2 && value.every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 10_000);
const isColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

/** Keeps only drawing it knows. A board from the network is never trusted as it is. */
export function readBoard(body: string): BoardPage[] {
  let raw: unknown;
  try { raw = JSON.parse(body); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 40).map((page: { bg?: unknown; ink?: unknown }) => ({
    bg: PAPERS.find((name) => name === page?.bg) ?? "plain",
    ink: (Array.isArray(page?.ink) ? page.ink : []).slice(0, 4000).flatMap((item: Record<string, unknown>): Ink[] => {
      if (!item || !isColor(item.c)) return [];
      const w = Math.max(1, Math.min(80, Number(item.w) || 4));
      if ((item.t === "pen" || item.t === "glow") && Array.isArray(item.p) && item.p.length && item.p.every(isXY)) return [{ t: item.t, c: item.c, w, p: item.p }];
      if ((item.t === "line" || item.t === "arrow" || item.t === "box" || item.t === "oval") && isXY(item.a) && isXY(item.b)) return [{ t: item.t, c: item.c, w, a: item.a, b: item.b }];
      if (item.t === "text" && isXY(item.at) && typeof item.x === "string") return [{ t: "text", c: item.c, s: Math.max(16, Math.min(200, Number(item.s) || 48)), at: item.at, x: item.x.slice(0, 400) }];
      return [];
    }),
  }));
}

export const THEMES = { green: ["#145a41", "#e2f3eb"], navy: ["#22346f", "#e6ecfd"], maroon: ["#8a1f3a", "#fdeaec"], ochre: ["#7a4b00", "#fdf1d3"] } as const;
export type Theme = keyof typeof THEMES;
export const SLIDE_KINDS = ["title", "points", "photo", "two", "question"] as const;
export type SlideKind = (typeof SLIDE_KINDS)[number];
/** body holds one point per line. For a question, side is the answer; for two columns, the right one. */
export type Slide = { kind: SlideKind; title: string; body: string; side: string; image: string };
export const blankSlide = (kind: SlideKind): Slide => ({ kind, title: "", body: "", side: "", image: "" });

export function readSlides(body: string): Slide[] {
  let raw: unknown;
  try { raw = JSON.parse(body); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  const words = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
  return raw.slice(0, 60).map((row: Record<string, unknown>) => ({
    kind: SLIDE_KINDS.find((kind) => kind === row?.kind) ?? "points",
    title: words(row?.title, 160), body: words(row?.body, 1500), side: words(row?.side, 1500),
    image: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(words(row?.image, 260_000)) ? words(row?.image, 260_000) : "",
  }));
}

/** Turns the AI's plain text into slides: "# heading", "- point", "Q: question" and "A: answer". Anything else becomes a point. */
export function slidesFromText(value: string): Slide[] {
  const out: Slide[] = [];
  const clean = (line: string) => line.replace(/\*\*|__|`/g, "").trim();
  for (const line of value.split("\n").map(clean).filter(Boolean)) {
    if (/^(-{3,}|slide\s*\d+\s*:?)$/i.test(line)) continue;
    const head = line.match(/^#+\s*(?:slide\s*\d+\s*[:.-]\s*)?(.+)$/i);
    const ask = line.match(/^(?:Q|प्रश्न)\s*[:.]\s*(.+)$/i);
    const answer = line.match(/^(?:A|उत्तर)\s*[:.]\s*(.+)$/i);
    const last = out.at(-1);
    if (head) out.push({ ...blankSlide(out.length ? "points" : "title"), title: head[1]!.slice(0, 160) });
    else if (ask) out.push({ ...blankSlide("question"), title: ask[1]!.slice(0, 160) });
    else if (answer && last?.kind === "question") last.side = answer[1]!.slice(0, 600);
    else {
      const point = line.replace(/^([-*•]|\d+[.)])\s*/, "").slice(0, 240);
      if (last) last.body = last.body ? `${last.body}\n${point}` : point;
      else out.push({ ...blankSlide("title"), title: point.slice(0, 160) });
    }
  }
  return out.slice(0, 40);
}

export type Site = {
  line: string; about: string; principal: string; message: string; facilities: string; results: string;
  timings: string; address: string; phone: string; email: string; map: string;
  admission: boolean; admissionNote: string; notices: boolean; photos: string[];
};
export const blankSite: Site = { line: "", about: "", principal: "", message: "", facilities: "", results: "", timings: "", address: "", phone: "", email: "", map: "", admission: true, admissionNote: "", notices: false, photos: [] };

/** A link that opens Google Maps and nothing else. */
export function mapLink(value: string): string {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    const ok = host === "maps.app.goo.gl" || host === "maps.google.com" || (/^(www\.)?google\.(com|co\.in)$/.test(host) && url.pathname.startsWith("/maps")) || (host === "goo.gl" && url.pathname.startsWith("/maps"));
    return url.protocol === "https:" && ok && !url.username ? url.toString().slice(0, 400) : "";
  } catch { return ""; }
}

export function readSite(body: string): Site {
  let raw: Record<string, unknown> = {};
  try { raw = JSON.parse(body) as Record<string, unknown>; } catch { return { ...blankSite }; }
  const words = (key: keyof Site, max: number) => (typeof raw?.[key] === "string" ? String(raw[key]).trim().slice(0, max) : "");
  return {
    line: words("line", 140), about: words("about", 2000), principal: words("principal", 80), message: words("message", 1500), facilities: words("facilities", 1200), results: words("results", 1200),
    timings: words("timings", 200), address: words("address", 300), phone: words("phone", 20), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(words("email", 120)) ? words("email", 120) : "", map: mapLink(words("map", 400)),
    admission: raw?.admission !== false, admissionNote: words("admissionNote", 300), notices: raw?.notices === true,
    photos: (Array.isArray(raw?.photos) ? raw.photos : []).filter((id): id is string => typeof id === "string" && id.length < 80).slice(0, 12),
  };
}
export const themeOf = (value: string): Theme => (value in THEMES ? (value as Theme) : "green");
