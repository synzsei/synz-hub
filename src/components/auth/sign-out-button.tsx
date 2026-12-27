"use client";

import { useState } from "react";

import { Message } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");

  async function signOut() {
    setState("pending");
    const failed = await authClient.signOut().then(
      ({ error }) => Boolean(error),
      () => true,
    );
    if (failed) return setState("failed");
    // A full page load, so this User's pages don't stay in the browser's memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/sign-in");
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <InPlace>
        {state === "failed" && (
          <Message kind="error">
            Couldn&apos;t sign you out. Please try again.
          </Message>
        )}
      </InPlace>
      <Button
        variant="outline"
        disabled={state === "pending"}
        onClick={signOut}
      >
        Sign out
      </Button>
    </div>
  );
}
