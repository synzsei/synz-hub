"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Form, Message, TextField } from "@/components/form";
import { sendChange } from "@/lib/api";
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
  const [saved, setSaved] = useState(false);

  return (
    <Form
      submitLabel="Save"
      onSubmit={async (values) => {
        setSaved(false);
        const problem =
          workspaceNameProblem(values.name) ??
          (await sendChange("PATCH", `/api/workspaces/${linkName}`, {
            name: values.name,
          }));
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
