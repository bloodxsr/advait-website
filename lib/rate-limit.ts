import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

const WINDOW_SECONDS = 15 * 60;
const DEFAULT_MAX_ATTEMPTS = 10;

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export async function consumeRateLimit(
  key: string,
  maxAttempts = DEFAULT_MAX_ATTEMPTS
): Promise<RateLimitResult> {
  const result = await db.execute<{ count: number; retry_after: number }>(sql`
    INSERT INTO login_rate_limits (key, attempt_count, reset_at)
    VALUES (${key}, 1, now() + (${WINDOW_SECONDS} * interval '1 second'))
    ON CONFLICT (key) DO UPDATE
      SET attempt_count = CASE
        WHEN login_rate_limits.reset_at <= now() THEN 1
        ELSE login_rate_limits.attempt_count + 1
      END,
      reset_at = CASE
        WHEN login_rate_limits.reset_at <= now()
          THEN now() + (${WINDOW_SECONDS} * interval '1 second')
        ELSE login_rate_limits.reset_at
      END
    RETURNING attempt_count AS count,
      extract(epoch from (reset_at - now()))::integer AS retry_after
  `);

  const row = result[0];
  if (!row) {
    throw new Error("RATE_LIMIT_STATE_UNAVAILABLE");
  }

  return {
    allowed: Number(row.count) <= maxAttempts,
    retryAfterSeconds: Math.max(Number(row.retry_after), 1),
  };
}
