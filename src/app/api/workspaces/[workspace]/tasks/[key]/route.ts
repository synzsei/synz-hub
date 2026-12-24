import { answer, readFields } from "@/server/api";
import { editTask, getTask } from "@/server/data/tasks";
import { trashTask } from "@/server/data/trash";

type Context = RouteContext<"/api/workspaces/[workspace]/tasks/[key]">;

export const GET = (_request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, key } = await params;
    return getTask(user, workspace, key);
  });

export const PATCH = (request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, key } = await params;
    return editTask(user, workspace, key, await readFields(request));
  });

/** Moves it to the Trash. */
export const DELETE = (_request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, key } = await params;
    return trashTask(user, workspace, key);
  });
