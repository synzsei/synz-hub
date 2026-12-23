"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";

import { Form, Message, TextField } from "@/components/form";
import { useChange } from "@/lib/use-change";
import {
  WORKSPACE_NAME_MAX_LENGTH,
  workspaceNameProblem,
} from "@/lib/workspace-rules";

export function RenameWorkspaceForm({
  name,
  linkName,
}: {
  name: string;
  linkName: string;
}) {
  const router = useRouter();
  const rename = useChange("PATCH", `/api/workspaces/${linkName}`);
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
          (await rename({ name: values.name }));
        if (problem) return problem;
        setSaved(true);
        router.refresh();
      }}
    >
      {saved && <Message>The new name is saved.</Message>}
      <TextField
        label="Name"
        name="name"
        autoComplete="off"
        maxLength={WORKSPACE_NAME_MAX_LENGTH}
        defaultValue={name}
      />
    </Form>
  );
}
