/** Makes a school's week by rules: a teacher is never in two classes at once, and no subject is taught all day. */

export type Teacher = { id: string; subjects: string; classes: string };
export type ClassPlan = { label: string; subjects: string[] };
export type Lesson = { classLabel: string; weekday: number; period: number; subject: string; staffId: string };
export type Made = { lessons: Lesson[]; missing: { classLabel: string; subject: string }[]; noTeacher: number };

const DAYS = [1, 2, 3, 4, 5, 6];
/** "Math", "Maths" and "Mathematics" are one subject; "Science" and "Social Science" are not. */
const key = (name: string) => name.trim().toLowerCase().replace(/[^\p{L}\p{M}]/gu, "").slice(0, 4);
const heavy = /math|scien|english|hindi|phys|chem|bio|गणित|विज्ञान|हिं|अंग्रे/i;

function teaches(teacher: Teacher, label: string, subject: string): boolean {
  const classes = teacher.classes.trim();
  if (classes && classes !== "*" && !classes.split(",").map((part) => part.trim()).includes(label)) return false;
  const list = teacher.subjects.split(/[,/&]| and /).map(key).filter(Boolean);
  return list.includes("all") || list.includes(key(subject));
}

/** How many times each subject comes in a week. Main subjects come more often, and the total fills the week exactly. */
export function share(subjects: string[], places: number): Map<string, number> {
  const weight = (name: string) => (heavy.test(name) && !/social/i.test(name) ? 3 : 2);
  const sum = subjects.reduce((all, name) => all + weight(name), 0);
  const rows = subjects.map((name) => ({ name, exact: (places * weight(name)) / sum }));
  const out = new Map(rows.map((row) => [row.name, Math.floor(row.exact)]));
  let left = places - [...out.values()].reduce((all, n) => all + n, 0);
  for (const row of [...rows].sort((a, b) => b.exact % 1 - a.exact % 1)) if (left > 0) { out.set(row.name, out.get(row.name)! + 1); left -= 1; }
  return out;
}

function random(seed: number) {
  let state = (seed >>> 0) || 1;
  return () => { state = (state + 0x6d2b79f5) | 0; let x = Math.imul(state ^ (state >>> 15), 1 | state); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

export function makeWeek(classes: ClassPlan[], teachers: Teacher[], periods: number, seed: number, tries = 60): Made {
  const next = random(seed);
  const places = DAYS.length * periods;
  const needs = classes.filter((row) => row.subjects.length).map((row) => ({ label: row.label, need: share(row.subjects, places) }));
  const missing = needs.flatMap((row) => [...row.need.keys()].filter((subject) => !teachers.some((teacher) => teaches(teacher, row.label, subject))).map((subject) => ({ classLabel: row.label, subject })));
  let best: Lesson[] = [];
  let bestScore = Infinity;
  for (let turn = 0; turn < tries && bestScore > 0; turn += 1) {
    // One teacher keeps a subject in a class for the whole week. The subjects with the fewest teachers choose first.
    const load = new Map<string, number>();
    const who = new Map<string, string>();
    const pairs = needs.flatMap((row) => [...row.need].map(([subject, n]) => ({ label: row.label, subject, n, can: teachers.filter((teacher) => teaches(teacher, row.label, subject)) })));
    for (const pair of pairs.sort((a, b) => a.can.length - b.can.length || b.n - a.n || next() - 0.5)) {
      const chosen = [...pair.can].sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0) || next() - 0.5)[0];
      if (!chosen) continue;
      who.set(`${pair.label}|${pair.subject}`, chosen.id);
      load.set(chosen.id, (load.get(chosen.id) ?? 0) + pair.n);
    }
    const left = new Map(needs.map((row) => [row.label, new Map(row.need)]));
    const lessons: Lesson[] = [];
    let score = 0;
    for (const weekday of DAYS) {
      const today = new Map<string, number>();
      for (let period = 1; period <= periods; period += 1) {
        const busy = new Set<string>();
        // The class whose waiting subjects have the most crowded teachers goes first.
        const order = needs.map((row) => ({ row, at: next() + Math.max(0, ...[...left.get(row.label)!].filter(([, n]) => n > 0).map(([subject]) => (load.get(who.get(`${row.label}|${subject}`) ?? "") ?? 0) / places)) })).sort((a, b) => b.at - a.at);
        for (const { row } of order) {
          const wait = left.get(row.label)!;
          const most = (subject: string) => Math.ceil((row.need.get(subject) ?? 0) / DAYS.length);
          const open = [...wait].filter(([, n]) => n > 0).map(([subject, n]) => {
            const staffId = who.get(`${row.label}|${subject}`) ?? "";
            const taught = today.get(`${row.label}|${subject}`) ?? 0;
            const crowd = (load.get(staffId) ?? 0) / places;
            return { subject, staffId, taught, free: !staffId || !busy.has(staffId), rank: n / (row.need.get(subject) || 1) + crowd * 1.5 - (taught >= most(subject) ? 5 : 0) - (lessons.at(-1)?.subject === subject ? 0.2 : 0) + next() * 0.35 };
          });
          const pick = open.filter((item) => item.free).sort((a, b) => b.rank - a.rank)[0] ?? open.sort((a, b) => b.rank - a.rank)[0];
          if (!pick) continue;
          const staffId = pick.free ? pick.staffId : (teachers.find((teacher) => !busy.has(teacher.id) && teaches(teacher, row.label, pick.subject))?.id ?? "");
          if (staffId) busy.add(staffId); else if (pick.staffId) score += 3;
          if (pick.taught >= most(pick.subject)) score += 1;
          wait.set(pick.subject, wait.get(pick.subject)! - 1);
          today.set(`${row.label}|${pick.subject}`, pick.taught + 1);
          lessons.push({ classLabel: row.label, weekday, period, subject: pick.subject, staffId });
        }
      }
    }
    if (score < bestScore) { bestScore = score; best = lessons; }
  }
  return { lessons: best, missing, noTeacher: best.filter((row) => !row.staffId).length };
}

/** "08:00" plus the periods before it and the break. */
export function periodTimes(start: string, minutes: number, breakAfter: number, breakMinutes: number, periods: number): { from: string; to: string }[] {
  const [h, m] = start.split(":").map(Number);
  const clock = (value: number) => `${String(Math.floor(value / 60) % 24).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  let at = (h ?? 8) * 60 + (m ?? 0);
  return Array.from({ length: periods }, (_, index) => { const row = { from: clock(at), to: clock(at + minutes) }; at += minutes + (index + 1 === breakAfter ? breakMinutes : 0); return row; });
}
