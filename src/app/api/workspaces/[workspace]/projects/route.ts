import { answer, readFields } from "@/server/api";
import { createProject, listProjects } from "@/server/data/projects";

type Context = RouteContext<"/api/workspaces/[workspace]/projects">;

export const GET = (_request: Request, { params }: Context) =>
  answer(async (user) => listProjects(user, (await params).workspace));

export const POST = (request: Request, { params }: Context) =>
  answer(async (user) =>
    createProject(user, (await params).workspace, await readFields(request)),
  );
