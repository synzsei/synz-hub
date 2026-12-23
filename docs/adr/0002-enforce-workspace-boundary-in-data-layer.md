# Enforce the Workspace boundary in the data layer, not with row-level security

Every query goes through one server-side data layer that requires a Workspace and checks the caller's membership, and tests deliberately try to reach across Workspaces. We chose this over Postgres row-level security, which would also catch a query that forgot the check, because RLS complicates connection handling, migrations and debugging more than an app for small teams justifies. The consequence is that no code outside the data layer may query the database directly, except Better Auth managing its own tables.

A few functions have no Workspace to require, and only do what needs none: creating or listing the caller's own Workspaces, answering an Invitation to the caller's own email, deleting the caller's own account, and the daily job that deletes what has been in the Trash for 30 days. The job has no caller, so it takes no input and returns nothing about what it deleted.
