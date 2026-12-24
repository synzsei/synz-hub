/** Why the data layer refused a request. The message is safe to show. */
export class Refusal extends Error {
  readonly reason: "not found" | "not allowed" | "invalid" | "unavailable";

  constructor(reason: Refusal["reason"], message: string) {
    super(message);
    this.reason = reason;
  }
}
