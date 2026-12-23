import { answer, readFields } from "@/server/api";
import { createWorkspace } from "@/server/data/workspaces";

export const POST = (request: Request) =>
  answer(async (user) => createWorkspace(user, await readFields(request)));
