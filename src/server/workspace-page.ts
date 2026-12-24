import { notFound } from "next/navigation";
import { cache } from "react";

import { isLinkName } from "@/lib/workspace-rules";

import { requireUser } from "./auth/session";
import type { Workspace } from "./data/membership";
import { getProject, type Project } from "./data/projects";
import { Refusal } from "./data/refusal";
import { getTask, type Task } from "./data/tasks";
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
    return orNotFound(getWorkspace(user, linkName));
  },
);

/** The Project a page is about, with the same checks. */
export const openProject = cache(
  async (linkName: string, prefix: string): Promise<Project> => {
    await openWorkspace(linkName);
    const user = await requireUser();
    return orNotFound(getProject(user, linkName, prefix));
  },
);

/** The Task a page is about, by any key it has had. */
export const openTask = cache(
  async (linkName: string, key: string): Promise<Task> => {
    await openWorkspace(linkName);
    const user = await requireUser();
    return orNotFound(getTask(user, linkName, key));
  },
);

/** Shows the "not found" page if the data layer says so. */
async function orNotFound<T>(found: Promise<T>): Promise<T> {
  try {
    return await found;
  } catch (error) {
    if (error instanceof Refusal && error.reason === "not found") notFound();
    throw error;
  }
}
