import { type CurrentUser, getCurrentUser } from "./auth/session";
import { Refusal } from "./data/refusal";

const STATUS: Record<Refusal["reason"], number> = {
  invalid: 400,
  "not allowed": 403,
  "not found": 404,
  unavailable: 503,
};

const refuse = (status: number, message: string) =>
  Response.json({ message }, { status });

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
    return Response.json((await run(user)) ?? null);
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
