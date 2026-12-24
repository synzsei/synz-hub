import { answer } from "@/server/api";
import { listMembers } from "@/server/data/members";

export const GET = (
  _request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/members">,
) => answer(async (user) => listMembers(user, (await params).workspace));
