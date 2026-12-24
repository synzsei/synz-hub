import { answer } from "@/server/api";
import { listTimeline } from "@/server/data/timeline";

export const GET = (
  _request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/tasks/[key]/timeline">,
) =>
  answer(async (user) => {
    const { workspace, key } = await params;
    return listTimeline(user, workspace, key);
  });
