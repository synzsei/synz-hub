"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";

import { Form, Message, TextAreaField, TextField } from "@/components/form";
import { ColorField } from "@/components/project/color-field";
import {
  PROJECT_DESCRIPTION_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  type ProjectColor,
  projectNameProblem,
} from "@/lib/project-rules";
import { changedFields, useChange } from "@/lib/use-change";

export function EditProjectForm({
  linkName,
  prefix,
  name,
  description,
  color,
}: {
  linkName: string;
  prefix: string;
  name: string;
  description: string;
  color: ProjectColor;
}) {
  const router = useRouter();
  const edit = useChange(
    "PATCH",
    `/api/workspaces/${linkName}/projects/${prefix}`,
  );
  const [saved, setSaved] = useState(false);
  // Next.js keeps this page after leaving it. Coming back, "saved" is old news.
  useLayoutEffect(() => () => setSaved(false), []);

  return (
    <Form
      submitLabel="Save"
      onSubmit={async (values) => {
        setSaved(false);
        const problem =
          projectNameProblem(values.name) ??
          (await edit(changedFields({ name, description, color }, values)));
        if (problem) return problem;
        setSaved(true);
        router.refresh();
      }}
    >
      {saved && <Message>The changes are saved.</Message>}
      <TextField
        label="Name"
        name="name"
        autoComplete="off"
        maxLength={PROJECT_NAME_MAX_LENGTH}
        defaultValue={name}
      />
      <TextAreaField
        label="Description (optional)"
        name="description"
        maxLength={PROJECT_DESCRIPTION_MAX_LENGTH}
        defaultValue={description}
      />
      <ColorField defaultValue={color} />
    </Form>
  );
}
