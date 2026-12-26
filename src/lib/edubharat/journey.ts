/** Words and small rules for the road from an enquiry to a transfer certificate. */

export const FORM_STATUS = ["new", "pending", "documents", "waiting", "approved", "rejected", "withdrawn"] as const;
export type FormStatus = (typeof FORM_STATUS)[number];
export const PAPER_KINDS = { photo: ["Child's photo", "बच्चे की फ़ोटो"], birth_certificate: ["Birth certificate", "जन्म प्रमाणपत्र"], marksheet: ["Last marksheet", "पिछली अंकतालिका"], tc: ["Transfer certificate", "टीसी"] } as const;
export type PaperKind = keyof typeof PAPER_KINDS;

export const ENQUIRY_STATUS = ["new", "call", "visit", "form", "lost"] as const;
export const CERTIFICATES = ["tc", "bonafide", "character", "fee"] as const;
export type CertificateKind = (typeof CERTIFICATES)[number];

const ONES = ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth", "Thirteenth", "Fourteenth", "Fifteenth", "Sixteenth", "Seventeenth", "Eighteenth", "Nineteenth"];
const COUNT = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const two = (n: number) => (n < 20 ? COUNT[n]! : [TENS[Math.floor(n / 10)], COUNT[n % 10]].filter(Boolean).join(" "));

/** 2014-05-12 as "Twelfth May Two Thousand Fourteen". A transfer certificate carries the birth date in words so nobody can change a digit. */
export function dateWords(day: string): string {
  const match = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const name = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][month - 1];
  if (!name || date < 1 || date > 31) return "";
  const nth = date < 20 ? ONES[date]! : date === 20 ? "Twentieth" : date === 30 ? "Thirtieth" : `${TENS[Math.floor(date / 10)]} ${ONES[date % 10]}`;
  const age = year < 2000 ? `Nineteen ${two(year % 100) || "Hundred"}` : `Two Thousand ${two(year % 100)}`.trim();
  return `${nth} ${name} ${age}`;
}

export type CertificateFacts = {
  number: string; on: string; school: string; address: string; board: string; affiliation: string; udise: string; year: string;
  name: string; father: string; mother: string; dob: string; admissionNo: string; admittedOn: string; classLabel: string; section: string; rollNo: string; category: string;
  came: number; marked: number; paidPaise: number; paidFrom: string; paidTo: string;
  leavingOn: string; reason: string; conduct: string; result: string; purpose: string;
};

/** The money year that a day falls in: April to March. */
export function moneyYear(day: string): [string, string] {
  const year = Number(day.slice(0, 4)) - (Number(day.slice(5, 7)) < 4 ? 1 : 0);
  return [`${year}-04-01`, `${year + 1}-03-31`];
}
