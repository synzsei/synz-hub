import { answer, readFields } from "@/server/api";
import { deleteStatus, editStatus } from "@/server/data/statuses";

type Context =
  RouteContext<"/api/workspaces/[workspace]/projects/[prefix]/statuses/[id]">;

export const PATCH = (request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, prefix, id } = await params;
    return editStatus(user, workspace, prefix, id, await readFields(request));
  });

export const DELETE = (request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, prefix, id } = await params;
    return deleteStatus(user, workspace, prefix, id, await readFields(request));
  });
