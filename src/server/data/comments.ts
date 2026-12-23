import { and, eq } from "drizzle-orm";

import { commentProblem } from "../../lib/comment-rules.ts";
import { can } from "../../lib/permissions.ts";
import { getDatabase } from "../db/index.ts";
import { comment } from "../db/schema.ts";
import { checkedText, isId } from "./input.ts";
import { type Caller, requireAction, requireMember } from "./membership.ts";
import { Refusal } from "./refusal.ts";
import { requireTask } from "./tasks.ts";

/** Writes a Comment on a Task. */
export async function addComment(
  caller: Caller,
  linkName: string,
  key: string,
  input: { text?: unknown },
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "write comments");
  const { id: taskId } = await requireTask(workspace, key);
  await getDatabase()
    .insert(comment)
    .values({
      taskId,
      authorId: caller.id,
      text: checkedText(input.text, commentProblem),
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
  const { id: taskId } = await requireTask(workspace, key);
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
  return { ...found, role: workspace.role };
}

/** Changes the caller's own Comment, which then says that it was edited. */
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
  } = await requireComment(caller, linkName, key, commentId);
  if (authorId !== caller.id) {
    throw new Refusal("not allowed", "You can only edit your own Comments.");
  }
  const text = checkedText(input.text, commentProblem);
  // Then it isn't edited, and shouldn't say so.
  if (text === before) return;
  await getDatabase()
    .update(comment)
    .set({
      text,
      editedAt: new Date(),
    })
    .where(eq(comment.id, id));
}

/** Deletes a Comment without a trace. */
export async function deleteComment(
  caller: Caller,
  linkName: string,
  key: string,
  commentId: string,
): Promise<void> {
  const { id, authorId, role } = await requireComment(
    caller,
    linkName,
    key,
    commentId,
  );
  if (authorId !== caller.id && !can(role, "delete others' comments")) {
    throw new Refusal(
      "not allowed",
      "Only Admins and Owners can delete someone else's Comment.",
    );
  }
  await getDatabase().delete(comment).where(eq(comment.id, id));
}
