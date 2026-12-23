import { answer, readFields } from "@/server/api";
import { moveTask } from "@/server/data/tasks";

export const POST = (
  request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/tasks/[key]/move">,
) =>
  answer(async (user) => {
    const { workspace, key } = await params;
    return moveTask(user, workspace, key, await readFields(request));
  });
