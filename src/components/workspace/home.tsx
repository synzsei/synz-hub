"use client";

import Link from "next/link";
import { useId } from "react";

import { Entrance, EntranceNumber } from "@/components/entrance";
import { PageHeading, SectionHeading } from "@/components/headings";
import { ProjectDot } from "@/components/project/project-color";
import { ProjectList } from "@/components/project/project-list";
import { StatusCategories } from "@/components/project/status-categories";
import { Row, Rows } from "@/components/rows";
import { SectionCard } from "@/components/section-card";
import { TaskLink } from "@/components/task/growing-task";
import { DueDate } from "@/components/task/task-details";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiPaths } from "@/lib/api-paths";
import { formatDay } from "@/lib/days";
import {
  NO_TASKS,
  statusCategories,
  type TaskCounts,
} from "@/lib/project-rules";
import { sortTasks } from "@/lib/task-filters";
import { isOpen, isOverdue } from "@/lib/task-rules";
import { useLive } from "@/lib/use-live";
import { type MyTask, useMyTasks } from "@/lib/use-my-tasks";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";
import type { ListedProject } from "@/server/data/projects";

/** How many of the viewer's next Tasks are listed. */
const NEXT = 5;

type Props = {
  linkName: string;
  /** The day where it's earliest: what's Overdue there is so for everyone. */
  earliestDay: string;
};

/** A Workspace at a glance: what needs the viewer, and how the work is going. */
export function Home({ linkName, earliestDay }: Props) {
  const projects = useLive<ListedProject[]>(apiPaths.projects(linkName)).filter(
    ({ isArchived }) => !isArchived,
  );

  return (
    <>
      <PageHeading>Home</PageHeading>
      {projects.length === 0 ? (
        <Entrance>
          <SectionCard title="Create the first Project">
            <p className="text-muted-foreground">
              There are no Projects yet. A Project is a named body of work with
              its own Tasks.
            </p>
            <Link
              className={buttonVariants({ className: "self-start" })}
              href={`/${linkName}/projects/new`}
            >
              New Project
            </Link>
          </SectionCard>
        </Entrance>
      ) : (
        <Cards
          linkName={linkName}
          earliestDay={earliestDay}
          projects={projects}
        />
      )}
    </>
  );
}

function Cards({
  linkName,
  earliestDay,
  projects,
}: Props & { projects: ListedProject[] }) {
  const { tasks } = useMyTasks(linkName);
  const today = useToday();
  const open = tasks.filter(({ status }) => isOpen(status.category));

  return (
    <Entrance className="grid max-w-4xl gap-4 lg:grid-cols-[1fr_2fr] lg:grid-rows-[auto_1fr]">
      <OverdueCard linkName={linkName} open={open} today={today} />
      <OpenTasksCard
        linkName={linkName}
        open={open}
        today={today}
        earliestDay={earliestDay}
      />
      <HomeCard title="Tasks by Status Category">
        <StatusCategories counts={totalOf(projects)} />
      </HomeCard>
      <HomeCard title="Projects" className="lg:col-span-2">
        <ProjectList within="card" linkName={linkName} projects={projects} />
      </HomeCard>
    </Entrance>
  );
}

function totalOf(projects: ListedProject[]): TaskCounts {
  const total = { ...NO_TASKS };
  for (const { taskCounts } of projects) {
    for (const category of statusCategories) {
      total[category] += taskCounts[category];
    }
  }
  return total;
}

/** One card, which leads somewhere as a whole if it has an address. */
function HomeCard({
  title,
  href,
  className,
  cardClassName,
  children,
}: {
  title: string;
  href?: string;
  className?: string;
  cardClassName?: string;
  children: React.ReactNode;
}) {
  const id = useId();

  return (
    <section aria-labelledby={id} className={cn("min-w-0", className)}>
      <Card className={cn("group/card relative h-full", cardClassName)}>
        {/* Around all of it, also to be seen on orange when it has the focus.
            The card's links to other places lie above this one. */}
        {href && (
          <Link
            href={href}
            aria-labelledby={id}
            className="absolute inset-0 rounded-2xl"
          />
        )}
        <CardContent className="flex flex-col gap-3">
          <SectionHeading
            id={id}
            className="group-has-[>a:hover]/card:underline"
          >
            {title}
          </SectionHeading>
          {children}
        </CardContent>
      </Card>
    </section>
  );
}

type TasksProps = {
  linkName: string;
  /** The viewer's Tasks that aren't finished. */
  open: MyTask[];
  /** Null until the browser says which day it is. */
  today: string | null;
};

/** As high whether there are any or not, and before that's known. */
function OverdueCard({ linkName, open, today }: TasksProps) {
  const days = open
    .filter((task) => today && isOverdue(task, task.status.category, today))
    .map(({ dueDate }) => dueDate!)
    .sort();

  if (days.length === 0) {
    return (
      <HomeCard title="Overdue">
        <div className="text-muted-foreground">
          <p className="text-3xl font-semibold">{today ? 0 : "\u00a0"}</p>
          <p>{today ? "None of your Tasks are Overdue." : "\u00a0"}</p>
        </div>
      </HomeCard>
    );
  }
  return (
    <HomeCard
      title="Overdue"
      href={`/${linkName}/my-tasks?due=overdue`}
      cardClassName="border-transparent bg-destructive-surface bg-none text-destructive-surface-foreground"
    >
      <div>
        <p className="text-3xl font-semibold">
          <EntranceNumber>{days.length}</EntranceNumber>
        </p>
        <p>
          Since <time dateTime={days[0]}>{formatDay(days[0], today)}</time>
        </p>
      </div>
    </HomeCard>
  );
}

function OpenTasksCard({
  linkName,
  open,
  today,
  earliestDay,
}: TasksProps & Props) {
  const nextOn = (day: string) =>
    sortTasks(
      open.filter((task) => !isOverdue(task, task.status.category, day)),
      "due",
    ).slice(0, NEXT);
  const next = today ? nextOn(today) : [];
  /** As many as there can be on any day. */
  const places = nextOn(earliestDay).length;
  const isAllOverdue =
    open.length > 0 && (places === 0 || (today && next.length === 0));

  return (
    <HomeCard
      title="Open Tasks"
      href={`/${linkName}/my-tasks`}
      className="lg:row-span-2"
    >
      <p className="text-3xl font-semibold">
        <EntranceNumber>{open.length}</EntranceNumber>
      </p>
      {open.length === 0 && (
        <p className="text-muted-foreground">
          Nothing to do. Tasks assigned to you show up here.
        </p>
      )}
      {/* Which Tasks are next is only known once the day is. Until then, this
          keeps their place, which is why every row is one line. */}
      <div style={{ minHeight: `${places * 2.5}rem` }}>
        <Rows
          within="card"
          aria-label="Your next Tasks by Due Date"
          className="*:py-0"
        >
          {next.map((task) => (
            <Row key={task.key}>
              <TaskLink
                href={`/${linkName}/${task.key}`}
                task={task}
                className="flex min-h-10 items-center gap-3 hover:underline"
              >
                <ProjectDot color={task.project.color} />
                <span className="sr-only">{task.project.name}</span>
                <span className="shrink-0 text-sm text-muted-foreground max-sm:sr-only">
                  {task.key}
                </span>
                <span data-title className="min-w-0 truncate font-medium">
                  {task.title}
                </span>
                {task.dueDate && (
                  <span className="ml-auto shrink-0 text-sm text-muted-foreground">
                    <DueDate
                      dueDate={task.dueDate}
                      category={task.status.category}
                    />
                  </span>
                )}
              </TaskLink>
            </Row>
          ))}
        </Rows>
        {isAllOverdue && (
          <p className="flex min-h-10 items-center text-muted-foreground">
            All of them are Overdue.
          </p>
        )}
      </div>
    </HomeCard>
  );
}
