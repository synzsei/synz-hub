import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  date,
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
import { notificationReasons } from "../../lib/notification-rules.ts";
import { SEPARATORS } from "../../lib/search-words.ts";
import { activityFields, priorities } from "../../lib/task-rules.ts";
import { organization, user } from "./auth-schema.ts";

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

/**
 * One row for each email with an Invitation, so nobody can send too many. They
 * outlast the Workspace, or deleting it would allow as many again. Deleted
 * after a day.
 */
export const sentInvitation = pgTable(
  "sent_invitation",
  {
    id: uuid("id")
      .default(sql`pg_catalog.gen_random_uuid()`)
      .primaryKey(),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id").references(() => organization.id, {
      onDelete: "set null",
    }),
    /** A hash of the address, because the Invitation may be gone by then. */
    recipient: text("recipient").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("sent_invitation_senderId_idx").on(table.senderId),
    index("sent_invitation_workspaceId_idx").on(table.workspaceId),
    index("sent_invitation_recipient_idx").on(table.recipient),
    index("sent_invitation_sentAt_idx").on(table.sentAt),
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
/** For full-text search, which Drizzle has no type for. */
const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
/** The words of a text. "simple" works the same for every language. */
const wordsOf = (column: string) =>
  `to_tsvector('simple', translate(${column}, ${quoted(SEPARATORS)}, ${quoted(" ".repeat(SEPARATORS.length))}))`;
const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`;
/** Since when something is in the Trash, if it is, and who put it there. */
const trashedAt = () => timestamp("trashed_at", { withTimezone: true });
const trashedById = () =>
  uuid("trashed_by_id").references(() => user.id, { onDelete: "set null" });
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
    /** The number in the newest Task Key. Only counts up. */
    lastTaskNumber: integer("last_task_number").default(0).notNull(),
    createdAt: createdAt(),
    /** Set while it's Archived. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    /** Its Tasks go with it, without being marked themselves. */
    trashedAt: trashedAt(),
    trashedById: trashedById(),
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

export const task = pgTable(
  "task",
  {
    id: id(),
    workspaceId: workspaceId(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    statusId: uuid("status_id")
      .notNull()
      .references(() => status.id),
    title: text("title").notNull(),
    /** Markdown. */
    description: text("description").default("").notNull(),
    /** Current Members only, except on finished Tasks. */
    assigneeId: uuid("assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    priority: text("priority", { enum: priorities }).default("none").notNull(),
    /** A calendar day, without a time or timezone. */
    dueDate: date("due_date", { mode: "string" }),
    /** Board Order within the Status. Sorted as plain bytes: see `inOrder`. */
    boardOrder: text("board_order").notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    trashedAt: trashedAt(),
    trashedById: trashedById(),
    /**
     * The category of its Status, if that Status was deleted while the Task was
     * in the Trash. It decides where a restored Task goes.
     */
    lostCategory: text("lost_category", { enum: statusCategories }),
    /** Kept up to date by the database. A match in the title counts more. */
    search: tsvector("search").generatedAlwaysAs(
      sql.raw(
        `setweight(${wordsOf("title")}, 'A') || setweight(${wordsOf("description")}, 'B')`,
      ),
    ),
  },
  (table) => [
    index("task_search_idx").using("gin", table.search),
    index("task_projectId_idx").on(table.projectId),
    index("task_statusId_idx").on(table.statusId),
    index("task_workspaceId_idx").on(table.workspaceId),
    index("task_assigneeId_idx").on(table.assigneeId),
  ],
);

/** Every Task Key a Task has had. Old ones still lead to it. */
export const taskKey = pgTable(
  "task_key",
  {
    workspaceId: workspaceId(),
    prefix: text("prefix").notNull(),
    number: integer("number").notNull(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
    isCurrent: boolean("is_current").default(true).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.prefix, table.number] }),
    index("task_key_taskId_idx").on(table.taskId),
    uniqueIndex("task_key_current_idx")
      .on(table.taskId)
      .where(sql`${table.isCurrent}`),
  ],
);

/** Permanent: nothing in the app edits or deletes these. */
export const activityEntry = pgTable(
  "activity_entry",
  {
    /** Counts up, because entries saved together have the same time. */
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
    /** Empty once their account is deleted. */
    userId: uuid("user_id").references(() => user.id, { onDelete: "set null" }),
    field: text("field", { enum: activityFields }).notNull(),
    oldValue: text("old_value"),
    newValue: text("new_value"),
    createdAt: createdAt(),
  },
  (table) => [index("activity_entry_taskId_idx").on(table.taskId)],
);

export const comment = pgTable(
  "comment",
  {
    id: id(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
    /** Empty once their account is deleted. */
    authorId: uuid("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    /** Markdown. */
    text: text("text").notNull(),
    createdAt: createdAt(),
    /** Empty if it was never edited. */
    editedAt: timestamp("edited_at", { withTimezone: true }),
    /** Kept up to date by the database. */
    search: tsvector("search").generatedAlwaysAs(sql.raw(wordsOf("text"))),
  },
  (table) => [
    index("comment_taskId_idx").on(table.taskId),
    index("comment_search_idx").using("gin", table.search),
  ],
);

/** Only their recipient ever sees these. */
export const notification = pgTable(
  "notification",
  {
    /** Counts up, so "all up to this one" is clear. */
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    workspaceId: workspaceId(),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    taskId: uuid("task_id")
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
    /** The Comment it's about, if any. Deleting that leaves no trace here. */
    commentId: uuid("comment_id").references(() => comment.id, {
      onDelete: "cascade",
    }),
    /** Who caused it. Empty once their account is deleted. */
    actorId: uuid("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    reason: text("reason", { enum: notificationReasons }).notNull(),
    createdAt: createdAt(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (table) => [
    index("notification_recipientId_workspaceId_idx").on(
      table.recipientId,
      table.workspaceId,
      table.id,
    ),
    index("notification_taskId_idx").on(table.taskId),
    index("notification_commentId_idx").on(table.commentId),
  ],
);
