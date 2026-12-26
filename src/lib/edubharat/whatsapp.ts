/** The words, times and rules of WhatsApp updates. No keys and no database here, so the phone and the server can both use it. */
export type WaLang = "en" | "hi";
export const WA_KINDS = ["absent", "corrected", "receipt", "fee", "notice", "homework", "marks", "leave", "live", "message"] as const;
export type WaKind = (typeof WA_KINDS)[number];

type Wording = { body: string; sample: string[] };
type Kind = {
  title: [string, string]; when: [string, string]; name: string;
  /** Lower goes first when Meta's daily limit is short. */
  priority: number;
  /** Hours after which the message is no longer worth sending. */
  hours: number;
  /** The parent's own switch for this kind of alert, where there is one. */
  flag?: "notify_attendance" | "notify_fees" | "notify_homework" | "notify_exams";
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
  notice: {
    title: ["School notice", "स्कूल की सूचना"], when: ["When the office publishes a notice", "दफ़्तर के सूचना डालने पर"], name: "eb_notice_v1", priority: 4, hours: 48,
    en: { body: "Namaste from {{1}}. The school has a notice for parents. Subject: {{2}}. Notice: {{3}}. Please call the school office for any question.", sample: ["Kalyan Vidya Mandir", "Parent meeting", "Parents of class 5 are asked to come on Friday at 4:30 pm"] },
    hi: { body: "नमस्ते, {{1}} से। अभिभावकों के लिए स्कूल की सूचना है। विषय: {{2}}। सूचना: {{3}}। कुछ पूछना हो तो कृपया स्कूल के दफ़्तर में फ़ोन करें।", sample: ["कल्याण विद्या मंदिर", "अभिभावक बैठक", "कक्षा 5 के अभिभावक शुक्रवार शाम 4:30 बजे आएँ"] },
  },
  homework: {
    title: ["Today's homework", "आज का गृहकार्य"], when: ["Once in the evening, all subjects together", "शाम को एक बार, सारे विषय एक साथ"], name: "eb_homework_v1", priority: 6, hours: 5, flag: "notify_homework",
    en: { body: "Namaste from {{1}}. Homework given today to {{2}}, class {{3}}: {{4}}. The full homework is in the school app.", sample: ["Kalyan Vidya Mandir", "Aanya Sharma", "5 A", "Mathematics, sums 1 to 5 (by 28 December)"] },
    hi: { body: "नमस्ते, {{1}} से। कक्षा {{3}} के विद्यार्थी {{2}} को आज मिला गृहकार्य: {{4}}। पूरा गृहकार्य स्कूल के ऐप में है।", sample: ["कल्याण विद्या मंदिर", "आन्या शर्मा", "5 A", "गणित, सवाल 1 से 5 (28 दिसंबर तक)"] },
  },
  marks: {
    title: ["Marks", "अंक"], when: ["When the teacher ticks “tell the parents”", "शिक्षक के “अभिभावकों को बताएँ” चुनने पर"], name: "eb_marks_v1", priority: 5, hours: 48, flag: "notify_exams",
    en: { body: "Namaste from {{1}}. Marks of {{2}}, class {{3}}. Test: {{4}}. Marks: {{5}} out of {{6}}. The full report is in the school app.", sample: ["Kalyan Vidya Mandir", "Aanya Sharma", "5 A", "Science, Weekly test 4", "24", "30"] },
    hi: { body: "नमस्ते, {{1}} से। कक्षा {{3}} के विद्यार्थी {{2}} के अंक। परीक्षा: {{4}}। अंक: {{6}} में से {{5}}। पूरी रिपोर्ट स्कूल के ऐप में है।", sample: ["कल्याण विद्या मंदिर", "आन्या शर्मा", "5 A", "विज्ञान, साप्ताहिक परीक्षा 4", "24", "30"] },
  },
  leave: {
    title: ["Answer to a leave note", "छुट्टी का जवाब"], when: ["When the school says yes or no", "स्कूल के हाँ या ना कहने पर"], name: "eb_leave_v1", priority: 3, hours: 48,
    en: { body: "Namaste from {{1}}. The leave note for {{2}}, from {{3}} to {{4}}, is {{5}}. Please call the school office for any question.", sample: ["Kalyan Vidya Mandir", "Aanya Sharma", "28 December", "29 December", "approved"] },
    hi: { body: "नमस्ते, {{1}} से। {{2}} की {{3}} से {{4}} तक की छुट्टी: {{5}}। कुछ पूछना हो तो कृपया स्कूल के दफ़्तर में फ़ोन करें।", sample: ["कल्याण विद्या मंदिर", "आन्या शर्मा", "28 दिसंबर", "29 दिसंबर", "मंज़ूर"] },
  },
  live: {
    title: ["Live class", "लाइव कक्षा"], when: ["When the teacher plans a class", "शिक्षक के कक्षा तय करने पर"], name: "eb_live_class_v1", priority: 3, hours: 24,
    en: { body: "Namaste from {{1}}. A live class is set for class {{2}}. Subject: {{3}}. Time: {{4}}. Please join it from the school app.", sample: ["Kalyan Vidya Mandir", "10", "Science", "28 December, 5:00 pm"] },
    hi: { body: "नमस्ते, {{1}} से। कक्षा {{2}} की लाइव कक्षा तय हुई है। विषय: {{3}}। समय: {{4}}। कृपया स्कूल के ऐप से जुड़ें।", sample: ["कल्याण विद्या मंदिर", "10", "विज्ञान", "28 दिसंबर, शाम 5:00"] },
  },
  message: {
    title: ["Message about one child", "एक बच्चे के बारे में संदेश"], when: ["When the office or teacher writes in Messages", "दफ़्तर या शिक्षक के संदेश लिखने पर"], name: "eb_message_v1", priority: 3, hours: 48,
    en: { body: "Namaste from {{1}}. The school has written to you about {{2}}. Message: {{3}}. You can reply in the school app.", sample: ["Kalyan Vidya Mandir", "Aanya Sharma", "Please send her maths notebook tomorrow"] },
    hi: { body: "नमस्ते, {{1}} से। स्कूल ने {{2}} के बारे में आपको लिखा है। संदेश: {{3}}। जवाब स्कूल के ऐप में दे सकते हैं।", sample: ["कल्याण विद्या मंदिर", "आन्या शर्मा", "कल उसकी गणित की कॉपी भेज दें"] },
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
