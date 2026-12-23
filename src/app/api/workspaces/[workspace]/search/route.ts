import { answer } from "@/server/api";
import { search } from "@/server/data/search";

export const GET = (
  request: Request,
  { params }: RouteContext<"/api/workspaces/[workspace]/search">,
) =>
  answer(async (user) => {
    const query = new URL(request.url).searchParams.get("q") ?? "";
    return search(user, (await params).workspace, query);
  });
