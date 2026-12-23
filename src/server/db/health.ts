import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { type EnvironmentName, readEnvironment } from "./environment.ts";

export type DatabaseHealth =
  "reachable" | "unreachable" | "not migrated" | "wrong environment";

export async function checkDatabase(
  db: NodePgDatabase,
  expected: EnvironmentName,
): Promise<DatabaseHealth> {
  try {
    const actual = await readEnvironment(db);
    if (!actual) return "not migrated";
    return actual === expected ? "reachable" : "wrong environment";
  } catch (error) {
    console.error("Database health check failed:", error);
    return "unreachable";
  }
}
