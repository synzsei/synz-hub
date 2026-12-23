import { answer, readFields } from "@/server/api";
import { listNotifications, markAllRead } from "@/server/data/notifications";

type Context = RouteContext<"/api/workspaces/[workspace]/notifications">;

export const GET = (_request: Request, { params }: Context) =>
  answer(async (user) => listNotifications(user, (await params).workspace));

/** Marks them all as read. */
export const PATCH = (request: Request, { params }: Context) =>
  answer(async (user) =>
    markAllRead(user, (await params).workspace, await readFields(request)),
  );
