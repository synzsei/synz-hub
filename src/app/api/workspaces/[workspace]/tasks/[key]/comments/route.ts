import { answer, readFields } from "@/server/api";
import { addComment } from "@/server/data/comments";

export const POST = (
  request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/tasks/[key]/comments">,
) =>
  answer(async (user) => {
    const { workspace, key } = await params;
    return addComment(user, workspace, key, await readFields(request));
  });
