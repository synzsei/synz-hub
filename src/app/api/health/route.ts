import { connection } from "next/server";

import { checkAppDatabase } from "@/server/db/health";

export async function GET() {
  await connection();

  const database = await checkAppDatabase();
  const ok = database === "reachable";
  return Response.json(
    { status: ok ? "ok" : "error", database },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
