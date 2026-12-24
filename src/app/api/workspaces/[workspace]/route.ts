import { answer, readFields } from "@/server/api";
import {
  deleteWorkspace,
  getWorkspace,
  renameWorkspace,
} from "@/server/data/workspaces";

type Context = RouteContext<"/api/workspaces/[workspace]">;

export const PATCH = (request: Request, { params }: Context) =>
  answer(async (user) =>
    renameWorkspace(user, (await params).workspace, await readFields(request)),
  );

export const GET = (_request: Request, { params }: Context) =>
  answer(async (user) => getWorkspace(user, (await params).workspace));

export const DELETE = (request: Request, { params }: Context) =>
  answer(async (user) =>
    deleteWorkspace(user, (await params).workspace, await readFields(request)),
  );
