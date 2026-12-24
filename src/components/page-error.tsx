"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";

/** Shown in place of a page that failed. */
export function PageError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <title>This page didn&apos;t load · Synz Hub</title>
      <h1 className="text-2xl font-semibold tracking-tight">
        This page didn&apos;t load
      </h1>
      <p className="text-muted-foreground">
        Something went wrong on our side. Trying again often helps.
      </p>
      <Button onClick={retry}>Try again</Button>
      <Link className="underline" href="/">
        Go to your Workspaces
      </Link>
    </div>
  );
}
