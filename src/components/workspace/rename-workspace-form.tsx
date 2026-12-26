"use client";

import { useLayoutEffect, useState } from "react";

import { Form, Message, TextField } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { apiPaths } from "@/lib/api-paths";
import { useChange } from "@/lib/use-change";
import { useDraft } from "@/lib/use-draft";
import {
  WORKSPACE_NAME_MAX_LENGTH,
  workspaceNameProblem,
} from "@/lib/workspace-rules";
import type { OpenWorkspace } from "@/server/data/workspaces";

export function RenameWorkspaceForm({
  name,
  linkName,
}: {
  name: string;
  linkName: string;
}) {
  const path = apiPaths.workspace(linkName);
  const rename = useChange("PATCH", path);
  const { before, key, edit, finish } = useDraft({ name });
  const [saved, setSaved] = useState(false);
  // Next.js keeps this page after leaving it. Coming back, "saved" is old news.
  useLayoutEffect(() => () => setSaved(false), []);

  return (
    <Form
      submitLabel="Save"
      onSubmit={async (values) => {
        setSaved(false);
        const problem =
          workspaceNameProblem(values.name) ??
          (await rename({ name: values.name }, [
            {
              path,
              apply: (workspace: OpenWorkspace) => ({
                ...workspace,
                name: values.name.trim(),
              }),
            },
          ]));
        if (problem) return problem;
        finish();
        setSaved(true);
      }}
    >
      <InPlace>{saved && <Message>The new name is saved.</Message>}</InPlace>
      <TextField
        key={key}
        label="Name"
        name="name"
        autoComplete="off"
        maxLength={WORKSPACE_NAME_MAX_LENGTH}
        defaultValue={before.name}
        onChange={edit}
      />
    </Form>
  );
}
