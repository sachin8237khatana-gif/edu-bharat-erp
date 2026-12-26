import type { Attendance } from "./types";

type Entry = { row: Attendance | null; saved: Attendance | null; turn: number; open: number; done: number; tail: Promise<unknown> };

const keyOf = (row: Attendance) => `${row.learnerId}:${row.day}`;

/**
 * Attendance that shows on the tap. The server is told behind it: one mark at a time for each child, and only the
 * newest one if the teacher has already changed it again. A refused mark goes back to the last one that was saved.
 */
export class MarkLine<Reply> {
  private entries = new Map<string, Entry>();
  private readonly send: (row: Attendance) => Promise<Reply>;
  private readonly show: (at: Attendance, row: Attendance | null) => void;
  private readonly waits: (error: unknown) => boolean;

  /** `waits` is true for an error after which the mark still stands, because it waits on the phone for the network. */
  constructor(send: (row: Attendance) => Promise<Reply>, show: (at: Attendance, row: Attendance | null) => void, waits: (error: unknown) => boolean = () => false) {
    this.send = send;
    this.show = show;
    this.waits = waits;
  }

  /** `known` is the mark on the screen before the tap. */
  async tap(row: Attendance, known: Attendance | null): Promise<Reply | null> {
    const key = keyOf(row);
    const entry = this.entries.get(key) ?? { row: null, saved: known, turn: 0, open: 0, done: 0, tail: Promise.resolve() };
    this.entries.set(key, entry);
    entry.row = row;
    const turn = ++entry.turn;
    entry.open += 1;
    this.show(row, row);
    const run = entry.tail.then(async () => {
      if (entry.turn !== turn) return null;
      const reply = await this.send(row);
      entry.saved = row;
      return reply;
    });
    entry.tail = run.catch(() => undefined);
    try {
      return await run;
    } catch (error) {
      if (entry.turn === turn) {
        if (this.waits(error)) entry.done = Infinity;
        else { entry.row = entry.saved; this.show(row, entry.saved); }
      }
      throw error;
    } finally {
      entry.open -= 1;
      if (entry.done !== Infinity) entry.done = Date.now();
    }
  }

  /** A mark made without a network. It is shown, and stands until settled(). */
  hold(row: Attendance, known: Attendance | null) {
    const entry = this.entries.get(keyOf(row));
    this.entries.set(keyOf(row), { turn: 0, open: 0, tail: Promise.resolve(), saved: known, ...entry, row, done: Infinity });
    this.show(row, row);
  }

  /** The server's list, with the marks it could not know about yet when it was asked for. */
  over(list: Attendance[], asked: number): Attendance[] {
    const newer = new Map([...this.entries].filter(([, entry]) => entry.open > 0 || entry.done >= asked));
    if (!newer.size) return list;
    return [...list.filter((row) => !newer.has(keyOf(row))), ...[...newer.values()].flatMap((entry) => (entry.row ? [entry.row] : []))];
  }

  /** The marks that waited for the network have been sent. */
  settled() {
    for (const [key, entry] of this.entries) if (!entry.open) this.entries.delete(key);
  }
}
