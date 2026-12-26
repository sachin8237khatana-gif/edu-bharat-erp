/**
 * Kysely dialect for Better Auth on Neon that asks over HTTPS, the same way the rest of the app does.
 *
 * Handed the pool itself, Kysely opens a websocket for every sign-in and every session check. That costs five or six
 * extra trips to the database, and a socket left over from a server that went to sleep fails the next sign-in.
 * Only an interactive transaction needs a real session, so only that opens one.
 */
import type { Pool, PoolClient } from "@neondatabase/serverless";
import { CompiledQuery, type DatabaseConnection, type Dialect, type Driver, type Kysely, PostgresAdapter, PostgresIntrospector, PostgresQueryCompiler, type QueryResult, type TransactionSettings } from "kysely";

export function neonDialect(pool: Pool): Dialect {
  return {
    createAdapter: () => new PostgresAdapter(),
    createDriver: () => new NeonDriver(pool),
    createQueryCompiler: () => new PostgresQueryCompiler(),
    createIntrospector: (db: Kysely<unknown>) => new PostgresIntrospector(db),
  };
}

class NeonConnection implements DatabaseConnection {
  session: PoolClient | null = null;
  constructor(readonly pool: Pool) {}

  async executeQuery<O>(query: CompiledQuery): Promise<QueryResult<O>> {
    const result = await (this.session ?? this.pool).query(query.sql, [...query.parameters]);
    const changed = result.command === "INSERT" || result.command === "UPDATE" || result.command === "DELETE" || result.command === "MERGE";
    return { rows: (result.rows ?? []) as O[], ...(changed ? { numAffectedRows: BigInt(result.rowCount ?? 0) } : {}) };
  }

  // eslint-disable-next-line require-yield
  async *streamQuery<O>(): AsyncIterableIterator<QueryResult<O>> {
    throw new Error("Streaming is not used by sign-in.");
  }
}

class NeonDriver implements Driver {
  constructor(private readonly pool: Pool) {}
  async init() {}
  async acquireConnection() { return new NeonConnection(this.pool); }
  async beginTransaction(connection: DatabaseConnection, settings: TransactionSettings) {
    const own = connection as NeonConnection;
    own.session = await this.pool.connect();
    await own.executeQuery(CompiledQuery.raw(settings.isolationLevel ? `start transaction isolation level ${settings.isolationLevel}` : "begin"));
  }
  async commitTransaction(connection: DatabaseConnection) { await connection.executeQuery(CompiledQuery.raw("commit")); }
  async rollbackTransaction(connection: DatabaseConnection) { await connection.executeQuery(CompiledQuery.raw("rollback")); }
  async releaseConnection(connection: DatabaseConnection) {
    const own = connection as NeonConnection;
    // true closes the socket. One kept for later would be dead by the time a sleeping server wakes up.
    own.session?.release(true);
    own.session = null;
  }
  async destroy() {}
}
