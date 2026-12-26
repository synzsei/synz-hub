"use client";

import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { useState } from "react";

import { Form, Message, SelectField, TextField } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { StatusMark } from "@/components/project/status-mark";
import { Row, Rows } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import {
  STATUS_NAME_MAX_LENGTH,
  statusCategories,
  statusCategoryNames,
  statusNameProblem,
} from "@/lib/project-rules";
import {
  changedFields,
  type Edit,
  useChange,
  useInstantChange,
} from "@/lib/use-change";
import { useInPlaceForm } from "@/lib/use-in-place-form";
import { useLive } from "@/lib/use-live";
import type { Status } from "@/server/data/projects";
import type { TaskList } from "@/server/data/tasks";

type Props = { linkName: string; prefix: string };

/** A Project's Statuses, in order, with everything a Member can do to them. */
export function StatusEditor({ linkName, prefix }: Props) {
  const list = apiPaths.tasks(linkName, prefix);
  const { statuses, tasks } = useLive<TaskList>(list);
  const { change, outcome } = useInstantChange();
  const path = (id: string) => `${apiPaths.statuses(linkName, prefix)}/${id}`;
  const edit = (apply: (list: TaskList) => TaskList) => [{ path: list, apply }];

  function moveBefore(status: Status, before: Status | undefined) {
    void change(
      {
        method: "PATCH",
        path: path(status.id),
        fields: { before: before?.id ?? null },
        edits: edit((list) => {
          const others = list.statuses.filter(({ id }) => id !== status.id);
          const at = others.findIndex(({ id }) => id === before?.id);
          return {
            ...list,
            statuses: others.toSpliced(at < 0 ? others.length : at, 0, status),
          };
        }),
      },
      `${status.name} has a new place.`,
    );
  }

  function remove({ id, name }: Status, moveTo: string | undefined) {
    void change(
      {
        method: "DELETE",
        path: path(id),
        fields: { moveTo },
        edits: edit(({ statuses, tasks, ...list }) => ({
          ...list,
          statuses: statuses.filter((status) => status.id !== id),
          tasks: tasks.map((task) =>
            task.statusId === id && moveTo
              ? { ...task, statusId: moveTo }
              : task,
          ),
        })),
      },
      `${name} is deleted.`,
    );
  }

  return (
    <>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      <Rows isOrdered within="card" aria-label="Statuses">
        {statuses.map((status, i) => (
          <StatusRow
            key={status.id}
            status={status}
            taskCount={
              tasks.filter(({ statusId }) => statusId === status.id).length
            }
            others={statuses.filter((other) => other !== status)}
            path={path(status.id)}
            onEdit={(fields) =>
              edit((list) => ({
                ...list,
                statuses: list.statuses.map((other) =>
                  other.id === status.id ? { ...other, ...fields } : other,
                ),
              }))
            }
            onMoveUp={
              i > 0 ? () => moveBefore(status, statuses[i - 1]) : undefined
            }
            onMoveDown={
              i < statuses.length - 1
                ? () => moveBefore(status, statuses[i + 2])
                : undefined
            }
            onDelete={(moveTo) => remove(status, moveTo)}
          />
        ))}
      </Rows>
      <AddForm linkName={linkName} prefix={prefix} />
    </>
  );
}

type RowProps = {
  status: Status;
  taskCount: number;
  others: Status[];
  path: string;
  /** What changed fields do to the page. */
  onEdit: (fields: Partial<Status>) => Edit[];
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDelete: (moveTo?: string) => void;
};

function StatusRow({
  status,
  taskCount,
  others,
  path,
  onEdit,
  onMoveUp,
  onMoveDown,
  onDelete,
}: RowProps) {
  const { name, category } = status;
  const editing = useInPlaceForm();
  const [isDeleting, setIsDeleting] = useState(false);

  return (
    <Row className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{name}</p>
          <p className="text-sm text-muted-foreground">
            <StatusMark
              category={category}
              className="mr-1.5 inline-block align-[-1px]"
            />
            {statusCategoryNames[category]}, {taskCount}{" "}
            {taskCount === 1 ? "Task" : "Tasks"}
          </p>
        </div>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={`Move ${name} up`}
          disabled={!onMoveUp}
          onClick={onMoveUp}
        >
          <ArrowUpIcon aria-hidden />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={`Move ${name} down`}
          disabled={!onMoveDown}
          onClick={onMoveDown}
        >
          <ArrowDownIcon aria-hidden />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setIsDeleting(false);
            editing.open();
          }}
        >
          Edit<span className="sr-only"> {name}</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            editing.close();
            setIsDeleting(true);
          }}
        >
          Delete<span className="sr-only"> {name}</span>
        </Button>
      </div>
      <InPlace isOpen={editing.isOpen} isKept={editing.isSaving}>
        <EditForm
          path={path}
          status={status}
          editing={editing}
          onEdit={onEdit}
        />
      </InPlace>
      <InPlace isOpen={isDeleting}>
        <DeleteForm
          status={status}
          taskCount={taskCount}
          others={others}
          onDelete={onDelete}
          onCancel={() => setIsDeleting(false)}
        />
      </InPlace>
    </Row>
  );
}

function StatusFields({ name, category }: { name: string; category: string }) {
  return (
    <>
      <TextField
        label="Status name"
        name="name"
        autoComplete="off"
        autoFocus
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
  editing: { close, save },
  onEdit,
}: Pick<RowProps, "path" | "status" | "onEdit"> & {
  editing: ReturnType<typeof useInPlaceForm>;
}) {
  const change = useChange("PATCH", path);
  // The fields stay as they were, even if someone else changes this Status.
  const [before] = useState({ name, category });
  return (
    <Form
      submitLabel="Save Status"
      onCancel={close}
      onSubmit={async (values) => {
        const fields = changedFields(before, values);
        return (
          statusNameProblem(values.name) ?? save(change(fields, onEdit(fields)))
        );
      }}
    >
      <StatusFields {...before} />
    </Form>
  );
}

function DeleteForm({
  status: { name, category },
  taskCount,
  others,
  onDelete,
  onCancel,
}: Pick<RowProps, "status" | "taskCount" | "others" | "onDelete"> & {
  onCancel: () => void;
}) {
  const similar = others.find((status) => status.category === category);
  return (
    <Form
      submitLabel={`Delete ${name}`}
      submitVariant="destructive"
      onCancel={onCancel}
      onSubmit={async ({ moveTo }) => {
        onCancel();
        onDelete(moveTo);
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

  return (
    <InPlace
      isOpen={isOpen}
      closed={
        <Button
          variant="outline"
          className="self-start"
          onClick={() => setIsOpen(true)}
        >
          Add a Status
        </Button>
      }
    >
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
    </InPlace>
  );
}
