/** Small rules of the login door that need no database, so they can be tested alone. */

/** Reads a birth date the way schools write it: 2014-05-12, 12/05/2014, 12-5-14, 12.05.2014. Day comes before month. */
export function birthDay(raw: unknown, today = new Date()): string {
  const value = String(raw ?? "").trim().replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966));
  const iso = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  const local = value.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})$/);
  let year: number;
  let month: number;
  let day: number;
  if (iso) [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (local) {
    [day, month, year] = [Number(local[1]), Number(local[2]), Number(local[3])];
    if (local[3]!.length === 2) year += year + 2000 > today.getUTCFullYear() ? 1900 : 2000;
  } else return "";
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
  return date.toISOString().slice(0, 10);
}

/** A register number is compared without spaces and small letters: "sr 12 " and "SR12" are one child. */
export const registerKey = (raw: unknown) => String(raw ?? "").toUpperCase().replace(/\s+/g, "").slice(0, 30);

/** One mobile on many children is nearly always a number the office typed to fill the box, not one family. */
export const FAMILY_MAX = 6;

/** Six digits, never starting with 0, so a phone keyboard cannot drop one. */
export const codeFrom = (bytes: Uint8Array) => String(100_000 + (((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0) % 900_000);
