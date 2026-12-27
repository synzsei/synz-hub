import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { progress } from "../../lib/progress.ts";
import {
  defaultStatuses,
  NO_TASKS,
  prefixProblem,
  type ProjectColor,
  projectColors,
  projectDescriptionProblem,
  projectNameProblem,
  type StatusCategory,
  type TaskCounts,
} from "../../lib/project-rules.ts";
import { getDatabase } from "../db/index.ts";
import { project, projectPrefix, status, task } from "../db/schema.ts";
import { checked, checkedChoice, checkedText } from "./input.ts";
import {
  type Caller,
  requireAction,
  requireMember,
  type Transaction,
  type Workspace,
} from "./membership.ts";
import { Refusal } from "./refusal.ts";
import { lockProject } from "./task-changes.ts";

/** What a list of Projects shows. */
export type ProjectSummary = {
  name: string;
  prefix: string;
  color: ProjectColor;
  /** Read-only, and hidden from everyday views. */
  isArchived: boolean;
};

/** Selects a ProjectSummary from a query with `project` in it. */
export const projectSummary = {
  name: project.name,
  prefix: project.prefix,
  color: project.color,
  isArchived: sql<boolean>`${project.archivedAt} is not null`,
};

export type ListedProject = ProjectSummary & {
  description: string;
  /** Null if it has no Tasks that count. */
  progress: number | null;
  /** Without the ones in the Trash. */
  taskCounts: TaskCounts;
};

export type Status = { id: string; name: string; category: StatusCategory };

type ProjectInput = {
  name?: unknown;
  prefix?: unknown;
  description?: unknown;
  color?: unknown;
  isArchived?: unknown;
};

const checkedColor = (color: unknown) =>
  checkedChoice(color, projectColors, "Choose one of the colors.");

/** Finds a Project of this Workspace by its prefix, or refuses. */
export async function requireProject(
  workspace: Workspace,
  prefix: string,
  db: NodePgDatabase | Transaction = getDatabase(),
) {
  const notFound = new Refusal("not found", "Project not found.");
  if (prefixProblem(prefix)) throw notFound;
  const [found] = await db
    .select()
    .from(project)
    .where(
      and(
        eq(project.workspaceId, workspace.id),
        eq(project.prefix, prefix),
        isNull(project.trashedAt),
      ),
    );
  if (!found) throw notFound;
  return found;
}

/** A Project's Statuses, in the order of its workflow. */
export function statusesOf(
  projectId: string,
  db: NodePgDatabase | Transaction = getDatabase(),
): Promise<Status[]> {
  return db
    .select({ id: status.id, name: status.name, category: status.category })
    .from(status)
    .where(eq(status.projectId, projectId))
    .orderBy(asc(status.position));
}

/** How many of a Project's Tasks there are in each category that has some. */
const taskCounts = sql<Partial<TaskCounts> | null>`(
  select json_object_agg(category, count) from (
    select ${status.category} as category, count(*)
    from ${task} join ${status} on ${eq(status.id, task.statusId)}
    where ${eq(task.projectId, project.id)} and ${isNull(task.trashedAt)}
    group by ${status.category}
  ) as counts
)`;

/** How lists of Projects are sorted. */
export const byProjectName = [
  asc(sql`lower(${project.name})`),
  asc(project.prefix),
];

/** The Workspace's Projects by name, the Archived ones too. */
export async function listProjects(
  caller: Caller,
  linkName: string,
): Promise<ListedProject[]> {
  const workspace = await requireMember(caller, linkName);
  const rows = await getDatabase()
    .select({
      ...projectSummary,
      description: project.description,
      taskCounts,
    })
    .from(project)
    .where(
      and(eq(project.workspaceId, workspace.id), isNull(project.trashedAt)),
    )
    .orderBy(...byProjectName);
  return rows.map(({ taskCounts, ...row }) => ({
    ...row,
    progress: progress(taskCounts ?? {}),
    taskCounts: { ...NO_TASKS, ...taskCounts },
  }));
}

/** Creates a Project with the default Statuses. */
export async function createProject(
  caller: Caller,
  linkName: string,
  input: ProjectInput,
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "edit projects");
  const name = checked(input.name, projectNameProblem);
  const prefix = checked(input.prefix, prefixProblem);
  const description = checkedText(
    input.description ?? "",
    projectDescriptionProblem,
  );
  const color = checkedColor(input.color);

  await getDatabase().transaction(async (tx) => {
    const [reserved] = await tx
      .insert(projectPrefix)
      .values({ workspaceId: workspace.id, prefix })
      .onConflictDoNothing()
      .returning();
    if (!reserved) {
      throw new Refusal(
        "invalid",
        `The prefix ${prefix} was already used in this Workspace. Choose another.`,
      );
    }
    const [{ id: projectId }] = await tx
      .insert(project)
      .values({ workspaceId: workspace.id, name, prefix, description, color })
      .returning({ id: project.id });
    await tx.insert(status).values(
      defaultStatuses.map((defaults, position) => ({
        ...defaults,
        projectId,
        position,
      })),
    );
  });
}

/**
 * Changes the fields that are sent, and leaves the others alone. An Archived
 * Project can only be restored.
 */
export async function editProject(
  caller: Caller,
  linkName: string,
  prefix: string,
  input: ProjectInput,
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "edit projects");
  const { id } = await requireProject(workspace, prefix);

  if ("prefix" in input) {
    throw new Refusal("invalid", "A Project's prefix can't be changed.");
  }
  const changes: Partial<typeof project.$inferInsert> = {};
  if ("name" in input) changes.name = checked(input.name, projectNameProblem);
  if ("description" in input) {
    changes.description = checkedText(
      input.description,
      projectDescriptionProblem,
    );
  }
  if ("color" in input) changes.color = checkedColor(input.color);
  const isEdited = Object.keys(changes).length > 0;
  if ("isArchived" in input) {
    if (typeof input.isArchived !== "boolean") {
      throw new Refusal("invalid", "A Project is either archived or not.");
    }
    changes.archivedAt = input.isArchived ? new Date() : null;
  }
  if (Object.keys(changes).length === 0) return;

  await getDatabase().transaction(async (tx) => {
    if (isEdited) await lockProject(tx, id);
    await tx.update(project).set(changes).where(eq(project.id, id));
  });
}
