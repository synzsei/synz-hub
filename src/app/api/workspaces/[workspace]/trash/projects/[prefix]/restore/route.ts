import { answer } from "@/server/api";
import { restoreProject } from "@/server/data/trash";

export const POST = (
  _request: Request,
  {
    params,
  }: RouteContext<"/api/workspaces/[workspace]/trash/projects/[prefix]/restore">,
) =>
  answer(async (user) => {
    const { workspace, prefix } = await params;
    return restoreProject(user, workspace, prefix);
  });
