import { randomBytes } from "node:crypto";

import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";

import { directUrl } from "../src/server/db/connection.ts";
import { readEnvironment } from "../src/server/db/environment.ts";

const HOUR = 60 * 60 * 1000;

async function withClient<T>(url: string, run: (client: Client) => Promise<T>) {
  const client = new Client({
    connectionString: directUrl(url),
    connectionTimeoutMillis: 15_000,
  });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/**
 * Creates an empty database next to the one at `serverUrl`, so tests never see
 * or change its data. Refuses to run on the production branch.
 */
export async function createTemporaryDatabase(serverUrl: string) {
  const name = `test_${Date.now()}_${randomBytes(4).toString("hex")}`;

  await withClient(serverUrl, async (client) => {
    if ((await readEnvironment(drizzle({ client }))) === "production") {
      throw new Error("Refusing to run tests on the production branch.");
    }
    await client.query(`create database ${name}`);
  });

  const url = new URL(directUrl(serverUrl));
  url.pathname = `/${name}`;

  return {
    url: url.toString(),
    drop: () =>
      withClient(serverUrl, async (client) => {
        await client.query(`drop database if exists ${name} with (force)`);
      }),
  };
}

/** Removes temporary databases left behind by test runs that were killed. */
export async function dropAbandonedDatabases(serverUrl: string) {
  await withClient(serverUrl, async (client) => {
    const { rows } = await client.query<{ datname: string }>(
      "select datname from pg_database where datname ~ '^test_[0-9]{13}_[0-9a-f]{8}$'",
    );
    for (const { datname } of rows) {
      if (Date.now() - Number(datname.split("_")[1]) > HOUR) {
        await client.query(`drop database if exists ${datname} with (force)`);
      }
    }
  });
}
