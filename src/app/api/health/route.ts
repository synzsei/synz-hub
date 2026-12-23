import { connection } from "next/server";

import { getDatabase } from "@/server/db";
import { currentEnvironment } from "@/server/db/environment";
import { checkDatabase, type DatabaseHealth } from "@/server/db/health";

export async function GET() {
  await connection();

  let database: DatabaseHealth;
  try {
    database = await checkDatabase(getDatabase(), currentEnvironment());
  } catch (error) {
    console.error("Health check failed:", error);
    database = "unreachable";
  }

  const ok = database === "reachable";
  return Response.json(
    { status: ok ? "ok" : "error", database },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
