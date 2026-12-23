import type { Metadata } from "next";

import { PageNotFound } from "@/components/page-not-found";

export const metadata: Metadata = { title: "Page not found" };

/** For addresses that match no page. Inside the app, (app)/not-found is used. */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-6">
      <PageNotFound />
    </main>
  );
}
