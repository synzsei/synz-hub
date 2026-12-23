import { answer } from "@/server/api";
import { countUnread } from "@/server/data/notifications";

export const GET = (
  _request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/notifications/unread">,
) => answer(async (user) => countUnread(user, (await params).workspace));
