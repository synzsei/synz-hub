import { defineConfig } from "drizzle-kit";

// Only used to generate migrations. `pnpm db:migrate` applies them.
export default defineConfig({
  dialect: "postgresql",
  schema: ["./src/server/db/schema.ts", "./src/server/db/auth-schema.ts"],
  out: "./drizzle",
});
