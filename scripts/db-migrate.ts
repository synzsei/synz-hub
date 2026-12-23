import { databaseUrl } from "../src/server/db/connection.ts";
import { currentEnvironment } from "../src/server/db/environment.ts";
import { migrateDatabase } from "../src/server/db/migrate.ts";

// Previews share the development database, so opening one must not change it.
if (process.env.VERCEL_ENV === "preview") {
  console.log("Preview deploy: skipping migrations.");
} else {
  const environment = currentEnvironment();
  await migrateDatabase(databaseUrl(), environment);
  console.log(`The ${environment} database is up to date.`);
}
