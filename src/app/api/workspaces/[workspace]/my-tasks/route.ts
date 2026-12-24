import { answer } from "@/server/api";
import { listMyTasks } from "@/server/data/tasks";

export const GET = (
  _request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/my-tasks">,
) => answer(async (user) => listMyTasks(user, (await params).workspace));
