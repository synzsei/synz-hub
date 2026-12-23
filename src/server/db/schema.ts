import { sql } from "drizzle-orm";
import { boolean, check, pgTable, text } from "drizzle-orm/pg-core";

export const environmentNames = ["production", "development", "test"] as const;

/**
 * One row naming the environment this database belongs to, written by the first
 * migration run. Migrating, seeding and the health check refuse to continue if
 * it isn't the environment they expect.
 */
export const environment = pgTable(
  "environment",
  {
    onlyRow: boolean("only_row").primaryKey().default(true),
    name: text("name", { enum: environmentNames }).notNull(),
  },
  (table) => [
    check("environment_only_row", sql`${table.onlyRow}`),
    check(
      "environment_name",
      sql`${table.name} in ('production', 'development', 'test')`,
    ),
  ],
);
