import pg from "pg";
import { env } from "../config/env.js";

export const pool = new pg.Pool({ connectionString: env.DATABASE_URL });

type Database = Pick<pg.PoolClient, "query">;

// Runs one SQL query and returns the rows.
export async function query<Row extends pg.QueryResultRow>(sql: string, params: unknown[] = [], db: Database = pool) {
  const result = await db.query<Row>(sql, params);
  return result.rows;
}

// Runs several queries as one unit: either all of them are saved, or none.
export async function withTransaction(work: (client: pg.PoolClient) => Promise<void>) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await work(client);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// True when PostgreSQL refused a value because it must be unique, such as an email.
export function isUniqueViolation(error: unknown) {
  return (error as { code?: string } | null)?.code === "23505";
}
