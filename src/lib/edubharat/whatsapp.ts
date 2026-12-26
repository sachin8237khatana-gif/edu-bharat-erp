/** The words, times and rules of WhatsApp updates. Only absence and fees go on WhatsApp; everything else stays in the app. No keys and no database here, so the phone and the server can both use it. */
export type WaLang = "en" | "hi";
export const WA_KINDS = ["absent", "corrected", "receipt", "fee"] as const;
export type WaKind = (typeof WA_KINDS)[number];

type Wording = { body: string; sample: string[] };
type Kind = {
  title: [string, string]; when: [string, string]; name: string;
  /** Lower goes first when Meta's daily limit is short. */
  priority: number;
  /** Hours after which the message is no longer worth sending. */
  hours: number;
  /** The parent's own switch for this kind of alert. */
  flag: "notify_attendance" | "notify_fees";
  en: Wording; hi: Wording;
};

/**
 * Meta's rules for the wording: it may not begin or end with a blank, two blanks may not touch, and the fixed words must say what the message is.
 * Changing a body here needs a new name, because Meta approves each wording once.
 */
export const WA: Record<WaKind, Kind> = {
  absent: {
    title: ["Child is absent", "बच्चा अनुपस्थित"], when: ["2 minutes after the teacher marks it", "शिक्षक के निशान लगाने के 2 मिनट बाद"], name: "eb_absent_v1", priority: 1, hours: 10, flag: "notify_attendance",
    en: { body: "Namaste from {{1}}. {{2}} of class {{3}} is marked absent today, {{4}}. If this is not right, please call the school office.", sample: ["Kalyan Vidya Mandir", "Aanya Sharma", "5 A", "26 December"] },
    hi: { body: "नमस्ते, {{1}} से। कक्षा {{3}} के विद्यार्थी {{2}} आज {{4}} को अनुपस्थित हैं। यह सही न हो तो कृपया स्कूल के दफ़्तर में फ़ोन करें।", sample: ["कल्याण विद्या मंदिर", "आन्या शर्मा", "5 A", "26 दिसंबर"] },
  },
  corrected: {
    title: ["Absent mark was a mistake", "अनुपस्थित ग़लती से लगा"], when: ["When the mark is changed after the message went", "संदेश जाने के बाद निशान बदलने पर"], name: "eb_absent_corrected_v1", priority: 1, hours: 10, flag: "notify_attendance",
    en: { body: "Namaste from {{1}}. This is a correction. {{2}} of class {{3}} is in school today, {{4}}. Please ignore the earlier absent message.", sample: ["Kalyan Vidya Mandir", "Aanya Sharma", "5 A", "26 December"] },
    hi: { body: "नमस्ते, {{1}} से। यह सुधार है। कक्षा {{3}} के विद्यार्थी {{2}} आज {{4}} को स्कूल में हैं। अनुपस्थित वाले पिछले संदेश पर ध्यान न दें।", sample: ["कल्याण विद्या मंदिर", "आन्या शर्मा", "5 A", "26 दिसंबर"] },
  },
  receipt: {
    title: ["Fee receipt", "फीस की रसीद"], when: ["As soon as the office marks the fee paid", "दफ़्तर के फीस जमा करते ही"], name: "eb_fee_receipt_v1", priority: 2, hours: 72, flag: "notify_fees",
    en: { body: "Namaste from {{1}}. The fee of {{2}} is received. Fee: {{3}}. Amount: {{4}}. Receipt number: {{5}}. Open the receipt here: {{6}} Thank you.", sample: ["Kalyan Vidya Mandir", "Aanya Sharma", "December fee", "Rs 1,500", "R-1042", "https://edu-bharat.example/receipt/abc"] },
    hi: { body: "नमस्ते, {{1}} से। {{2}} की फीस जमा हो गई है। फीस: {{3}}। रक़म: {{4}}। रसीद नंबर: {{5}}। रसीद यहाँ खोलें: {{6}} धन्यवाद।", sample: ["कल्याण विद्या मंदिर", "आन्या शर्मा", "दिसंबर की फीस", "Rs 1,500", "R-1042", "https://edu-bharat.example/receipt/abc"] },
  },
  fee: {
    title: ["Fee is due", "फीस बाक़ी"], when: ["When a fee is made, 3 days before, on the last date, and 7 days after", "फीस बनने पर, 3 दिन पहले, आख़िरी तारीख़ को, और 7 दिन बाद"], name: "eb_fee_due_v1", priority: 5, hours: 48, flag: "notify_fees",
    en: { body: "Namaste from {{1}}. A fee of {{2}}, class {{3}}, is due. Fee: {{4}}. Amount: {{5}}. Last date: {{6}}. If you have already paid, please tell the school office.", sample: ["Kalyan Vidya Mandir", "Aanya Sharma", "5 A", "January fee", "Rs 1,500", "10 January"] },
    hi: { body: "नमस्ते, {{1}} से। कक्षा {{3}} के विद्यार्थी {{2}} की फीस बाक़ी है। फीस: {{4}}। रक़म: {{5}}। आख़िरी तारीख़: {{6}}। जमा कर चुके हों तो कृपया स्कूल के दफ़्तर को बताएँ।", sample: ["कल्याण विद्या मंदिर", "आन्या शर्मा", "5 A", "जनवरी की फीस", "Rs 1,500", "10 जनवरी"] },
  },
};
export const WA_FOOTER: Record<WaLang, string> = { en: "To stop these messages, reply STOP", hi: "ये संदेश बंद करने के लिए STOP लिखें" };

/** Meta refuses a value with a new line, a tab or a run of spaces, and an empty one. A value's own full stop would double the wording's. */
export function waValue(value: unknown, max = 60): string {
  const flat = String(value ?? "").replace(/\s+/g, " ").trim();
  const short = flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
  return short.replace(/[.।]+$/, "") || "-";
}

export function waText(kind: WaKind, lang: WaLang, values: string[]): string {
  return WA[kind][lang].body.replace(/\{\{(\d+)\}\}/g, (_, at: string) => values[Number(at) - 1] ?? "");
}

/** What the app sends to Meta to ask for one wording. */
export function waTemplate(kind: WaKind, lang: WaLang) {
  const { name } = WA[kind];
  const { body, sample } = WA[kind][lang];
  return { name, language: lang, category: "UTILITY", components: [{ type: "BODY", text: body, example: { body_text: [sample] } }, { type: "FOOTER", text: WA_FOOTER[lang] }] };
}

export function tenDigits(raw: unknown): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  const ten = digits.length === 10 ? digits : digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : "";
  return /^[6-9]/.test(ten) ? ten : "";
}

const INDIA = 330 * 60_000;
export const OPEN_HOUR = 7;
export const CLOSE_HOUR = 21;
const inIndia = (at: Date) => new Date(at.getTime() + INDIA);
export const indiaDay = (at: Date) => inIndia(at).toISOString().slice(0, 10);
export const indiaHour = (at: Date) => inIndia(at).getUTCHours() + inIndia(at).getUTCMinutes() / 60;

/** No message goes between 9 at night and 7 in the morning. It waits for the morning. */
export function waOpen(at: Date): Date {
  const hour = indiaHour(at);
  if (hour >= OPEN_HOUR && hour < CLOSE_HOUR) return at;
  const local = inIndia(at);
  if (hour >= CLOSE_HOUR) local.setUTCDate(local.getUTCDate() + 1);
  local.setUTCHours(OPEN_HOUR, 0, 0, 0);
  return new Date(local.getTime() - INDIA);
}

export function waDay(day: string, lang: WaLang): string {
  const date = new Date(`${day.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
}

/**
 * What to do after Meta says no.
 * later: Meta is busy, try again. stop: the key, the number or the payment is wrong, so every message would fail. drop: this one message cannot go.
 */
export function waRefusal(httpStatus: number, code: number): "later" | "stop" | "drop" {
  if ([190, 10, 200, 131005, 131031, 131042, 131045, 133010, 368].includes(code) || httpStatus === 401) return "stop";
  if ([4, 80007, 130429, 131048, 131056, 131000, 131016, 1, 2].includes(code) || httpStatus === 429 || httpStatus >= 500) return "later";
  return "drop";
}

const STEPS = ["sent", "delivered", "read"];
/** Reports can come late or twice. A message never goes back from read to delivered. */
export function waMoves(from: string, to: string): boolean {
  if (to === "failed") return from === "sent";
  return STEPS.includes(to) && STEPS.includes(from) && STEPS.indexOf(to) > STEPS.indexOf(from);
}

/** STOP and START in the ways a parent may write them. Anything longer is an ordinary message. */
export function waWish(message: string): "stop" | "start" | null {
  const word = message.trim().toLowerCase().replace(/[.!।]/g, "");
  if (["stop", "stop all", "unsubscribe", "band", "band karo", "band kare", "band karen", "बंद", "बंद करो", "बंद करें", "स्टॉप", "रोको"].includes(word)) return "stop";
  if (["start", "chalu", "chalu karo", "shuru", "चालू", "चालू करो", "चालू करें", "शुरू", "स्टार्ट"].includes(word)) return "start";
  return null;
}
