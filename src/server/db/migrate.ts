import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

import { directUrl } from "./connection.ts";
import { type EnvironmentName, readEnvironment } from "./environment.ts";
import { environment } from "./schema.ts";

/** Any fixed number works, as long as every migration run uses the same one. */
const MIGRATION_LOCK = 7_269_001;

/**
 * Applies pending migrations in one transaction, so a failure changes nothing.
 * Refuses to touch a database that belongs to another environment.
 */
export async function migrateDatabase(
  url: string,
  expected: EnvironmentName,
  migrationsFolder = "./drizzle",
): Promise<void> {
  const client = new Client({
    connectionString: directUrl(url),
    connectionTimeoutMillis: 15_000,
  });
  await client.connect();

  try {
    // Two deploys at once take turns. Disconnecting releases the lock.
    await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK]);

    const db = drizzle({ client });
    const actual = await readEnvironment(db);
    if (actual && actual !== expected) {
      throw new Error(
        `Refusing to migrate: this is the ${actual} database, not ${expected}.`,
      );
    }

    await migrate(db, { migrationsFolder });
    await db
      .insert(environment)
      .values({ name: expected })
      .onConflictDoNothing();
  } finally {
    await client.end();
  }
}
