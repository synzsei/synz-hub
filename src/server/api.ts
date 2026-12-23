import { type CurrentUser, getCurrentUser } from "./auth/session";
import { Refusal } from "./data/refusal";

const STATUS: Record<Refusal["reason"], number> = {
  invalid: 400,
  "not allowed": 403,
  "not found": 404,
  unavailable: 503,
};

/** Answers differ per User and change all the time, so nothing may keep them. */
const respond = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const refuse = (status: number, message: string) =>
  respond({ message }, status);

/**
 * Answers a request from the browser. `run` gets the signed-in User and calls
 * the data layer, whose refusals become responses with a message to show.
 */
export async function answer(
  run: (user: CurrentUser) => Promise<unknown>,
): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return refuse(401, "You're signed out. Sign in, then try again.");
  try {
    return respond((await run(user)) ?? null);
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    return refuse(STATUS[error.reason], error.message);
  }
}

/** The fields a request sends. Nothing is known about their values yet. */
export async function readFields(
  request: Request,
): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null) {
    throw new Refusal("invalid", "The request must be a JSON object.");
  }
  return body as Record<string, unknown>;
}
