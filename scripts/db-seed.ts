import { databaseUrl } from "../src/server/db/connection.ts";
import { seedDatabase } from "../src/server/db/seed.ts";

await seedDatabase(databaseUrl());
console.log("Checked the database. There is no fake data to add yet.");
