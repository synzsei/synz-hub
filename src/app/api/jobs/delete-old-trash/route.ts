import { connection } from "next/server";

import { deleteOldTrash } from "@/server/data/trash";

/**
 * Vercel calls this every day: see vercel.json. It's no secret, because it only
 * deletes what should be gone already, so calling it at any time does no harm.
 */
export async function GET() {
  await connection();
  await deleteOldTrash();
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
