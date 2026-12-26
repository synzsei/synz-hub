"use client";

import { useLayoutEffect, useState } from "react";

import { Form, Message, TextAreaField, TextField } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { ColorField } from "@/components/project/color-field";
import { apiPaths } from "@/lib/api-paths";
import {
  PROJECT_DESCRIPTION_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  projectNameProblem,
} from "@/lib/project-rules";
import { changedFields, useChange } from "@/lib/use-change";
import { useDraft } from "@/lib/use-draft";
import { useProject } from "@/lib/use-project";
import type { ListedProject } from "@/server/data/projects";

export function EditProjectForm({
  linkName,
  prefix,
}: {
  linkName: string;
  prefix: string;
}) {
  const { name, description, color } = useProject(linkName, prefix);
  const change = useChange("PATCH", apiPaths.project(linkName, prefix));
  const { before, key, edit, finish } = useDraft({ name, description, color });
  const [saved, setSaved] = useState(false);
  // Next.js keeps this page after leaving it. Coming back, "saved" is old news.
  useLayoutEffect(() => () => setSaved(false), []);

  return (
    <Form
      submitLabel="Save"
      onSubmit={async (values) => {
        setSaved(false);
        const fields = changedFields(before, values);
        const problem =
          projectNameProblem(values.name) ??
          (await change(fields, [
            {
              path: apiPaths.projects(linkName),
              apply: (projects: ListedProject[]) =>
                projects.map((project) =>
                  project.prefix === prefix
                    ? { ...project, ...fields }
                    : project,
                ),
            },
          ]));
        if (problem) return problem;
        finish();
        setSaved(true);
      }}
    >
      <InPlace>{saved && <Message>The changes are saved.</Message>}</InPlace>
      <div key={key} onChange={edit} className="contents">
        <TextField
          label="Name"
          name="name"
          autoComplete="off"
          maxLength={PROJECT_NAME_MAX_LENGTH}
          defaultValue={before.name}
        />
        <TextAreaField
          label="Description (optional)"
          name="description"
          maxLength={PROJECT_DESCRIPTION_MAX_LENGTH}
          defaultValue={before.description}
        />
        <ColorField defaultValue={before.color} />
      </div>
    </Form>
  );
}
