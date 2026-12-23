import { answer, readFields } from "@/server/api";
import { invite } from "@/server/data/invitations";

export const POST = (
  request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/invitations">,
) =>
  answer(async (user) =>
    invite(user, (await params).workspace, await readFields(request)),
  );
