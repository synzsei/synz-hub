import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";

import { directUrl } from "./connection.ts";
import { readEnvironment } from "./environment.ts";

/**
 * Fills a development or test database with fake data. Refuses any other
 * database, including one that hasn't been migrated.
 */
export async function seedDatabase(url: string): Promise<void> {
  const client = new Client({
    connectionString: directUrl(url),
    connectionTimeoutMillis: 15_000,
  });
  await client.connect();

  try {
    const name = await readEnvironment(drizzle({ client }));
    if (name !== "development" && name !== "test") {
      throw new Error(
        name
          ? `Refusing to seed the ${name} database.`
          : "Refusing to seed a database that hasn't been migrated.",
      );
    }

    // Fake data goes here as tables arrive, starting with Users in ticket 04.
  } finally {
    await client.end();
  }
}
