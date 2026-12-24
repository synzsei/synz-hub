"use client";

import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { useState } from "react";

import { Form, Message, SelectField, TextField } from "@/components/form";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import {
  STATUS_NAME_MAX_LENGTH,
  statusCategories,
  statusCategoryNames,
  statusNameProblem,
} from "@/lib/project-rules";
import { changedFields, useAction, useChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";
import type { Status } from "@/server/data/projects";
import type { TaskList } from "@/server/data/tasks";

type Props = { linkName: string; prefix: string };

/** A Project's Statuses, in order, with everything a Member can do to them. */
export function StatusEditor({ linkName, prefix }: Props) {
  const { statuses, tasks } = useLive<TaskList>(
    apiPaths.tasks(linkName, prefix),
  );
  const { run, pending, outcome } = useAction();
  /** The Status whose form is open, and which form. */
  const [open, setOpen] = useState<{ id: string; form: "edit" | "delete" }>();
  const path = (id: string) => `${apiPaths.statuses(linkName, prefix)}/${id}`;
  const close = () => setOpen(undefined);

  function moveBefore({ id, name }: Status, before: Status | undefined) {
    run(
      {
        method: "PATCH",
        path: path(id),
        fields: { before: before?.id ?? null },
      },
      `${name} has a new place.`,
    );
  }

  return (
    <>
      {outcome && <Message kind={outcome.kind}>{outcome.text}</Message>}
      <ol aria-label="Statuses" aria-busy={pending} className="divide-y">
        {statuses.map((status, i) => {
          const { id, name, category } = status;
          const count = tasks.filter(({ statusId }) => statusId === id).length;
          return (
            <li key={id} className="flex flex-col gap-3 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">{name}</p>
                  <p className="text-sm text-muted-foreground">
                    {statusCategoryNames[category]}, {count}{" "}
                    {count === 1 ? "Task" : "Tasks"}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Move ${name} up`}
                  disabled={i === 0}
                  onClick={() => moveBefore(status, statuses[i - 1])}
                >
                  <ArrowUpIcon aria-hidden />
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Move ${name} down`}
                  disabled={i === statuses.length - 1}
                  onClick={() => moveBefore(status, statuses[i + 2])}
                >
                  <ArrowDownIcon aria-hidden />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen({ id, form: "edit" })}
                >
                  Edit<span className="sr-only"> {name}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen({ id, form: "delete" })}
                >
                  Delete<span className="sr-only"> {name}</span>
                </Button>
              </div>
              {open?.id === id && open.form === "edit" && (
                <EditForm path={path(id)} status={status} onClose={close} />
              )}
              {open?.id === id && open.form === "delete" && (
                <DeleteForm
                  path={path(id)}
                  status={status}
                  taskCount={count}
                  others={statuses.filter((other) => other !== status)}
                  onClose={close}
                />
              )}
            </li>
          );
        })}
      </ol>
      <AddForm linkName={linkName} prefix={prefix} />
    </>
  );
}

function StatusFields({ name, category }: { name: string; category: string }) {
  return (
    <>
      <TextField
        label="Status name"
        name="name"
        autoComplete="off"
        maxLength={STATUS_NAME_MAX_LENGTH}
        defaultValue={name}
      />
      <SelectField label="Category" name="category" defaultValue={category}>
        {statusCategories.map((category) => (
          <option key={category} value={category}>
            {statusCategoryNames[category]}
          </option>
        ))}
      </SelectField>
    </>
  );
}

function EditForm({
  path,
  status: { name, category },
  onClose,
}: {
  path: string;
  status: Status;
  onClose: () => void;
}) {
  const edit = useChange("PATCH", path);
  return (
    <Form
      submitLabel="Save Status"
      onCancel={onClose}
      onSubmit={async (values) => {
        const problem =
          statusNameProblem(values.name) ??
          (await edit(changedFields({ name, category }, values)));
        if (problem) return problem;
        onClose();
      }}
    >
      <StatusFields name={name} category={category} />
    </Form>
  );
}

function DeleteForm({
  path,
  status: { name, category },
  taskCount,
  others,
  onClose,
}: {
  path: string;
  status: Status;
  taskCount: number;
  others: Status[];
  onClose: () => void;
}) {
  const remove = useChange("DELETE", path);
  const similar = others.find((status) => status.category === category);
  return (
    <Form
      submitLabel={`Delete ${name}`}
      submitVariant="destructive"
      onCancel={onClose}
      onSubmit={async ({ moveTo }) => {
        const problem = await remove({ moveTo });
        if (problem) return problem;
        onClose();
      }}
    >
      {taskCount > 0 ? (
        <SelectField
          label={`Move its ${taskCount === 1 ? "Task" : `${taskCount} Tasks`} to`}
          name="moveTo"
          defaultValue={similar?.id}
        >
          {others.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
      ) : (
        <p className="text-sm text-muted-foreground">It has no Tasks.</p>
      )}
    </Form>
  );
}

function AddForm({ linkName, prefix }: Props) {
  const add = useChange("POST", apiPaths.statuses(linkName, prefix));
  const [isOpen, setIsOpen] = useState(false);

  if (!isOpen) {
    return (
      <Button
        variant="outline"
        className="self-start"
        onClick={() => setIsOpen(true)}
      >
        Add a Status
      </Button>
    );
  }
  return (
    <Form
      submitLabel="Add Status"
      onCancel={() => setIsOpen(false)}
      onSubmit={async ({ name, category }) => {
        const problem =
          statusNameProblem(name) ?? (await add({ name, category }));
        if (problem) return problem;
        setIsOpen(false);
      }}
    >
      <StatusFields name="" category="active" />
    </Form>
  );
}
