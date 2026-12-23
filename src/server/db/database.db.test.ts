import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { expect, inject, test, type TestContext, vi } from "vitest";

import { readEnvironment } from "@/server/db/environment";
import { checkDatabase } from "@/server/db/health";
import { migrateDatabase } from "@/server/db/migrate";
import { seedDatabase } from "@/server/db/seed";

import { createTemporaryDatabase } from "../../../tests/temporary-database";

// Each test uses its own database, so they can all run at once.
// Cleanup runs in reverse order: connections close before databases are dropped.

type Cleanup = Pick<TestContext, "onTestFinished">;

function connect({ onTestFinished }: Cleanup, url: string): NodePgDatabase {
  const pool = new Pool({ connectionString: url });
  onTestFinished(() => pool.end());
  return drizzle({ client: pool });
}

async function emptyDatabase({ onTestFinished }: Cleanup) {
  const database = await createTemporaryDatabase(inject("serverUrl"));
  onTestFinished(database.drop);
  return database.url;
}

async function tableExists(db: NodePgDatabase, name: string) {
  const { rows } = await db.execute<{ exists: boolean }>(
    sql`select to_regclass(${`public.${name}`}) is not null as "exists"`,
  );
  return rows[0].exists;
}

test.concurrent(
  "migrating names the database's environment and can be repeated",
  async (context) => {
    const url = inject("databaseUrl");
    await migrateDatabase(url, "test");
    expect(await readEnvironment(connect(context, url))).toBe("test");
  },
);

// Tables that hold nothing of a Workspace's, or only who sent emails from it, for
// a day. Every other table must be emptied
// of a Workspace's rows when it's deleted.
const TABLES_WITHOUT_WORKSPACES = [
  "account",
  "environment",
  "rate_limit",
  "sent_invitation",
  "session",
  "user",
  "verification",
];

test.concurrent(
  "deleting a Workspace deletes from every table that belongs to one",
  async (context) => {
    const db = connect(context, inject("databaseUrl"));
    // Follows "on delete cascade" from the Workspace to the tables below it.
    const { rows } = await db.execute<{ name: string; deleted: boolean }>(sql`
      with recursive deleted(id) as (
        select 'public.organization'::regclass::oid
        union
        select link.conrelid from pg_constraint link
        join deleted on link.confrelid = deleted.id
        where link.contype = 'f' and link.confdeltype = 'c'
      )
      select relname as name, oid in (select id from deleted) as deleted
      from pg_class
      where relnamespace = 'public'::regnamespace and relkind = 'r'
      order by relname
    `);
    const kept = rows.filter(({ deleted }) => !deleted);
    expect(kept.map(({ name }) => name)).toEqual(TABLES_WITHOUT_WORKSPACES);
    expect(rows.length).toBeGreaterThan(kept.length);
  },
);

test.concurrent("two migration runs at once both succeed", async (context) => {
  const url = await emptyDatabase(context);
  await Promise.all([
    migrateDatabase(url, "test"),
    migrateDatabase(url, "test"),
  ]);
  expect(await readEnvironment(connect(context, url))).toBe("test");
});

test.concurrent(
  "development can't migrate or seed the production database",
  async (context) => {
    const url = await emptyDatabase(context);
    await migrateDatabase(url, "production");

    await expect(migrateDatabase(url, "development")).rejects.toThrow(
      "this is the production database, not development",
    );
    await expect(seedDatabase(url)).rejects.toThrow(
      "Refusing to seed the production database",
    );
    expect(await readEnvironment(connect(context, url))).toBe("production");
  },
);

test.concurrent(
  "seeding refuses a database that hasn't been migrated",
  async (context) => {
    await expect(seedDatabase(await emptyDatabase(context))).rejects.toThrow(
      "hasn't been migrated",
    );
  },
);

test.concurrent(
  "a failed migration reports the error and changes nothing",
  async (context) => {
    const folder = await mkdtemp(join(tmpdir(), "migrations-"));
    context.onTestFinished(() => rm(folder, { recursive: true }));
    await cp("./drizzle", folder, { recursive: true });

    const journalPath = join(folder, "meta/_journal.json");
    const journal = JSON.parse(await readFile(journalPath, "utf8"));
    const last = journal.entries.at(-1);
    journal.entries.push({
      ...last,
      idx: last.idx + 1,
      when: last.when + 1,
      tag: "9999_broken",
    });
    await writeFile(journalPath, JSON.stringify(journal));
    await writeFile(
      join(folder, "9999_broken.sql"),
      "create table half_done (id int);--> statement-breakpoint\nselect * from missing_table;",
    );

    const url = await emptyDatabase(context);
    await expect(migrateDatabase(url, "test", folder)).rejects.toThrow();

    const db = connect(context, url);
    expect(await tableExists(db, "half_done")).toBe(false);
    expect(await tableExists(db, "environment")).toBe(false);
  },
);

test.concurrent("the health check reports each state", async (context) => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  const db = connect(context, inject("databaseUrl"));
  expect(await checkDatabase(db, "test")).toBe("reachable");
  expect(await checkDatabase(db, "production")).toBe("wrong environment");

  expect(
    await checkDatabase(connect(context, await emptyDatabase(context)), "test"),
  ).toBe("not migrated");
  expect(
    await checkDatabase(
      connect(context, "postgresql://a:b@127.0.0.1:1/none"),
      "test",
    ),
  ).toBe("unreachable");
});
