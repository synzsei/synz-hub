import { answer, readFields } from "@/server/api";
import { addStatus } from "@/server/data/statuses";

export const POST = (
  request: Request,
  {
    params,
  }: RouteContext<"/api/workspaces/[workspace]/projects/[prefix]/statuses">,
) =>
  answer(async (user) => {
    const { workspace, prefix } = await params;
    return addStatus(user, workspace, prefix, await readFields(request));
  });
