import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

import type { TestProject } from "vitest/node";

import { databaseUrl } from "../src/server/db/connection.ts";
import { migrateDatabase } from "../src/server/db/migrate.ts";
import {
  createTemporaryDatabase,
  dropAbandonedDatabases,
} from "./temporary-database.ts";

declare module "vitest" {
  export interface ProvidedContext {
    /** The branch's own database. Use it only to create temporary ones. */
    serverUrl: string;
    /** A migrated, empty database that lasts for this test run. */
    databaseUrl: string;
  }
}

export default async function setup(project: TestProject) {
  if (!process.env.DATABASE_URL && existsSync(".env")) loadEnvFile(".env");

  const serverUrl = databaseUrl();
  await dropAbandonedDatabases(serverUrl);

  const database = await createTemporaryDatabase(serverUrl);
  try {
    await migrateDatabase(database.url, "test");
  } catch (error) {
    await database.drop();
    throw error;
  }

  project.provide("serverUrl", serverUrl);
  project.provide("databaseUrl", database.url);
  return database.drop;
}
