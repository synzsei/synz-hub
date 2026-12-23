"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Form, TextField } from "@/components/form";
import { useChange } from "@/lib/use-change";

export function DeleteWorkspaceForm({
  name,
  linkName,
}: {
  name: string;
  linkName: string;
}) {
  const router = useRouter();
  const deleteWorkspace = useChange("DELETE", `/api/workspaces/${linkName}`);
  const [typed, setTyped] = useState("");

  return (
    <Form
      submitLabel="Delete this Workspace for good"
      submitVariant="destructive"
      onSubmit={async () => {
        const problem = await deleteWorkspace({ name: typed });
        if (problem) return problem;
        router.replace("/");
        router.refresh();
      }}
    >
      <TextField
        label={`To confirm, type ${name}`}
        name="confirmation"
        autoComplete="off"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
    </Form>
  );
}
