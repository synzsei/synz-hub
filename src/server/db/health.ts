import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import {
  currentEnvironment,
  type EnvironmentName,
  readEnvironment,
} from "./environment.ts";
import { getDatabase } from "./index.ts";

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

/** Checks the app's own database. */
export async function checkAppDatabase(): Promise<DatabaseHealth> {
  try {
    return await checkDatabase(getDatabase(), currentEnvironment());
  } catch (error) {
    console.error("Health check failed:", error);
    return "unreachable";
  }
}
