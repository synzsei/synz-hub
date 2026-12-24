import { and, eq } from "drizzle-orm";

import { commentProblem } from "../../lib/comment-rules.ts";
import { can } from "../../lib/permissions.ts";
import { getDatabase } from "../db/index.ts";
import { comment } from "../db/schema.ts";
import { checkedText, isId } from "./input.ts";
import { type Caller, requireAction, requireMember } from "./membership.ts";
import { newMentions } from "./mentions.ts";
import { notify } from "./notifications.ts";
import { Refusal } from "./refusal.ts";
import { requireEditable } from "./task-changes.ts";
import { requireTask } from "./tasks.ts";

/** Writes a Comment on a Task, and tells the Assignee and those mentioned. */
export async function addComment(
  caller: Caller,
  linkName: string,
  key: string,
  input: { text?: unknown },
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "write comments");
  const { id: taskId } = await requireTask(workspace, key);
  const text = checkedText(input.text, commentProblem);
  await getDatabase().transaction(async (tx) => {
    // Read here, because it may have changed since.
    const { assigneeId, projectId } = await requireTask(workspace, key, tx);
    await requireEditable(tx, projectId);
    const [{ id: commentId }] = await tx
      .insert(comment)
      .values({ taskId, authorId: caller.id, text })
      .returning({ id: comment.id });
    const mentioned = await newMentions(tx, workspace, text);
    await notify(tx, caller, { workspaceId: workspace.id, taskId, commentId }, [
      ...mentioned.map((userId) => ({ userId, reason: "mentioned" as const })),
      { userId: assigneeId, reason: "commented" },
    ]);
  });
}

/** Finds a Comment on a Task, or refuses. */
async function requireComment(
  caller: Caller,
  linkName: string,
  key: string,
  id: string,
) {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "write comments");
  const { id: taskId, projectId } = await requireTask(workspace, key);
  const [found] = isId(id)
    ? await getDatabase()
        .select({
          id: comment.id,
          authorId: comment.authorId,
          text: comment.text,
        })
        .from(comment)
        .where(and(eq(comment.id, id), eq(comment.taskId, taskId)))
    : [];
  if (!found) throw new Refusal("not found", "Comment not found.");
  return { ...found, taskId, projectId, workspace };
}

/**
 * Changes the caller's own Comment, which then says that it was edited. Tells
 * only those who weren't mentioned in it before.
 */
export async function editComment(
  caller: Caller,
  linkName: string,
  key: string,
  commentId: string,
  input: { text?: unknown },
): Promise<void> {
  const {
    id,
    authorId,
    text: before,
    taskId,
    projectId,
    workspace,
  } = await requireComment(caller, linkName, key, commentId);
  if (authorId !== caller.id) {
    throw new Refusal("not allowed", "You can only edit your own Comments.");
  }
  const text = checkedText(input.text, commentProblem);
  // Then it isn't edited, and shouldn't say so.
  if (text === before) return;
  await getDatabase().transaction(async (tx) => {
    await requireEditable(tx, projectId);
    const mentioned = await newMentions(tx, workspace, text, before);
    const [edited] = await tx
      .update(comment)
      .set({ text, editedAt: new Date() })
      .where(eq(comment.id, id))
      .returning({ id: comment.id });
    if (!edited) throw new Refusal("not found", "Comment not found.");
    await notify(
      tx,
      caller,
      { workspaceId: workspace.id, taskId, commentId: id },
      mentioned.map((userId) => ({ userId, reason: "mentioned" })),
    );
  });
}

/** Deletes a Comment without a trace. */
export async function deleteComment(
  caller: Caller,
  linkName: string,
  key: string,
  commentId: string,
): Promise<void> {
  const { id, authorId, projectId, workspace } = await requireComment(
    caller,
    linkName,
    key,
    commentId,
  );
  if (
    authorId !== caller.id &&
    !can(workspace.role, "delete others' comments")
  ) {
    throw new Refusal(
      "not allowed",
      "Only Admins and Owners can delete someone else's Comment.",
    );
  }
  await getDatabase().transaction(async (tx) => {
    await requireEditable(tx, projectId);
    await tx.delete(comment).where(eq(comment.id, id));
  });
}
