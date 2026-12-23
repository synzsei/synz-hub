"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Form, TextField } from "@/components/form";
import { useChange } from "@/lib/use-change";
import {
  LINK_NAME_MAX_LENGTH,
  linkNameProblem,
  suggestLinkName,
  WORKSPACE_NAME_MAX_LENGTH,
  workspaceNameProblem,
} from "@/lib/workspace-rules";

export function CreateWorkspaceForm() {
  const router = useRouter();
  const create = useChange("POST", "/api/workspaces");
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
          (await create({ name, linkName }));
        if (problem) return problem;
        // Next.js keeps this page, so coming back must start with an empty form.
        setName("");
        setOwnLinkName(undefined);
        router.push(`/${linkName}`);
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
