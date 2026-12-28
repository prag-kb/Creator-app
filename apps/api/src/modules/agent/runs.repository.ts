import { query, withTransaction } from "../../db/pool.js";

// Starts a request and returns its id, or null when this creator has used all requests of today (India time).
export async function startRun(userId: string, limitPerDay: number) {
  let id: string | null = null;
  await withTransaction(async (client) => {
    // This lock makes two requests at once wait for each other, so both can't take the last place.
    await query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [userId], client);
    const [run] = await query<{ id: string }>(
      `INSERT INTO agent_runs (creator_id)
       SELECT $1
        WHERE (SELECT count(*) FROM agent_runs
                WHERE creator_id = $1 AND status <> 'failed'
                  AND started_at >= date_trunc('day', now(), 'Asia/Kolkata')) < $2
       RETURNING id`,
      [userId, limitPerDay],
      client,
    );
    id = run?.id ?? null;
  });
  return id as string | null;
}

export async function finishRun(id: string, status: "finished" | "stopped" | "failed", rounds?: number, tokens?: number) {
  await query("UPDATE agent_runs SET status = $2, rounds = $3, tokens = $4, finished_at = now() WHERE id = $1", [
    id,
    status,
    rounds,
    tokens,
  ]);
}
