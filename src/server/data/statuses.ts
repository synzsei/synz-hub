import { and, asc, eq, isNull, sql } from "drizzle-orm";

import {
  STATUSES_MAX,
  statusCategories,
  type StatusCategory,
  statusCategoryNames,
  statusNameProblem,
} from "../../lib/project-rules.ts";
import { isOpen } from "../../lib/task-rules.ts";
import { getDatabase } from "../db/index.ts";
import { status, task } from "../db/schema.ts";
import { checked, checkedChoice } from "./input.ts";
import {
  type Caller,
  requireAction,
  requireMember,
  type Transaction,
} from "./membership.ts";
import { requireProject, type Status, statusesOf } from "./projects.ts";
import { Refusal } from "./refusal.ts";
import {
  boardOrder,
  bottomOf,
  dropFormerMembers,
  lockProject,
  record,
} from "./task-changes.ts";

/** Runs a change to a Project's Statuses while nobody else changes its Tasks. */
async function changeStatuses(
  caller: Caller,
  linkName: string,
  prefix: string,
  change: (
    tx: Transaction,
    ids: { projectId: string; workspaceId: string },
    statuses: Status[],
  ) => Promise<void>,
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "edit projects");
  const { id: projectId } = await requireProject(workspace, prefix);
  await getDatabase().transaction(async (tx) => {
    await lockProject(tx, projectId);
    const ids = { projectId, workspaceId: workspace.id };
    await change(tx, ids, await statusesOf(projectId, tx));
  });
}

function requireStatus(statuses: Status[], id: string): Status {
  const found = statuses.find((status) => status.id === id);
  if (!found) throw new Refusal("not found", "Status not found.");
  return found;
}

function checkedName(input: unknown, others: Status[]): string {
  const name = checked(input, statusNameProblem);
  const isTaken = others.some(
    (status) => status.name.toLowerCase() === name.toLowerCase(),
  );
  if (isTaken) {
    throw new Refusal("invalid", `There's already a Status called ${name}.`);
  }
  return name;
}

const checkedCategory = (input: unknown): StatusCategory =>
  checkedChoice(input, statusCategories, "Choose one of the categories.");

/** Refuses to leave a category without a Status. */
function requireAnother({ category }: Status, others: Status[]) {
  if (others.some((status) => status.category === category)) return;
  throw new Refusal(
    "invalid",
    `A Project needs at least one Status in the category ${statusCategoryNames[category]}. Add another one first.`,
  );
}

async function saveOrder(tx: Transaction, ids: string[]) {
  for (const [position, id] of ids.entries()) {
    await tx.update(status).set({ position }).where(eq(status.id, id));
  }
}

/** Adds a Status after the last one in its category. */
export async function addStatus(
  caller: Caller,
  linkName: string,
  prefix: string,
  input: { name?: unknown; category?: unknown },
): Promise<void> {
  await changeStatuses(
    caller,
    linkName,
    prefix,
    async (tx, { projectId }, statuses) => {
      const name = checkedName(input.name, statuses);
      const category = checkedCategory(input.category);
      if (statuses.length >= STATUSES_MAX) {
        throw new Refusal(
          "invalid",
          `A Project can have at most ${STATUSES_MAX} Statuses.`,
        );
      }
      const [{ id }] = await tx
        .insert(status)
        .values({ projectId, name, category, position: statuses.length })
        .returning({ id: status.id });
      const last = statuses.findLastIndex(
        (status) => status.category === category,
      );
      const ids = statuses.map(({ id }) => id);
      await saveOrder(tx, ids.toSpliced(last + 1, 0, id));
    },
  );
}

/**
 * Renames a Status, changes its category, or puts it before another one.
 * `before: null` puts it last.
 */
export async function editStatus(
  caller: Caller,
  linkName: string,
  prefix: string,
  id: string,
  input: { name?: unknown; category?: unknown; before?: unknown },
): Promise<void> {
  await changeStatuses(
    caller,
    linkName,
    prefix,
    async (tx, { workspaceId }, statuses) => {
      const edited = requireStatus(statuses, id);
      const others = statuses.filter((status) => status !== edited);

      if ("name" in input) {
        const name = checkedName(input.name, others);
        await tx.update(status).set({ name }).where(eq(status.id, id));
      }
      if ("category" in input) {
        const category = checkedCategory(input.category);
        if (category !== edited.category) {
          requireAnother(edited, others);
          await tx.update(status).set({ category }).where(eq(status.id, id));
          if (isOpen(category) && !isOpen(edited.category)) {
            await dropFormerMembers(tx, caller, workspaceId, id);
          }
        }
      }
      if ("before" in input) {
        const ids = others.map(({ id }) => id);
        const place =
          input.before === null
            ? ids.length
            : ids.findIndex((id) => id === input.before);
        if (place < 0) {
          throw new Refusal("invalid", "That place isn't in this Project.");
        }
        await saveOrder(tx, ids.toSpliced(place, 0, id));
      }
    },
  );
}

/** Deletes a Status. If it has Tasks, `moveTo` says which Status gets them. */
export async function deleteStatus(
  caller: Caller,
  linkName: string,
  prefix: string,
  id: string,
  input: { moveTo?: unknown },
): Promise<void> {
  await changeStatuses(
    caller,
    linkName,
    prefix,
    async (tx, { workspaceId }, statuses) => {
      const deleted = requireStatus(statuses, id);
      const others = statuses.filter((status) => status !== deleted);
      requireAnother(deleted, others);

      const moved = await tx
        .select({ id: task.id })
        .from(task)
        .where(and(eq(task.statusId, id), isNull(task.trashedAt)))
        .orderBy(asc(boardOrder), asc(task.id));
      if (moved.length > 0) {
        const to = others.find((status) => status.id === input.moveTo);
        if (!to) {
          throw new Refusal(
            "invalid",
            `Choose where the Tasks in ${deleted.name} should go.`,
          );
        }
        const places = await bottomOf(tx, to.id, moved.length);
        const taskIds = moved.map(({ id }) => id);
        await tx.execute(sql`
          update ${task} set
            status_id = ${to.id}, board_order = moved.place, updated_at = now()
          from unnest(
            ${sql.param(taskIds)}::uuid[], ${sql.param(places)}::text[]
          ) as moved(id, place)
          where ${task.id} = moved.id
        `);
        await record(
          tx,
          caller,
          taskIds.map((taskId) => ({
            taskId,
            field: "status",
            oldValue: deleted.name,
            newValue: to.name,
          })),
        );
        if (isOpen(to.category) && !isOpen(deleted.category)) {
          await dropFormerMembers(tx, caller, workspaceId, to.id);
        }
      }
      // Tasks in the Trash can wait anywhere, but keep in mind where they were.
      const similar = others.find(
        ({ category }) => category === deleted.category,
      )!;
      await tx
        .update(task)
        .set({
          statusId: similar.id,
          lostCategory: sql`coalesce(${task.lostCategory}, ${deleted.category})`,
        })
        .where(eq(task.statusId, id));
      await tx.delete(status).where(eq(status.id, id));
    },
  );
}
