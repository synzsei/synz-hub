import { answer, readFields } from "@/server/api";
import { editProject } from "@/server/data/projects";
import { trashProject } from "@/server/data/trash";

type Context = RouteContext<"/api/workspaces/[workspace]/projects/[prefix]">;

export const PATCH = (request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, prefix } = await params;
    return editProject(user, workspace, prefix, await readFields(request));
  });

/** Moves it to the Trash. */
export const DELETE = (_request: Request, { params }: Context) =>
  answer(async (user) => {
    const { workspace, prefix } = await params;
    return trashProject(user, workspace, prefix);
  });
