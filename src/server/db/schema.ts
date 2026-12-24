import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { projectColors, statusCategories } from "../../lib/project-rules.ts";
import { organization } from "./auth-schema.ts";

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

// Everything below belongs to a Workspace and is deleted with it, through "on
// delete cascade". A test fails if a new table isn't.

const id = () =>
  uuid("id")
    .default(sql`pg_catalog.gen_random_uuid()`)
    .primaryKey();
const workspaceId = () =>
  uuid("workspace_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" });
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

/** Every prefix ever used, so none is used again after its Project is gone. */
export const projectPrefix = pgTable(
  "project_prefix",
  {
    workspaceId: workspaceId(),
    prefix: text("prefix").notNull(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.prefix] })],
);

export const project = pgTable(
  "project",
  {
    id: id(),
    workspaceId: workspaceId(),
    name: text("name").notNull(),
    /** Permanent, because every Task Key starts with it. */
    prefix: text("prefix").notNull(),
    description: text("description").default("").notNull(),
    color: text("color", { enum: projectColors }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("project_workspaceId_prefix_idx").on(
      table.workspaceId,
      table.prefix,
    ),
  ],
);

export const status = pgTable(
  "status",
  {
    id: id(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category", { enum: statusCategories }).notNull(),
    /** Counts up from the first Status in the workflow. */
    position: integer("position").notNull(),
  },
  (table) => [index("status_projectId_idx").on(table.projectId)],
);
