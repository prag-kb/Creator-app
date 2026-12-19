import pg from "pg";
import { env } from "../config/env.js";

/** One connection pool per process (per serverless instance on Vercel). */
export const pool = new pg.Pool({ connectionString: env.DATABASE_URL });

/** Anything that can run a query: the pool, or a client inside a transaction. */
export type Queryable = Pick<pg.PoolClient, "query">;

/** Postgres error code for a unique-constraint violation (e.g. email or username already taken). */
export const UNIQUE_VIOLATION = "23505";

/** Runs one parameterised statement ($1, $2, …) and returns its rows. Values are never joined into the SQL. */
export async function query<T extends pg.QueryResultRow>(
  text: string,
  params: unknown[] = [],
  db: Queryable = pool,
): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

/** BEGIN … COMMIT around `fn`; ROLLBACK if it throws. The client always goes back to the pool. */
export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/** True when `error` is a Postgres unique-constraint violation. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === UNIQUE_VIOLATION;
}
