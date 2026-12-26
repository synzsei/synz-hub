"use client";

import { Popover } from "@base-ui/react/popover";
import {
  CircleUserIcon,
  HouseIcon,
  InboxIcon,
  ListChecksIcon,
  MenuIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Glide } from "@/components/glide";
import { LiveStatus } from "@/components/live-status";
import { ProjectLinks } from "@/components/project/project-links";
import { ThemeMenu } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Growing } from "@/components/ui/growing";
import { Search } from "@/components/workspace/search";
import { SidebarLink } from "@/components/workspace/sidebar-link";
import { UnreadCount } from "@/components/workspace/unread-count";
import {
  type WorkspaceChoice,
  WorkspaceSwitcher,
} from "@/components/workspace/workspace-switcher";
import { type Opener, openerOf } from "@/lib/opener";
import { cn } from "@/lib/utils";

/** Leads everywhere in a Workspace. On phones, most of it is in a menu. */
export function Sidebar({
  linkName,
  workspaces,
}: {
  linkName: string;
  workspaces: WorkspaceChoice[];
}) {
  // Links to Tasks load nothing ahead, because there can be hundreds. All of
  // them have the same shapes, so those are loaded once.
  const router = useRouter();
  useEffect(() => router.prefetch(`/${linkName}/ANY-1`), [router, linkName]);

  return (
    <>
      <div className="flex gap-2 md:flex-col">
        <WorkspaceSwitcher linkName={linkName} workspaces={workspaces} />
        <Search linkName={linkName} />
        <PhoneMenu linkName={linkName} />
      </div>
      <LiveStatus />
      <SidebarLinks linkName={linkName} className="grow pt-1 max-md:hidden" />
    </>
  );
}

function PhoneMenu({ linkName }: { linkName: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [opener, setOpener] = useState<Opener>();

  return (
    <Popover.Root
      open={isOpen}
      onOpenChange={(isOpen, { trigger }) => {
        if (isOpen) setOpener(openerOf(trigger));
        setIsOpen(isOpen);
      }}
    >
      <Popover.Trigger
        render={<Button variant="outline" className="md:hidden" />}
      >
        <MenuIcon aria-hidden />
        Menu
        <UnreadCount linkName={linkName} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          anchor={opener}
          align="end"
          sideOffset={4}
          className="z-50 md:hidden"
        >
          <Popover.Popup
            aria-label="Menu"
            render={(props, { open }) => (
              <Growing isOpen={open} opener={opener} {...props} />
            )}
            className="max-h-(--available-height) w-72 max-w-(--available-width)"
          >
            <SidebarLinks
              linkName={linkName}
              onOpen={() => setIsOpen(false)}
              className="p-2"
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SidebarLinks({
  linkName,
  onOpen,
  className,
}: {
  linkName: string;
  /** Called when someone chooses a page. */
  onOpen?: () => void;
  className?: string;
}) {
  const home = `/${linkName}`;

  return (
    <Glide
      className={cn("flex flex-col gap-3", className)}
      onClick={(event) => {
        if ((event.target as Element).closest("a")) onOpen?.();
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
  );
}
