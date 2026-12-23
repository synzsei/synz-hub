import { answer, readFields } from "@/server/api";
import { createProject } from "@/server/data/projects";

export const POST = (
  request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/projects">,
) =>
  answer(async (user) =>
    createProject(user, (await params).workspace, await readFields(request)),
  );
