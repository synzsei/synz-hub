import { notFound } from "next/navigation";
import { cache } from "react";

import { isLinkName } from "@/lib/workspace-rules";

import { requireUser } from "./auth/session";
import type { Workspace } from "./data/membership";
import { Refusal } from "./data/refusal";
import { getWorkspace } from "./data/workspaces";

/**
 * The Workspace a page is in. Shows the "not found" page if it doesn't exist or
 * the User isn't a Member, and sends visitors to sign in.
 */
export const openWorkspace = cache(
  async (linkName: string): Promise<Workspace> => {
    // Also catches files the browser asks for by itself, such as /favicon.ico.
    if (!isLinkName(linkName)) notFound();
    const user = await requireUser();
    try {
      return await getWorkspace(user, linkName);
    } catch (error) {
      if (error instanceof Refusal && error.reason === "not found") notFound();
      throw error;
    }
  },
);
