import { answer, readFields } from "@/server/api";
import { renameWorkspace } from "@/server/data/workspaces";

export const PATCH = (
  request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]">,
) =>
  answer(async (user) =>
    renameWorkspace(user, (await params).workspace, await readFields(request)),
  );
