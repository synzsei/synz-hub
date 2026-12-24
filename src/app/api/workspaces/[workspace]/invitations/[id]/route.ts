import { answer } from "@/server/api";
import { cancelInvitation } from "@/server/data/invitations";

export const DELETE = (
  _request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/invitations/[id]">,
) =>
  answer(async (user) => {
    const { workspace, id } = await params;
    return cancelInvitation(user, workspace, id);
  });
