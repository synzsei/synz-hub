// Runs the built app on a temporary database for the browser tests.
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { databaseUrl } from "../src/server/db/connection.ts";
import { migrateDatabase } from "../src/server/db/migrate.ts";
import { seedDatabase } from "../src/server/db/seed.ts";
import {
  createTemporaryDatabase,
  dropAbandonedDatabases,
} from "../tests/temporary-database.ts";

const serverUrl = databaseUrl();
await dropAbandonedDatabases(serverUrl);
const database = await createTemporaryDatabase(serverUrl);

let stopping = false;
async function stop(code: number) {
  if (stopping) return;
  stopping = true;
  app?.kill("SIGTERM");
  await database.drop();
  process.exit(code);
}
let app: ReturnType<typeof spawn> | undefined;
process.on("SIGTERM", () => void stop(0));
process.on("SIGINT", () => void stop(0));

try {
  // The app expects a development database whenever it isn't in production.
  await migrateDatabase(database.url, "development");
  await seedDatabase(database.url);

  const outbox = process.env.EMAIL_OUTBOX;
  if (outbox) {
    await mkdir(dirname(outbox), { recursive: true });
    await writeFile(outbox, "");
  }

  app = spawn(
    process.execPath,
    [
      "--import",
      "./tests/use-fake-google.ts",
      "node_modules/next/dist/bin/next",
      "start",
      "--port",
      "3100",
    ],
    { stdio: "inherit", env: { ...process.env, DATABASE_URL: database.url } },
  );
  app.on("exit", (code) => void stop(code ?? 1));
} catch (error) {
  console.error(error);
  await stop(1);
}
