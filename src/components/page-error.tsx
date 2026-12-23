"use client";

import { captureException } from "@sentry/nextjs";
import { useEffect } from "react";

import { PageHeading } from "@/components/headings";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/text-link";

/** Shown in place of a page that failed. */
export function PageError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // One with a digest happened on the server, which reported it.
    if (!error.digest) captureException(error);
  }, [error]);

  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <title>This page didn&apos;t load · Synz Hub</title>
      <PageHeading>This page didn&apos;t load</PageHeading>
      <p className="text-muted-foreground">
        Something went wrong on our side. Trying again often helps.
      </p>
      <Button onClick={retry}>Try again</Button>
      <TextLink href="/">Go to your Workspaces</TextLink>
    </div>
  );
}
