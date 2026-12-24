import { answer } from "@/server/api";
import { restoreTask } from "@/server/data/trash";

export const POST = (
  _request: Request,
  {
    params,
  }: RouteContext<"/api/workspaces/[workspace]/trash/tasks/[key]/restore">,
) =>
  answer(async (user) => {
    const { workspace, key } = await params;
    return restoreTask(user, workspace, key);
  });
