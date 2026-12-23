# Enforce the Workspace boundary in the data layer, not with row-level security

Every query goes through one server-side data layer that requires a Workspace and checks the caller's membership, and tests deliberately try to reach across Workspaces. We chose this over Postgres row-level security, which would also catch a query that forgot the check, because RLS complicates connection handling, migrations and debugging more than an app for small teams justifies. The consequence is that no code outside the data layer may query the database directly, except Better Auth managing its own tables.
