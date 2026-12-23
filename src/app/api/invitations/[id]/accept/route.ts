import { answer } from "@/server/api";
import { acceptInvitation } from "@/server/data/invitations";

export const POST = (
  _request: Request,
  { params }: RouteContext<"/api/invitations/[id]/accept">,
) => answer(async (user) => acceptInvitation(user, (await params).id));
