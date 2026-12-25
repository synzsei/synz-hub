import { and, desc, eq, isNull, sql } from "drizzle-orm";

import { mentionedIn, toReadable } from "../../lib/mentions.ts";
import type { StatusCategory } from "../../lib/project-rules.ts";
import {
  excerpt,
  hasAllWords,
  type Piece,
  searchWords,
} from "../../lib/search-words.ts";
import { DELETED_USER, parseTaskKey } from "../../lib/task-rules.ts";
import { getDatabase } from "../db/index.ts";
import { comment, project, status, task, taskKey } from "../db/schema.ts";
import { type Caller, requireMember } from "./membership.ts";
import { usersById } from "./mentions.ts";
import {
  byProjectName,
  type ProjectSummary,
  projectSummary,
} from "./projects.ts";
import { currentKey, isCurrentKey, isTaskKept } from "./task-changes.ts";

export type SearchResult =
  | ({ kind: "project" } & ProjectSummary)
  | {
      kind: "task";
      key: string;
      title: string;
      status: string;
      category: StatusCategory;
      project: ProjectSummary;
      /** Where the match was found. "key" is only for a whole Task Key. */
      foundIn: "key" | "title" | "description" | "comment";
      /** The text around the match, if it isn't in the title. */
      excerpt: Piece[] | null;
      /** The Comment that matches, if that's where it was found. */
      commentId: string | null;
    };

const PROJECTS = 5;
const TASKS = 20;

const found = {
  id: task.id,
  key: currentKey,
  title: task.title,
  status: status.name,
  category: status.category,
  project: projectSummary,
};

/**
 * Finds Projects by name, and Tasks by their key, title, description and
 * Comments. Every word must match the start of a word. The best come first, and
 * each Task comes once.
 */
export async function search(
  caller: Caller,
  linkName: string,
  query: string,
): Promise<SearchResult[]> {
  const workspace = await requireMember(caller, linkName);
  const words = searchWords(query.slice(0, 200));
  if (words.length === 0) return [];

  const db = getDatabase();
  const inWorkspace = and(eq(task.workspaceId, workspace.id), isTaskKept);
  // Words are only letters and numbers, so they can't end the quotes.
  const asked = sql`to_tsquery('simple', ${words.map((word) => `'${word}':*`).join(" & ")})`;
  const key = parseTaskKey(query.trim());

  const [byKey, projects, byText, byComment] = await Promise.all([
    key
      ? db
          .select(found)
          .from(task)
          .innerJoin(taskKey, isCurrentKey)
          .innerJoin(project, eq(project.id, task.projectId))
          .innerJoin(status, eq(status.id, task.statusId))
          .where(
            and(
              inWorkspace,
              // By any key it has had.
              sql`${task.id} = (
                select old.task_id from ${taskKey} old
                where old.workspace_id = ${workspace.id}
                  and old.prefix = ${key.prefix} and old.number = ${key.number}
              )`,
            ),
          )
      : [],
    db
      .select(found.project)
      .from(project)
      .where(
        and(
          eq(project.workspaceId, workspace.id),
          isNull(project.trashedAt),
          sql`to_tsvector('simple', ${project.name}) @@ ${asked}`,
        ),
      )
      .orderBy(...byProjectName)
      .limit(PROJECTS),
    db
      .select({ ...found, description: task.description })
      .from(task)
      .innerJoin(taskKey, isCurrentKey)
      .innerJoin(project, eq(project.id, task.projectId))
      .innerJoin(status, eq(status.id, task.statusId))
      .where(and(inWorkspace, sql`${task.search} @@ ${asked}`))
      .orderBy(
        desc(sql`ts_rank(${task.search}, ${asked})`),
        desc(task.updatedAt),
      )
      .limit(TASKS),
    db
      .select({ ...found, commentId: comment.id, text: comment.text })
      .from(comment)
      .innerJoin(task, eq(task.id, comment.taskId))
      .innerJoin(taskKey, isCurrentKey)
      .innerJoin(project, eq(project.id, task.projectId))
      .innerJoin(status, eq(status.id, task.statusId))
      .where(and(inWorkspace, sql`${comment.search} @@ ${asked}`))
      .orderBy(desc(comment.createdAt))
      .limit(TASKS),
  ]);

  const texts = [
    ...byText.map(({ description }) => description),
    ...byComment.map(({ text }) => text),
  ];
  const users = await usersById(texts.flatMap(mentionedIn));
  const around = (text: string) =>
    excerpt(
      toReadable(text, (id) => users.get(id)?.name ?? DELETED_USER).text,
      words,
    );

  const tasks = [
    ...byKey.map((task) => ({
      ...task,
      foundIn: "key" as const,
      excerpt: null,
      commentId: null,
    })),
    ...byText.map(({ description, ...task }) => {
      const isInTitle = hasAllWords(task.title, words);
      return {
        ...task,
        foundIn: isInTitle ? ("title" as const) : ("description" as const),
        excerpt: isInTitle ? null : around(description),
        commentId: null,
      };
    }),
    ...byComment.map(({ text, ...task }) => ({
      ...task,
      foundIn: "comment" as const,
      excerpt: around(text),
    })),
  ];
  const seen = new Set<string>();
  const once = tasks.filter(({ id }) => !seen.has(id) && seen.add(id));

  // A whole Task Key is exactly what someone wants, so it goes above Projects.
  const results: SearchResult[] = once
    .slice(0, TASKS)
    .map(
      ({
        key,
        title,
        status,
        category,
        project,
        foundIn,
        excerpt,
        commentId,
      }) => ({
        kind: "task",
        key,
        title,
        status,
        category,
        project,
        foundIn,
        excerpt,
        commentId,
      }),
    );
  return [
    ...results.slice(0, byKey.length),
    ...projects.map((project) => ({ kind: "project" as const, ...project })),
    ...results.slice(byKey.length),
  ];
}
