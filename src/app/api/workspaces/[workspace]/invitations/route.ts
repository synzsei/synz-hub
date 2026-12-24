import { answer, readFields } from "@/server/api";
import { invite, listInvitations } from "@/server/data/invitations";

type Context = RouteContext<"/api/workspaces/[workspace]/invitations">;

export const GET = (_request: Request, { params }: Context) =>
  answer(async (user) => listInvitations(user, (await params).workspace));

export const POST = (request: Request, { params }: Context) =>
  answer(async (user) =>
    invite(user, (await params).workspace, await readFields(request)),
  );
