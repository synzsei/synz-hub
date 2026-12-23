import { and, asc, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { progress } from "../../lib/progress.ts";
import {
  defaultStatuses,
  prefixProblem,
  type ProjectColor,
  projectColors,
  projectDescriptionProblem,
  projectNameProblem,
  type StatusCategory,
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

/** What a list of Projects shows. */
export type ProjectSummary = {
  name: string;
  prefix: string;
  color: ProjectColor;
};

export type ListedProject = ProjectSummary & {
  /** Null if it has no Tasks that count. */
  progress: number | null;
};

export type Status = { id: string; name: string; category: StatusCategory };

export type Project = ProjectSummary & {
  description: string;
  /** In the order of the Project's workflow. */
  statuses: Status[];
};

type ProjectInput = {
  name?: unknown;
  prefix?: unknown;
  description?: unknown;
  color?: unknown;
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
      and(eq(project.workspaceId, workspace.id), eq(project.prefix, prefix)),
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

/** How many of a Project's Tasks there are in each category. */
const taskCounts = sql<Partial<Record<StatusCategory, number>> | null>`(
  select json_object_agg(category, count) from (
    select ${status.category} as category, count(*)
    from ${task} join ${status} on ${eq(status.id, task.statusId)}
    where ${eq(task.projectId, project.id)}
    group by ${status.category}
  ) as counts
)`;

/** The Workspace's Projects, by name. */
export async function listProjects(
  caller: Caller,
  linkName: string,
): Promise<ListedProject[]> {
  const workspace = await requireMember(caller, linkName);
  const rows = await getDatabase()
    .select({
      name: project.name,
      prefix: project.prefix,
      color: project.color,
      taskCounts,
    })
    .from(project)
    .where(eq(project.workspaceId, workspace.id))
    .orderBy(asc(sql`lower(${project.name})`), asc(project.prefix));
  return rows.map(({ taskCounts, ...row }) => ({
    ...row,
    progress: progress(taskCounts ?? {}),
  }));
}

export async function getProject(
  caller: Caller,
  linkName: string,
  prefix: string,
): Promise<Project> {
  const workspace = await requireMember(caller, linkName);
  const { id, name, description, color } = await requireProject(
    workspace,
    prefix,
  );
  return { name, prefix, description, color, statuses: await statusesOf(id) };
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

/** Changes the fields that are sent, and leaves the others alone. */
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
  if (Object.keys(changes).length === 0) return;

  await getDatabase().update(project).set(changes).where(eq(project.id, id));
}
