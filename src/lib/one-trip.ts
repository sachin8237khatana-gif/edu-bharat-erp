type Statement = { text: string; params: unknown[] };
type Run = <T>(text: string, params: unknown[]) => Promise<T[]>;
type Waiting = Statement & { done: (rows: never[]) => void; fail: (reason: unknown) => void };

/** Only reads. Asking again for these can never do something twice. */
const reads = ({ text }: Statement) => /^\s*(select|with)\b/i.test(text) && !/\b(insert|update|delete|merge|nextval|setval|pg_advisory\w*)\b/i.test(text);
/** The database itself said no. Without a code the question may not have reached it. */
const refused = (error: unknown) => Boolean((error as { code?: unknown } | null)?.code);

/**
 * Statements asked for in the same instant travel to the database together. Without this, a screen that needs thirty
 * lists opens thirty connections; with it, one. They run in the order they were asked, in one transaction.
 *
 * If one of them is refused, the database takes all of them back, so each is then run again on its own and only the bad
 * one fails. After a broken connection only reads are tried once more, because it is not known what a write has done.
 */
export function inOneTrip(single: Run, batch: (list: Statement[]) => Promise<unknown[][]>, most = 40, pause = 150): Run {
  let line: Waiting[] = [];
  const twice = async <T>(list: Statement[], job: () => Promise<T>): Promise<T> => {
    try {
      return await job();
    } catch (error) {
      if (refused(error) || !list.every(reads)) throw error;
      await new Promise((next) => setTimeout(next, pause));
      return job();
    }
  };
  const alone = (item: Waiting) => twice([item], () => single(item.text, item.params)).then((rows) => item.done(rows as never[]), item.fail);
  const send = async (list: Waiting[]) => {
    if (list.length === 1) return alone(list[0]!);
    try {
      const answers = await twice(list, () => batch(list.map(({ text, params }) => ({ text, params }))));
      list.forEach((item, at) => item.done(answers[at] as never[]));
    } catch (error) {
      if (!refused(error)) { for (const item of list) item.fail(error); return; }
      for (const item of list) await alone(item);
    }
  };
  return <T>(text: string, params: unknown[]) => new Promise<T[]>((done, fail) => {
    line.push({ text, params, done: done as Waiting["done"], fail });
    if (line.length > 1) return;
    setImmediate(() => { const all = line; line = []; for (let at = 0; at < all.length; at += most) void send(all.slice(at, at + most)); });
  });
}
