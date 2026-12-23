"use client";

import { useState } from "react";

import { Form, TextField } from "@/components/form";
import { sendChange } from "@/lib/api";
import {
  LINK_NAME_MAX_LENGTH,
  linkNameProblem,
  suggestLinkName,
  WORKSPACE_NAME_MAX_LENGTH,
  workspaceNameProblem,
} from "@/lib/workspace-rules";

export function CreateWorkspaceForm() {
  const [name, setName] = useState("");
  // Follows the name until the User types their own.
  const [ownLinkName, setOwnLinkName] = useState<string>();
  const linkName = ownLinkName ?? suggestLinkName(name);

  return (
    <Form
      submitLabel="Create Workspace"
      onSubmit={async () => {
        const problem =
          workspaceNameProblem(name) ??
          linkNameProblem(linkName) ??
          (await sendChange("POST", "/api/workspaces", { name, linkName }));
        if (problem) return problem;
        // A full page load, so coming back here starts with an empty form.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(`/${linkName}`);
      }}
    >
      <TextField
        label="Name"
        name="name"
        autoComplete="organization"
        maxLength={WORKSPACE_NAME_MAX_LENGTH}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <TextField
        label="Link name"
        name="linkName"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={LINK_NAME_MAX_LENGTH}
        hint="The Workspace's part of the address, such as acme-studio. It can't be changed later."
        value={linkName}
        onChange={(event) => setOwnLinkName(event.target.value.toLowerCase())}
      />
    </Form>
  );
}
