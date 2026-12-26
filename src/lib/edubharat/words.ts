/** Hindi by its English. A key may hold {0}, {1}, which stand for values. */
export type Words = Record<string, string>;

export function fillWords(text: string, values: unknown[]): string {
  return values.length ? text.replace(/\{(\d)\}/g, (whole, at: string) => { const value = values[Number(at)]; return value === undefined ? whole : value === null || value === false || value === true ? "" : String(value); }) : text;
}

/** The lines the app itself writes into notices and recent activity. Only these are read back, so a teacher's own words are never changed. */
export const NOTE_LINES = [
  "{0}: present", "{0}: absent", "{0}: late", "{0}: marked present", "{0}: marked absent", "{0}: marked late", "{0} marks saved", "{0} to {1}: approved", "{0} to {1}: not approved",
  "Homework for class {0}: {1}", "Notice: {0}", "Fee recorded: {0}", "Exam for class {0}: {1}", "Student admitted in class {0}", "Bus route saved: {0}", "Admission approved: {0}",
  "Register scan confirmed, {0} students saved", "{0} students marked present", "Paper uploaded: {0}", "{0}: Rs {1}, last date {2}", "{0}: Rs {1}. Still due: Rs {2}.",
  "{0}: the teacher is writing now.", "{0} is ready to open.", "{0}: marks are ready.", "{0} is live now. Open Live classes to join.", "Message about {0}, class {1}", "{0}: {1} to {2}",
];

type Shape = [RegExp, string];
const long = (key: string) => key.replace(/\{\d\}/g, "").replace(/[^A-Za-z]/g, "").length;
// The most exact sentence is tried first, so "{0} of {1}" cannot take a longer one.
const shape = (list: Words, keys: string[]): Shape[] => keys.filter((key) => key in list).sort((a, b) => long(b) - long(a))
  .map((key) => [new RegExp(`^${key.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{(\d)\}/g, "(?<v$1>.+?)")}$`, "s"), list[key]!]);
const made = new WeakMap<Words, { note: Shape[]; all: Shape[] }>();
function shapesOf(list: Words) {
  let known = made.get(list);
  if (!known) {
    known = { note: shape(list, NOTE_LINES), all: shape(list, Object.keys(list).filter((key) => /\{\d\}/.test(key) && long(key) > 5)) };
    made.set(list, known);
  }
  return known;
}

/** Spaces at the ends are kept, so a piece of a sentence still joins its neighbours. finished: the values are already in the text. */
export function findWords(list: Words, text: string, finished?: "note" | "all"): string | null {
  const key = text.trim();
  if (!key) return null;
  const put = (hindi: string) => text.slice(0, text.indexOf(key)) + hindi + text.slice(text.indexOf(key) + key.length);
  if (Object.hasOwn(list, key)) return put(list[key]!);
  if (!finished) return null;
  for (const [pattern, hindi] of shapesOf(list)[finished]) {
    const got = pattern.exec(key);
    if (got) return put(hindi.replace(/\{(\d)\}/g, (_, at: string) => got.groups?.[`v${at}`] ?? ""));
  }
  return null;
}
