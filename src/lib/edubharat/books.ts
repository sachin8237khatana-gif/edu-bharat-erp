/** Pure helpers for textbook PDFs and the call bill. Safe on the phone and the server. */

export const MAX_PDF_BYTES = 100 * 1024 * 1024;
export const MAX_PDF_PAGES = 1500;
export const MAX_CHAPTERS = 60;
/** One read from the book store. A Vercel response body must stay under 4.5 MB. */
export const MAX_READ_BYTES = 1024 * 1024;

export const CLASSES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

/** "1, 15 32" becomes [1, 15, 32]. */
export function parseStarts(text: string): number[] {
  return text.split(/[^0-9]+/).filter(Boolean).map(Number);
}

/** Chapter start pages to page ranges. An empty list is one chapter that covers the whole PDF. */
export function chapterRanges(starts: number[], pageCount: number): { title: string; from: number; to: number }[] {
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > MAX_PDF_PAGES) throw new Error("This PDF has no readable pages, or has too many.");
  const list = starts.length ? starts : [1];
  if (list.length > MAX_CHAPTERS) throw new Error(`Use at most ${MAX_CHAPTERS} chapters.`);
  list.forEach((page, index) => {
    if (!Number.isInteger(page) || page < 1 || page > pageCount) throw new Error(`Chapter start pages must be from 1 to ${pageCount}.`);
    if (index > 0 && page <= list[index - 1]) throw new Error("Write the chapter start pages in order, smallest first.");
  });
  return list.map((from, index) => ({
    title: `अध्याय ${index + 1}`,
    from,
    to: index + 1 < list.length ? list[index + 1] - 1 : pageCount,
  }));
}

/**
 * The classes the office picked for a teacher. "*" is the column default that every new teacher gets,
 * so it means nobody has picked a class yet. It does not mean every class.
 */
export function assignedClassList(raw: string): string[] {
  const parts = raw.split(",").map((part) => part.trim());
  return CLASSES.filter((label) => parts.includes(label));
}

/** Fast2SMS can answer HTTP 200 and still refuse. Only return:true was accepted, and only that is billed. */
export function fast2smsAccepted(httpOk: boolean, body: unknown): boolean {
  if (!httpOk || !body || typeof body !== "object") return false;
  const reply = body as { return?: unknown; numbers?: unknown };
  return reply.return === true && reply.numbers !== 0;
}

export function dayBillText(bill: { calls: number; messages: number; whatsapp?: number; failed: number; amountPaise: number }): string {
  const lines = [`Calls ${bill.calls} · SMS ${bill.messages}${bill.whatsapp ? ` · WhatsApp ${bill.whatsapp}` : ""} · ₹${(bill.amountPaise / 100).toFixed(2)}`];
  if (bill.failed > 0) lines.push(`${bill.failed} failed ${bill.failed === 1 ? "send" : "sends"} at ₹0.`);
  return lines.join(". ");
}
