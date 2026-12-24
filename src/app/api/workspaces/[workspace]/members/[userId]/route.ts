import { answer, readFields } from "@/server/api";
import { changeRole } from "@/server/data/members";

export const PATCH = (
  request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/members/[userId]">,
) =>
  answer(async (user) => {
    const { workspace, userId } = await params;
    return changeRole(user, workspace, userId, await readFields(request));
  });
