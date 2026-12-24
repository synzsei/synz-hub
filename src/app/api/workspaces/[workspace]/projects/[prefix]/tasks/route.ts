import { answer, readFields } from "@/server/api";
import { createTask, listTasks } from "@/server/data/tasks";

type Context =
  RouteContext<"/api/workspaces/[workspace]/projects/[prefix]/tasks">;

export const GET = (_request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, prefix } = await params;
    return listTasks(user, workspace, prefix);
  });

export const POST = (request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, prefix } = await params;
    return createTask(user, workspace, prefix, await readFields(request));
  });
