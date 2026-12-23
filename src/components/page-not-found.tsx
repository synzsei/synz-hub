import Link from "next/link";

/**
 * Also shown for Workspaces the User doesn't belong to, so it must not hint at
 * which of the two happened.
 */
export function PageNotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">
        This page doesn&apos;t exist, or you don&apos;t have access to it.
      </p>
      <Link className="underline" href="/">
        Go to your Workspaces
      </Link>
    </>
  );
}
