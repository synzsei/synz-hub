import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { databaseUrl } from "./connection.ts";

// Kept on globalThis so editing a file in development doesn't open a new pool.
const store = globalThis as typeof globalThis & { database?: NodePgDatabase };

/** The app's database. Connects on first use, so building needs no database. */
export function getDatabase(): NodePgDatabase {
  if (!store.database) {
    const pool = new Pool({
      connectionString: databaseUrl(),
      connectionTimeoutMillis: 10_000,
    });
    // An idle connection dropping (Neon going to sleep) must not crash the app.
    pool.on("error", (error) => {
      console.error("Idle database connection failed:", error.message);
    });
    attachDatabasePool(pool);
    store.database = drizzle({ client: pool });
  }
  return store.database;
}
