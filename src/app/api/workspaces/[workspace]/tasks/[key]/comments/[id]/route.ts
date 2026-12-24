import { answer, readFields } from "@/server/api";
import { deleteComment, editComment } from "@/server/data/comments";

type Context =
  RouteContext<"/api/workspaces/[workspace]/tasks/[key]/comments/[id]">;

export const PATCH = (request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, key, id } = await params;
    return editComment(user, workspace, key, id, await readFields(request));
  });

export const DELETE = (_request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, key, id } = await params;
    return deleteComment(user, workspace, key, id);
  });
