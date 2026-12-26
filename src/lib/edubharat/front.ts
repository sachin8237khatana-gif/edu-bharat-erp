/** What the first page shows that only the platform owner can decide. Nothing here is made up: an empty value stays empty on the page. */
export const PLAN_IDS = ["basic", "standard", "premium"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type Quote = { words: string; name: string; role: string; school: string };
export type FrontSettings = { whatsapp: string; phone: string; email: string; address: string; prices: Record<PlanId, { price: string; note: string }>; quotes: Quote[] };

const text = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
/** Ten digits, however the owner types them. */
export function mobile(value: unknown): string {
  const digits = String(value ?? "").replace(/\D/g, "").replace(/^(0|91)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : "";
}

export function readFront(value: unknown): FrontSettings {
  let raw: Record<string, unknown> = {};
  try { const data: unknown = typeof value === "string" ? JSON.parse(value || "{}") : value; if (data && typeof data === "object" && !Array.isArray(data)) raw = data as Record<string, unknown>; } catch { /* A broken value reads as nothing set. */ }
  const prices = (raw.prices ?? {}) as Record<string, { price?: unknown; note?: unknown } | undefined>;
  const email = text(raw.email, 120);
  return {
    whatsapp: mobile(raw.whatsapp), phone: text(raw.phone, 20).replace(/[^\d+ -]/g, ""), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "", address: text(raw.address, 160),
    prices: Object.fromEntries(PLAN_IDS.map((id) => [id, { price: text(prices[id]?.price, 24), note: text(prices[id]?.note, 60) }])) as FrontSettings["prices"],
    quotes: (Array.isArray(raw.quotes) ? raw.quotes as Partial<Quote>[] : []).map((row) => ({ words: text(row?.words, 320), name: text(row?.name, 60), role: text(row?.role, 60), school: text(row?.school, 80) })).filter((row) => row.words && row.name && row.school).slice(0, 6),
  };
}
