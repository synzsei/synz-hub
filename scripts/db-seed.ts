import { databaseUrl } from "../src/server/db/connection.ts";
import { seedDatabase } from "../src/server/db/seed.ts";

await seedDatabase(databaseUrl());
console.log("Added the fake Users listed in src/server/db/seed.ts.");
