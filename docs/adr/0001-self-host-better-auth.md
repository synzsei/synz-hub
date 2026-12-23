# Self-host Better Auth instead of using Neon's managed version

We run Better Auth inside the Next.js app and use Neon only as Postgres, even though Neon offers a Managed Better Auth that needs less setup. Workspaces, invitations and roles depend on Better Auth's organization plugin, which Neon listed as only partially supported (checked December 2026), along with a limited subset of plugins and hooks. The cost is that we own the auth configuration, its migrations and the sending of auth emails.
