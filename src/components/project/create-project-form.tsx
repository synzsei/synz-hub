"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Form, TextAreaField, TextField } from "@/components/form";
import { ColorField } from "@/components/project/color-field";
import {
  PREFIX_MAX_LENGTH,
  prefixProblem,
  PROJECT_DESCRIPTION_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  projectNameProblem,
  suggestPrefix,
} from "@/lib/project-rules";
import { useChange } from "@/lib/use-change";

export function CreateProjectForm({ linkName }: { linkName: string }) {
  const router = useRouter();
  const create = useChange("POST", `/api/workspaces/${linkName}/projects`);
  const [name, setName] = useState("");
  // Follows the name until the User types their own.
  const [ownPrefix, setOwnPrefix] = useState<string>();
  const prefix = ownPrefix ?? suggestPrefix(name);
  // Next.js keeps this page, so coming back must start with an empty form.
  const [formKey, setFormKey] = useState(0);

  return (
    <Form
      key={formKey}
      submitLabel="Create Project"
      onSubmit={async ({ description, color }) => {
        const problem =
          projectNameProblem(name) ??
          prefixProblem(prefix) ??
          (await create({ name, prefix, description, color }));
        if (problem) return problem;
        setName("");
        setOwnPrefix(undefined);
        setFormKey((key) => key + 1);
        router.push(`/${linkName}/projects/${prefix}`);
        // The sidebar needs the new Project too.
        router.refresh();
      }}
    >
      <TextField
        label="Name"
        name="name"
        autoComplete="off"
        maxLength={PROJECT_NAME_MAX_LENGTH}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <TextField
        label="Prefix"
        name="prefix"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={PREFIX_MAX_LENGTH}
        hint={`Every Task Key starts with it, such as ${prefixProblem(prefix) ? "WEB" : prefix}-42. It can't be changed later.`}
        value={prefix}
        onChange={(event) => setOwnPrefix(event.target.value.toUpperCase())}
      />
      <TextAreaField
        label="Description (optional)"
        name="description"
        maxLength={PROJECT_DESCRIPTION_MAX_LENGTH}
      />
      <ColorField defaultValue="blue" />
    </Form>
  );
}
