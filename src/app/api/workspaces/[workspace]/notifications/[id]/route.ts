import { answer } from "@/server/api";
import { markRead } from "@/server/data/notifications";

/** Marks it as read. */
export const PATCH = (
  _request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/notifications/[id]">,
) =>
  answer(async (user) => {
    const { workspace, id } = await params;
    return markRead(user, workspace, id);
  });
