import { answer, readFields } from "@/server/api";
import { editProject } from "@/server/data/projects";

export const PATCH = (
  request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/projects/[prefix]">,
) =>
  answer(async (user) => {
    const { workspace, prefix } = await params;
    return editProject(user, workspace, prefix, await readFields(request));
  });
