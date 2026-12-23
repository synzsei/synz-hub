import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// The database client, and the two commands that open their own connection.
const DATABASE =
  "(^|/)db(/(index|migrate|seed)(\\.[jt]s)?)?/?$|^pg$|^drizzle-orm(/|$)";
const DATABASE_MESSAGE =
  "Only the data layer (src/server/data) may use the database. Add a function there instead.";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Only the data layer may query the database: see ADR-0002.
    files: ["src/**"],
    ignores: [
      "src/server/data/**",
      "src/server/db/**",
      "src/server/auth/index.ts",
      "src/**/*.db.test.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: DATABASE,
              message: DATABASE_MESSAGE,
            },
          ],
        },
      ],
      // The rule above doesn't look at import().
      "no-restricted-syntax": [
        "error",
        {
          selector: `ImportExpression[source.value=/${DATABASE.replaceAll("/", "\\/")}/]`,
          message: DATABASE_MESSAGE,
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
