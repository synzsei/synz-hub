"use client";

import { font } from "@/app/font";
import { PageError } from "@/components/page-error";
import { ThemeScript } from "@/components/theme";

import "./globals.css";

/** For when even the layout around all pages failed. */
export default function GlobalError(
  props: React.ComponentProps<typeof PageError>,
) {
  return (
    <html lang="en" className={font.variable} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-6">
          <PageError {...props} />
        </main>
      </body>
    </html>
  );
}
