import ws from "ws";
import { neon, neonConfig, Pool } from "@neondatabase/serverless";

neonConfig.webSocketConstructor = ws;
// Pool.query uses HTTPS to the Neon pooler. Sessions (auth, migrations) use
// the same host over a websocket. Both stay on port 443, not TCP 5432.
neonConfig.poolQueryViaFetch = true;

/** @param {string} raw */
export function neonConnectionString(raw) {
  try {
    const value = new URL(raw);
    value.searchParams.delete("channel_binding");
    return value.toString();
  } catch {
    return raw;
  }
}

/** Many statements in one HTTPS request, run in order in one transaction. */
/** @param {string} connectionString */
export function neonBatch(connectionString) {
  const run = neon(neonConnectionString(connectionString));
  /** @param {{ text: string; params: unknown[] }[]} list @returns {Promise<Record<string, unknown>[][]>} */
  return (list) => run.transaction(list.map((item) => run.query(item.text, item.params)));
}

/** @param {string} connectionString @param {Record<string, unknown>} [options] */
export function neonPool(connectionString, options = {}) {
  return new Pool({ connectionString: neonConnectionString(connectionString), ...options });
}
