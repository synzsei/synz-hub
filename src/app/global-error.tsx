"use client";

import { PageError } from "@/components/page-error";

import "./globals.css";

/** For when even the layout around all pages failed. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en" className="font-sans">
      <body>
        <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-6">
          <PageError retry={retry} />
        </main>
      </body>
    </html>
  );
}
