import { answer } from "@/server/api";
import { resendInvitation } from "@/server/data/invitations";

export const POST = (
  _request: Request,
  {
    params,
  }: RouteContext<"/api/workspaces/[workspace]/invitations/[id]/resend">,
) =>
  answer(async (user) => {
    const { workspace, id } = await params;
    return resendInvitation(user, workspace, id);
  });
