import type { Metadata } from "next";

import { font } from "@/app/font";
import { MotionSettings } from "@/components/motion-settings";
import { ThemeScript } from "@/components/theme";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Synz Hub", template: "%s · Synz Hub" },
  description: "Projects and tasks for small teams.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script changes this element before React knows it.
    <html lang="en" className={font.variable} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <MotionSettings>{children}</MotionSettings>
      </body>
    </html>
  );
}
