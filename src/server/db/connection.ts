/**
 * Neon's pooled address shares connections between requests, which suits the
 * app. Migrations need a connection of their own, on the direct address.
 */
export function directUrl(url: string): string {
  const parsed = new URL(url);
  parsed.hostname = parsed.hostname.replace(/-pooler(?=\.)/, "");
  return parsed.toString();
}

/**
 * Neon's addresses say sslmode=require. The driver treats that as verify-full
 * today but plans to weaken it, so ask for verify-full by name.
 */
export function strictSsl(url: string): string {
  const parsed = new URL(url);
  if (parsed.searchParams.get("sslmode") === "require") {
    parsed.searchParams.set("sslmode", "verify-full");
  }
  return parsed.toString();
}

/** Reads DATABASE_URL, with a clear message if it's missing. */
export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  return strictSsl(url);
}
