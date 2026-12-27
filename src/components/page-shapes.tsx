import { Fragment } from "react";

import { Shapes } from "@/components/page";
import { PageCard } from "@/components/section-card";
import {
  GrowingCard,
  GrowingTitle,
  ShrinkingCard,
} from "@/components/task/growing-task";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  panel,
} from "@/components/ui/card";
import { homeGrid, NEXT_TASKS } from "@/components/workspace/home-layout";
import { defaultStatuses, projectColors } from "@/lib/project-rules";
import { cn } from "@/lib/utils";

/*
 * What a page shows while it loads: gray shapes where its parts will be, so that
 * little moves when they arrive. Each follows the layout of its page, and has to
 * change with it. How much there will be isn't known, so that's a guess.
 */

function Shape({ className }: { className: string }) {
  return (
    <span
      data-slot="shape"
      className={cn("shrink-0 animate-breathe bg-shape", className)}
    />
  );
}

/** A line of text, as high as that is in the size that the classes give it. */
export function Line({ className }: { className?: string }) {
  return (
    <span className={cn("flex h-lh min-w-0 items-center", className)}>
      <Shape className="h-[0.75em] w-full rounded-sm" />
    </span>
  );
}

/** A button or a field. */
export function Control({
  isSmall,
  className,
}: {
  isSmall?: boolean;
  className?: string;
}) {
  return (
    <Shape
      className={cn(
        "rounded-md",
        isSmall ? "h-control-sm" : "h-control",
        className,
      )}
    />
  );
}

/**
 * A small button that's exactly as wide as the real one. That takes its label,
 * because not every computer draws text equally wide.
 */
const LabelledControl = ({ label }: { label: string }) => (
  <span
    data-slot="shape"
    className={cn(
      buttonVariants({ variant: "outline", size: "sm" }),
      "animate-breathe border-transparent bg-shape",
    )}
  >
    <span className="invisible">{label}</span>
  </span>
);

const Dot = () => <Shape className="size-2.5 rounded-full" />;

/** Repeats something with widths that differ, as those of names do. */
function some(
  count: number,
  widths: string[],
  render: (width: string) => React.ReactNode,
) {
  return Array.from({ length: count }, (_, i) => (
    <Fragment key={i}>{render(widths[i % widths.length])}</Fragment>
  ));
}
const TITLES = ["w-48", "w-32", "w-56", "w-40", "w-36"];
const LABELS = ["w-16", "w-20", "w-14"];
/** As many as a new Project has. */
const STATUSES = defaultStatuses.length;

function Heading({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-3 pt-2">
      <div className="flex-1">
        <Line className="w-32 text-xl" />
      </div>
      {children}
    </div>
  );
}

const Filters = () => (
  <div className="flex flex-wrap items-center gap-2">
    {some(4, ["w-20", "w-24"], (width) => (
      <Control isSmall className={width} />
    ))}
    <Control className="w-36" />
  </div>
);

function Section({ children }: { children: React.ReactNode }) {
  return (
    <PageCard>
      <Line className="w-28" />
      {children}
    </PageCard>
  );
}

export function HomeShapes() {
  const card = (className: string, children: React.ReactNode) => (
    <Card className={cn("min-w-0", className)}>
      <CardContent className="flex flex-col gap-3">
        <Line className="w-24" />
        {children}
      </CardContent>
    </Card>
  );

  return (
    <Shapes>
      <Heading />
      <div className={homeGrid}>
        {card(
          "",
          <div>
            <Line className="w-10 text-3xl" />
            <Line className="w-40" />
          </div>,
        )}
        {card(
          "lg:row-span-2",
          <>
            <Line className="w-10 text-3xl" />
            <div>
              {some(NEXT_TASKS, TITLES, (width) => (
                <div className="flex min-h-10 items-center gap-3">
                  <Dot />
                  <Line className={width} />
                </div>
              ))}
            </div>
          </>,
        )}
        {card(
          "",
          <>
            <Shape className="h-3 rounded-full" />
            <div className="flex flex-col gap-1.5">
              {some(4, LABELS, (width) => (
                <Line className={width} />
              ))}
            </div>
          </>,
        )}
        {card(
          "lg:col-span-2",
          <div>
            {some(3, TITLES, (width) => (
              <div className="flex items-center gap-3 py-2">
                <Dot />
                <Line className={width} />
                <Line className="ml-auto w-24" />
              </div>
            ))}
          </div>,
        )}
      </div>
    </Shapes>
  );
}

/** Shows the board or the list, whichever the page will: see project-view.ts. */
export function ProjectShapes() {
  return (
    <Shapes>
      <ShrinkingCard />
      <Heading>
        <Line className="w-24 text-sm" />
      </Heading>
      <div className="flex max-w-3xl flex-wrap gap-2">
        <Control className="grow basis-60" />
        <Control className="w-36" />
        <Control className="w-20" />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Shape className="h-[calc(var(--control-sm)+6px)] w-28 rounded-lg" />
        <Filters />
        <Line className="w-36 text-sm" />
      </div>
      <div
        data-slot="board-shapes"
        className="-mx-(--gutter) -mb-6 flex grow gap-2 overflow-hidden px-(--gutter) pb-4 in-data-[view=list]:hidden"
      >
        {some(STATUSES, LABELS, (width) => (
          <div
            className={cn(panel, "min-h-60 min-w-49 flex-1 max-md:min-w-[78%]")}
          >
            <StatusLine width={width} />
            {some(2, ["w-3/4", "w-1/2"], (width) => (
              <div className="rounded-lg bg-muted py-1.5 pr-1.5 pl-2.5 not-last:mb-1">
                <div className="flex min-h-6 items-start">
                  <Line className={width} />
                </div>
                <Line className="w-12 text-sm" />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div
        data-slot="list-shapes"
        className="hidden flex-col gap-2 in-data-[view=list]:flex"
      >
        {some(STATUSES, LABELS, (width) => (
          <div className={panel}>
            <StatusLine width={width} />
            {some(2, TITLES, (width) => (
              <div className="flex min-h-9 items-center gap-3 px-2.5">
                <Line className="w-12 text-sm" />
                <Line className={width} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </Shapes>
  );
}

const StatusLine = ({ width }: { width: string }) => (
  <div className="px-2 py-1.5 text-sm">
    <Line className={width} />
  </div>
);

export function TaskShapes() {
  return (
    <Shapes>
      <div className="pt-4">
        <GrowingCard>
          <div className="flex items-center gap-2 text-sm">
            <Dot />
            <Line className="w-20" />
            <Line className="w-14" />
          </div>
          <div className="flex items-start justify-between gap-3">
            <GrowingTitle>
              <Line className="w-64 min-w-0 shrink text-2xl" />
            </GrowingTitle>
            {/* Or the title beside it would be less wide, and break elsewhere. */}
            <LabelledControl label="Edit title" />
          </div>
          <div className="flex flex-wrap gap-3 *:flex-1 *:basis-44">
            {some(4, LABELS, (width) => (
              <div className="flex flex-col gap-1.5">
                <Line className={cn("text-sm", width)} />
                <Control />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-3">
            <div>
              <Line className="w-full max-w-prose" />
              <Line className="w-2/3 max-w-md" />
            </div>
            <Control isSmall className="w-32" />
          </div>
          <Control isSmall className="w-42" />
          <Control isSmall className="w-28" />
          <div className="flex flex-col gap-4 border-t pt-4">
            <Line className="w-20" />
            <div className="flex flex-col gap-3 text-sm">
              {some(3, ["w-64", "w-72"], (width) => (
                <Line className={width} />
              ))}
            </div>
          </div>
        </GrowingCard>
      </div>
    </Shapes>
  );
}

/** A page with a heading and rows, such as the Inbox. */
function ListShapes({
  before,
  rowClassName = "min-h-control-sm",
  children,
  className,
}: {
  before?: React.ReactNode;
  className?: string;
  rowClassName?: string;
  /** What's in a row, whose name is this wide. */
  children: (width: string) => React.ReactNode;
}) {
  return (
    <Shapes>
      <Heading />
      {before}
      <div className={cn(panel, className)}>
        {some(NEXT_TASKS, TITLES, (width) => (
          <div className="px-2.5 py-2">
            <div className={cn("flex items-center gap-3", rowClassName)}>
              {children(width)}
            </div>
          </div>
        ))}
      </div>
    </Shapes>
  );
}

/** A name with something smaller below it. */
const TwoLines = ({ width }: { width: string }) => (
  <div className="min-w-0 flex-1">
    <Line className={width} />
    <Line className="w-24 text-sm" />
  </div>
);

export const MyTasksShapes = () => (
  <ListShapes before={<Filters />}>
    {(width) => (
      <>
        <Dot />
        <Line className={cn("min-w-0 shrink", width)} />
        <Control isSmall className="ml-auto w-12" />
      </>
    )}
  </ListShapes>
);

export const InboxShapes = () => (
  <ListShapes>{(width) => <TwoLines width={width} />}</ListShapes>
);

export const MembersShapes = () => (
  <ListShapes className="max-w-4xl">
    {(width) => (
      <>
        <TwoLines width={width} />
        <Control isSmall className="w-20" />
      </>
    )}
  </ListShapes>
);

export const ArchivedShapes = () => (
  <ListShapes rowClassName="">
    {(width) => (
      <>
        <Dot />
        <Line className={width} />
        <Line className="ml-auto w-24" />
      </>
    )}
  </ListShapes>
);

export const TrashShapes = () => (
  <ListShapes before={<Line className="w-full max-w-prose" />}>
    {(width) => (
      <>
        <TwoLines width={width} />
        <Control isSmall className="w-18" />
      </>
    )}
  </ListShapes>
);

const Field = ({ height }: { height?: string }) => (
  <div className="flex max-w-xl flex-col gap-1.5">
    <Line className="w-16 text-sm" />
    {height ? (
      <Shape className={cn("rounded-md", height)} />
    ) : (
      <Control className="w-full" />
    )}
  </div>
);

/** The description and the color of a Project. */
const ProjectFields = () => (
  <>
    <Field height="h-20" />
    <div className="flex max-w-xl flex-col gap-1.5">
      <Line className="w-12 text-sm" />
      <div className="flex flex-wrap gap-2">
        {some(projectColors.length, ["w-16", "w-18"], (width) => (
          <Control isSmall className={width} />
        ))}
      </div>
    </div>
  </>
);

export const NewProjectShapes = () => (
  <Shapes>
    <Heading />
    <PageCard>
      <Field />
      <Field />
      <ProjectFields />
      <Control className="w-32" />
    </PageCard>
  </Shapes>
);

export const ProjectSettingsShapes = () => (
  <Shapes>
    <Heading />
    <Section>
      <Field />
      <ProjectFields />
      <Control className="w-16" />
      <Line className="w-full max-w-md text-sm" />
    </Section>
    <Section>
      <Line className="w-full max-w-prose" />
      {some(3, TITLES, (width) => (
        <div className="flex items-center gap-3">
          <TwoLines width={width} />
          <Control isSmall className="w-20" />
        </div>
      ))}
    </Section>
  </Shapes>
);

/** The settings of a Workspace or an account. */
export const SettingsShapes = () => (
  <Shapes>
    <Heading />
    <Section>
      <Field />
      <Control className="w-16" />
      <Line className="w-32" />
      <Line className="w-full max-w-md text-sm" />
    </Section>
    <Section>
      <Line className="w-full max-w-prose" />
      <Field />
      <Control className="w-44" />
    </Section>
  </Shapes>
);

/** A page with one short form. */
export const FormShapes = () => (
  <Shapes>
    <Heading />
    <PageCard>
      <Field />
      <Field />
      <Control className="w-32" />
    </PageCard>
  </Shapes>
);

/** The start page, which lists the User's Workspaces. */
export const StartShapes = () => (
  <ListShapes rowClassName="">
    {(width) => <Line className={width} />}
  </ListShapes>
);

/** A page before signing in: one card, as in `AuthCard`. */
export const AuthShapes = ({
  fields = 0,
  hasDescription = false,
}: {
  fields?: number;
  hasDescription?: boolean;
}) => (
  // In the middle of the screen, so it doesn't take all of it.
  <Shapes className="grow-0">
    <Card>
      <CardHeader>
        <Line className="w-32 text-lg" />
        {hasDescription && (
          <div>
            <Line />
            <Line className="w-2/3" />
          </div>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {some(fields, [""], () => (
          <Field />
        ))}
        <Control className="w-full" />
      </CardContent>
      <CardFooter>
        <Line className="w-48" />
      </CardFooter>
    </Card>
  </Shapes>
);
