"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useLayoutEffect } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  applyTheme,
  chooseTheme,
  type Theme,
  themes,
  themeScript,
  useTheme,
} from "@/lib/theme";

/** Goes in the document's head, to show the page in the chosen Theme at once. */
export function ThemeScript() {
  // When React draws the whole document again, it drops the script's attribute.
  useLayoutEffect(() => applyTheme(), []);

  return (
    <script
      // Only the server's one runs, and React warns about any other.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: themeScript }}
    />
  );
}

const NAMES: Record<Theme, string> = {
  device: "Same as device",
  light: "Light",
  dark: "Dark",
};
const ICONS = { device: MonitorIcon, light: SunIcon, dark: MoonIcon };

/** Chooses between light and dark, for this device. */
export function ThemeMenu({ className }: { className?: string }) {
  const theme = useTheme();
  const Icon = ICONS[theme];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="sm" className={className} />}
      >
        <Icon aria-hidden />
        <span className="sr-only">Light or dark: </span>
        {NAMES[theme]}
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(chosen: Theme) => chooseTheme(chosen)}
        >
          {themes.map((theme) => (
            <DropdownMenuRadioItem key={theme} value={theme} closeOnClick>
              {NAMES[theme]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
