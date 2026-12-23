import { answer, readFields } from "@/server/api";
import { emptyTrash, listTrash } from "@/server/data/trash";

type Context = RouteContext<"/api/workspaces/[workspace]/trash">;

export const GET = (_request: Request, { params }: Context) =>
  answer(async (user) => listTrash(user, (await params).workspace));

/** Deletes everything in it for good. */
export const DELETE = (request: Request, { params }: Context) =>
  answer(async (user) =>
    emptyTrash(user, (await params).workspace, await readFields(request)),
  );
