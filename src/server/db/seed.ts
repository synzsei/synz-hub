import { hashPassword } from "better-auth/crypto";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";

import type { Role } from "../../lib/permissions.ts";
import { account, member, organization, user } from "./auth-schema.ts";
import { directUrl } from "./connection.ts";
import { readEnvironment } from "./environment.ts";

/** Fake Users for development. They all have the same password. */
export const seedPassword = "synz-hub-dev";
export const seedUsers = [
  { name: "Dana Reyes", email: "dana@example.com" },
  { name: "Sam Okafor", email: "sam@example.com" },
  { name: "Alex Lindqvist", email: "alex@example.com" },
];

/** Fake Workspaces, with the Role of each fake User in them. */
export const seedWorkspaces: {
  name: string;
  linkName: string;
  members: Record<string, Role>;
}[] = [
  {
    name: "Acme Studio",
    linkName: "acme-studio",
    members: {
      "dana@example.com": "owner",
      "sam@example.com": "admin",
      "alex@example.com": "contributor",
    },
  },
  {
    name: "Side Project",
    linkName: "side-project",
    members: {
      "sam@example.com": "owner",
      "alex@example.com": "contributor",
    },
  },
];

/**
 * Fills a development or test database with fake data. Refuses any other
 * database, including one that hasn't been migrated. Safe to run again: it
 * leaves Users and Workspaces that already exist alone.
 */
export async function seedDatabase(url: string): Promise<void> {
  const client = new Client({
    connectionString: directUrl(url),
    connectionTimeoutMillis: 15_000,
  });
  await client.connect();

  try {
    const db = drizzle({ client });
    const name = await readEnvironment(db);
    if (name !== "development" && name !== "test") {
      throw new Error(
        name
          ? `Refusing to seed the ${name} database.`
          : "Refusing to seed a database that hasn't been migrated.",
      );
    }

    await db.transaction(async (tx) => {
      for (const seedUser of seedUsers) {
        const [created] = await tx
          .insert(user)
          .values({ ...seedUser, emailVerified: true })
          .onConflictDoNothing()
          .returning({ id: user.id });
        if (!created) continue;

        await tx.insert(account).values({
          userId: created.id,
          accountId: created.id,
          providerId: "credential",
          password: await hashPassword(seedPassword),
        });
      }

      const users = await tx
        .select({ id: user.id, email: user.email })
        .from(user)
        .where(
          inArray(
            user.email,
            seedUsers.map(({ email }) => email),
          ),
        );
      for (const { name, linkName, members } of seedWorkspaces) {
        const [created] = await tx
          .insert(organization)
          .values({ name, slug: linkName })
          .onConflictDoNothing()
          .returning({ id: organization.id });
        if (!created) continue;

        await tx.insert(member).values(
          users
            .filter(({ email }) => email in members)
            .map(({ id, email }) => ({
              organizationId: created.id,
              userId: id,
              role: members[email],
            })),
        );
      }
    });
  } finally {
    await client.end();
  }
}
