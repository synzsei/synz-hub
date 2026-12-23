import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { environment, type environmentNames } from "./schema.ts";

export type EnvironmentName = (typeof environmentNames)[number];

/** The environment this code is running in. Vercel previews count as development. */
export function currentEnvironment(): EnvironmentName {
  return process.env.VERCEL_ENV === "production" ? "production" : "development";
}

/** The environment a database belongs to, or null if it has never been migrated. */
export async function readEnvironment(
  db: NodePgDatabase,
): Promise<EnvironmentName | null> {
  const found = await db.execute<{ exists: boolean }>(
    sql`select to_regclass('public.environment') is not null as "exists"`,
  );
  if (!found.rows[0]?.exists) return null;

  const [row] = await db.select({ name: environment.name }).from(environment);
  return row?.name ?? null;
}
