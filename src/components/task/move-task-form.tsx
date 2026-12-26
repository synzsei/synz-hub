"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Form, SelectField } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import { useChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";
import type { ProjectSummary } from "@/server/data/projects";

/** Moves a Task to another Project. Shows nothing if there is no other. */
export function MoveTaskForm({
  linkName,
  taskKey,
  prefix,
}: {
  linkName: string;
  taskKey: string;
  prefix: string;
}) {
  const router = useRouter();
  const projects = useLive<ProjectSummary[]>(apiPaths.projects(linkName));
  const move = useChange("POST", `${apiPaths.task(linkName, taskKey)}/move`);
  const [isOpen, setIsOpen] = useState(false);
  const others = projects.filter(
    (project) => project.prefix !== prefix && !project.isArchived,
  );

  if (others.length === 0) return null;
  return (
    <InPlace
      isOpen={isOpen}
      closed={
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setIsOpen(true)}
        >
          Move to another Project
        </Button>
      }
    >
      <Form
        submitLabel="Move Task"
        onCancel={() => setIsOpen(false)}
        onSubmit={async (values) => {
          const problem = await move({ prefix: values.prefix });
          if (problem) return problem;
          setIsOpen(false);
          // The page's old address leads to the new one.
          router.refresh();
        }}
      >
        <SelectField label="Move to" name="prefix">
          {others.map(({ prefix, name }) => (
            <option key={prefix} value={prefix}>
              {name}
            </option>
          ))}
        </SelectField>
        <p className="text-sm text-muted-foreground">
          The Task gets a new key. The old one still leads to it.
        </p>
      </Form>
    </InPlace>
  );
}
