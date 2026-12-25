"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { GlideItem } from "@/components/glide";
import { parseTaskKey } from "@/lib/task-rules";

/** Leads to a page of the Workspace, and shows when it's the one that's open. */
export function SidebarLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  const path = usePathname();

  return (
    <GlideItem
      isChosen={pageInSidebar(path) === href}
      render={
        <Link href={href} aria-current={path === href ? "page" : undefined} />
      }
      className="flex min-h-control-sm min-w-0 items-center gap-2 rounded-md px-2 py-1 text-muted-foreground transition-colors hover:text-foreground data-chosen:font-semibold data-chosen:text-foreground"
    >
      {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
      {children}
    </GlideItem>
  );
}

/** The page to show as open: for a Task that's its Project. */
function pageInSidebar(path: string) {
  const [, linkName, page, ...rest] = path.split("/");
  const task = rest.length === 0 && page ? parseTaskKey(page) : null;
  return task ? `/${linkName}/projects/${task.prefix}` : path;
}
