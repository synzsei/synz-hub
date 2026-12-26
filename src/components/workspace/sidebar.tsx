"use client";

import {
  CircleUserIcon,
  HouseIcon,
  InboxIcon,
  ListChecksIcon,
  MenuIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react";
import { useState } from "react";

import { Glide } from "@/components/glide";
import { LiveStatus } from "@/components/live-status";
import { ProjectLinks } from "@/components/project/project-links";
import { ThemeMenu } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Search } from "@/components/workspace/search";
import { SidebarLink } from "@/components/workspace/sidebar-link";
import { UnreadCount } from "@/components/workspace/unread-count";
import {
  type WorkspaceChoice,
  WorkspaceSwitcher,
} from "@/components/workspace/workspace-switcher";
import { cn } from "@/lib/utils";

/** Leads everywhere in a Workspace. On phones, most of it opens with a button. */
export function Sidebar({
  linkName,
  workspaces,
}: {
  linkName: string;
  workspaces: WorkspaceChoice[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const home = `/${linkName}`;

  return (
    <>
      <div className="flex gap-2 md:flex-col">
        <WorkspaceSwitcher linkName={linkName} workspaces={workspaces} />
        <Search linkName={linkName} />
        <Button
          variant="outline"
          className="md:hidden"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          <MenuIcon aria-hidden />
          Menu
          <UnreadCount linkName={linkName} />
        </Button>
      </div>
      <LiveStatus />
      <Glide
        className={cn(
          "flex grow flex-col gap-3 md:pt-1",
          !isOpen && "max-md:hidden",
        )}
        onClick={(event) => {
          if ((event.target as Element).closest("a")) setIsOpen(false);
        }}
      >
        <nav aria-label="Workspace">
          <SidebarLink href={home} icon={HouseIcon}>
            Home
          </SidebarLink>
          <SidebarLink href={`${home}/inbox`} icon={InboxIcon}>
            Inbox
            <UnreadCount linkName={linkName} />
          </SidebarLink>
          <SidebarLink href={`${home}/my-tasks`} icon={ListChecksIcon}>
            My Tasks
          </SidebarLink>
        </nav>
        <ProjectLinks linkName={linkName} />
        <nav aria-label="Settings" className="md:mt-auto">
          <SidebarLink href={`${home}/members`} icon={UsersIcon}>
            Members
          </SidebarLink>
          <SidebarLink href={`${home}/settings`} icon={SettingsIcon}>
            Settings
          </SidebarLink>
          <SidebarLink href="/account" icon={CircleUserIcon}>
            Your account
          </SidebarLink>
          <ThemeMenu className="px-2 text-base font-normal text-muted-foreground" />
        </nav>
      </Glide>
    </>
  );
}
