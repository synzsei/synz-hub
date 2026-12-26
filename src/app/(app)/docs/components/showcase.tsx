"use client";

import { ArrowUpIcon, ChevronDownIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Avatar } from "@/components/avatar";
import { ConfirmButton } from "@/components/confirm-button";
import {
  Form,
  Message,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/form";
import { Count } from "@/components/count";
import { EntranceNumber } from "@/components/entrance";
import { Glide, GlideItem } from "@/components/glide";
import { GlideToPlace } from "@/components/glide-to-place";
import { PageHeading, SectionHeading } from "@/components/headings";
import { InPlace } from "@/components/in-place";
import { Markdown } from "@/components/markdown";
import { MenuField } from "@/components/menu-field";
import { Control, Line } from "@/components/page-shapes";
import { ColorField } from "@/components/project/color-field";
import { ProjectDot } from "@/components/project/project-color";
import { ProjectProgress } from "@/components/project/project-progress";
import { StatusCategories } from "@/components/project/status-categories";
import { StatusHeading } from "@/components/project/status-heading";
import { StatusMark } from "@/components/project/status-mark";
import { NoRows, Row, Rows } from "@/components/rows";
import { SectionCard } from "@/components/section-card";
import {
  GrowingCard,
  GrowingTitle,
  ShrinkingCard,
} from "@/components/task/growing-task";
import { MoveToButton, MoveToMenu } from "@/components/task/move-to-menu";
import { PriorityLabel } from "@/components/task/priority-label";
import { DueDate, TaskDetails } from "@/components/task/task-details";
import { TextLink } from "@/components/text-link";
import { ThemeMenu } from "@/components/theme";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  panel,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { motionTime } from "@/lib/motion";
import { see, type Seen } from "@/lib/opened-task";
import {
  defaultStatuses,
  NO_TASKS,
  projectColors,
  statusCategories,
  statusCategoryNames,
} from "@/lib/project-rules";
import { priorities } from "@/lib/task-rules";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";

/** Each color with what it's for. The classes are whole, so Tailwind finds them. */
const COLORS = [
  ["bg-background", "Page"],
  ["bg-foreground", "Text"],
  ["bg-muted-foreground", "Quiet text"],
  ["bg-card", "Card, field, button"],
  ["bg-card-lit", "A card's lit corner"],
  ["bg-popover", "Floating"],
  ["bg-muted", "Raised"],
  ["bg-accent", "Chosen, on raised"],
  ["bg-border", "Line"],
  ["bg-input", "Edge of a field"],
  ["bg-primary", "Action, chosen, Active"],
  ["bg-primary-hover", "Action, hovered"],
  ["bg-done", "Done, Progress"],
  ["bg-gray", "Not started, Canceled"],
  ["bg-shape", "Shape of what loads"],
  ["bg-destructive", "Overdue, Urgent, delete"],
];

/** Colors that text lies on, with the color of that text. */
const FILLED = [
  ["bg-primary text-primary-foreground", "Action"],
  ["bg-destructive-surface text-destructive-surface-foreground", "Overdue"],
  ["bg-today text-today-foreground", "Due today"],
];

const VARIANTS = ["default", "outline", "ghost", "destructive"] as const;
const YEARS_AGO = "2020-02-29";
const YEARS_AHEAD = "2099-02-28";
const STATUSES = defaultStatuses.map((status) => ({
  id: status.name,
  ...status,
}));

/**
 * Shows every component in all its states. Those that a pointer or the keyboard
 * bring about are shown by the `data-shown` attribute.
 */
export function Showcase() {
  return (
    <div data-wide className="mx-auto flex max-w-4xl flex-col gap-4 px-6 pb-12">
      <PageHeading actions={<ThemeMenu />}>Components</PageHeading>
      <p className="text-muted-foreground">
        Everything that Synz Hub&apos;s screens are made of. The colors, type,
        spacing and motion are set once, in globals.css.
      </p>
      <Basics />
      <Buttons />
      <Fields />
      <Forms />
      <Floating />
      <Tasks />
      <Pages />
    </div>
  );
}

/** Some examples of one thing, side by side. */
function Examples({ of, children }: { of: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <h3 className="pt-1 text-sm text-muted-foreground">{of}</h3>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

function Basics() {
  return (
    <>
      <SectionHeading>Basics</SectionHeading>
      <Examples of="Colors">
        {COLORS.map(([color, name]) => (
          <span key={color} className="flex w-44 items-center gap-2 text-sm">
            <span
              aria-hidden
              className={`size-6 shrink-0 rounded-sm border border-input ${color}`}
            />
            {name}
          </span>
        ))}
      </Examples>
      <Examples of="Text on colors">
        {FILLED.map(([colors, name]) => (
          <span
            key={name}
            className={`rounded-md px-3 py-1 font-semibold ${colors}`}
          >
            {name}
          </span>
        ))}
      </Examples>
      <Examples of="Type">
        <span className="text-3xl font-semibold">12</span>
        <span className="text-2xl font-semibold">Task title</span>
        <span className="text-xl font-semibold">Page heading</span>
        <span className="text-lg font-semibold">Card heading</span>
        <span className="font-semibold">Section heading</span>
        <span className="font-medium">Name of something</span>
        <span>Text</span>
        <span className="text-sm">Detail</span>
        <span className="text-xs">Shortcut</span>
      </Examples>
      <Examples of="Corners">
        <span className="rounded-xs border border-input px-3 py-2">
          Status mark
        </span>
        <span className="rounded-sm border border-input px-3 py-2">
          Among text
        </span>
        <span className="rounded-md border border-input px-3 py-2">
          Button, field, chosen
        </span>
        <span className="rounded-lg border border-input px-3 py-2">
          Board card, message
        </span>
        <span className="rounded-xl border border-input px-4 py-3">
          Dense panel, menu
        </span>
        <span className="rounded-2xl border border-input px-6 py-4">
          Roomy card, question
        </span>
      </Examples>
      <Examples of="Shadow and motion">
        <span className="rounded-xl border bg-popover px-4 py-3 shadow-float">
          Floating
        </span>
        <span className="rounded-md border px-3 py-2 transition-colors hover:bg-primary hover:text-primary-foreground">
          Hover to see the speed
        </span>
      </Examples>
    </>
  );
}

function Buttons() {
  const [place, setPlace] = useState("Garden");

  return (
    <>
      <SectionHeading>Buttons</SectionHeading>
      {VARIANTS.map((variant) => (
        <Examples key={variant} of={variant}>
          <Button variant={variant}>As it is</Button>
          <Button variant={variant} data-shown="hover">
            Hovered
          </Button>
          <Button variant={variant} data-shown="focus">
            Focused
          </Button>
          <Button variant={variant} disabled>
            Disabled
          </Button>
          <Button variant={variant} size="sm">
            Small
          </Button>
          <Button variant={variant} size="icon-sm" aria-label="Move up">
            <ArrowUpIcon aria-hidden />
          </Button>
        </Examples>
      ))}
      <Examples of="Chosen">
        <Button variant="outline" aria-pressed>
          Outline
        </Button>
        <Button variant="ghost" aria-pressed>
          Ghost
        </Button>
      </Examples>
      <Examples of="Chosen, gliding">
        <Glide className="flex flex-wrap items-center">
          {["Garden", "Greenhouse", "Shed"].map((name) => (
            <GlideItem
              key={name}
              isChosen={name === place}
              render={
                <button
                  type="button"
                  aria-pressed={name === place}
                  onClick={() => setPlace(name)}
                />
              }
              className="min-h-control px-3 py-1 text-muted-foreground transition-colors hover:text-foreground data-chosen:font-semibold data-chosen:text-foreground"
            >
              {name}
            </GlideItem>
          ))}
        </Glide>
        <Glide>
          <GlideItem data-shown="hover" className="px-3 py-1">
            Hovered
          </GlideItem>
        </Glide>
        <Glide>
          <GlideItem isPointed className="px-3 py-1">
            In a menu
          </GlideItem>
        </Glide>
      </Examples>
      <Places />
    </>
  );
}

/** Items that glide to where a change puts them, as on the board. */
function Places() {
  const [names, setNames] = useState(["Dig", "Plant", "Water"]);
  const holder = useRef<HTMLDivElement>(null);

  return (
    <Examples of="Gliding to a place">
      <div ref={holder}>
        <ul className="relative flex gap-1 max-sm:flex-col">
          {names.map((name) => (
            <li
              key={name}
              data-glides={name}
              className="rounded-lg bg-muted px-3 py-1"
            >
              {name}
            </li>
          ))}
        </ul>
      </div>
      <GlideToPlace holder={holder} moved={names[0]} />
      <Button
        variant="outline"
        onClick={() => setNames([names.at(-1)!, ...names.slice(0, -1)])}
      >
        Put the last one first
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          setNames(
            names.includes("Weed")
              ? names.filter((name) => name !== "Weed")
              : [names[0], "Weed", ...names.slice(1)],
          )
        }
      >
        {names.includes("Weed") ? "Remove" : "Add"} one
      </Button>
    </Examples>
  );
}

function Fields() {
  const options = STATUSES.map(({ name }) => (
    <option key={name}>{name}</option>
  ));
  const [statusId, setStatusId] = useState(STATUSES[0].id);
  const menu = {
    value: statusId,
    choices: STATUSES.map(({ id, name, category }) => ({
      value: id,
      name,
      mark: <StatusMark category={category} />,
    })),
    onChoose: setStatusId,
  };

  return (
    <>
      <SectionHeading>Fields</SectionHeading>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <TextField label="Empty" name="a" placeholder="Placeholder" />
        <TextField label="Filled in" name="a" defaultValue="Dig the beds" />
        <TextField label="With a hint" name="a" hint="At least 8 characters." />
        <TextField label="Hovered" name="a" data-shown="hover" />
        <TextField label="Focused" name="a" data-shown="focus" />
        <TextField label="Disabled" name="a" defaultValue="Fixed" disabled />
        <TextField label="Wrong" name="a" defaultValue="dana@" aria-invalid />
        <TextField
          label="Day"
          name="a"
          type="date"
          defaultValue={YEARS_AHEAD}
        />
        <SelectField label="Choice" name="a">
          {options}
        </SelectField>
        <SelectField label="Focused choice" name="a" data-shown="focus">
          {options}
        </SelectField>
        <SelectField label="Disabled choice" name="a" disabled>
          {options}
        </SelectField>
        <MenuField label="Choice saved at once" {...menu} />
        <MenuField label="Disabled menu" disabled {...menu} />
        <TextAreaField label="Long text" defaultValue="Weed first." />
        <TextAreaField label="Disabled long text" disabled />
      </div>
      <ColorField defaultValue="green" />
      <FieldSeparator>or</FieldSeparator>
    </>
  );
}

function Forms() {
  const [isEditing, setIsEditing] = useState(false);
  const [hasMessage, setHasMessage] = useState(false);

  return (
    <>
      <SectionHeading>Forms and messages</SectionHeading>
      <div className="grid gap-6 sm:grid-cols-2">
        <Form
          submitLabel="Save and fail"
          onCancel={() => {}}
          onSubmit={async () => "That name is taken. Try another."}
        >
          <TextField label="Shows a problem" name="a" defaultValue="Planting" />
        </Form>
        <Form
          submitLabel="Save slowly"
          submitVariant="outline"
          onSubmit={() => new Promise((done) => setTimeout(done, 3000))}
        >
          <TextField label="Takes a while" name="a" defaultValue="Planting" />
        </Form>
      </div>
      <Form isRow submitLabel="Add" onSubmit={async () => {}}>
        <Input
          aria-label="In a row"
          placeholder="In a row"
          className="w-auto grow basis-60"
        />
      </Form>
      <Examples of="Opening in place">
        <Button
          variant="outline"
          aria-pressed={hasMessage}
          onClick={() => setHasMessage(!hasMessage)}
        >
          Show a message
        </Button>
      </Examples>
      <InPlace>
        {hasMessage && <Message>What&apos;s below makes room.</Message>}
      </InPlace>
      <InPlace
        isOpen={isEditing}
        closed={
          <div className="flex items-center gap-3">
            <p>Dig the beds</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              Edit in place
            </Button>
          </div>
        }
      >
        <Form
          submitLabel="Save in place"
          onCancel={() => setIsEditing(false)}
          onSubmit={async () => setIsEditing(false)}
        >
          <TextField
            label="Opened in place"
            name="a"
            autoFocus
            defaultValue="Dig the beds"
          />
        </Form>
      </InPlace>
      <Message>The Invitation is on its way.</Message>
      <Message kind="error">Couldn&apos;t save that. Try again.</Message>
    </>
  );
}

function Floating() {
  const [choices, setChoices] = useState({ first: true, second: false });
  const [role, setRole] = useState("Admin");

  return (
    <>
      <SectionHeading>Menus and questions</SectionHeading>
      <Examples of="Press to open">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            Several
            <ChevronDownIcon aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {(["first", "second"] as const).map((name) => (
              <DropdownMenuCheckboxItem
                key={name}
                checked={choices[name]}
                onCheckedChange={(isChosen) =>
                  setChoices({ ...choices, [name]: isChosen })
                }
              >
                The {name}
              </DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem>An action</DropdownMenuItem>
            <DropdownMenuItem disabled>Not now</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            {role}
            <ChevronDownIcon aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuRadioGroup value={role} onValueChange={setRole}>
              {["Owner", "Admin", "Contributor"].map((name) => (
                <DropdownMenuRadioItem key={name} value={name} closeOnClick>
                  {name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <ConfirmButton
          title="Delete this Comment?"
          description="It disappears for everyone, and can't be restored."
          confirmLabel="Delete Comment"
          onConfirm={() => {}}
        >
          Ask first
        </ConfirmButton>
      </Examples>
    </>
  );
}

function Tasks() {
  const [statusId, setStatusId] = useState("Todo");
  const [done, setDone] = useState(3);
  const assignee = { name: "Dana Rivers" };
  const today = useToday();

  return (
    <>
      <SectionHeading>Tasks and Projects</SectionHeading>
      <Examples of="Priority">
        {priorities.map(
          (priority) =>
            priority !== "none" && (
              <PriorityLabel key={priority} priority={priority} />
            ),
        )}
      </Examples>
      <Examples of="Due Date">
        <DueDate dueDate={YEARS_AHEAD} category="active" />
        {today && <DueDate dueDate={today} category="active" />}
        <DueDate dueDate={YEARS_AGO} category="active" />
        <DueDate dueDate={YEARS_AGO} category="active" hidesWord />
        <DueDate dueDate={YEARS_AGO} category="done" />
      </Examples>
      <Examples of="People">
        <Avatar name="Dana Rivers" />
        <Avatar name="Sam" />
      </Examples>
      <Examples of="Together">
        <TaskDetails
          task={{ priority: "high", dueDate: YEARS_AHEAD, assignee }}
          category="active"
        />
        <TaskDetails
          task={{ priority: "urgent", dueDate: YEARS_AGO, assignee }}
          category="active"
        />
        <TaskDetails
          task={{ priority: "urgent", dueDate: YEARS_AGO, assignee }}
          category="active"
          isOnBoard
        />
        <MoveToMenu
          statuses={STATUSES}
          onMove={(_, chosen) => setStatusId(chosen)}
        >
          <MoveToButton taskKey="WEB-1" statusId={statusId} />
        </MoveToMenu>
      </Examples>
      <Examples of="Status Categories">
        {statusCategories.map((category) => (
          <span key={category} className="flex items-center gap-1.5 text-sm">
            <StatusMark category={category} />
            {statusCategoryNames[category]}
          </span>
        ))}
      </Examples>
      <Examples of="How Tasks are spread over them">
        {[{ "not started": 8, active: 4, done: 27, canceled: 1 }, NO_TASKS].map(
          (counts, i) => (
            <div key={i} className="w-64">
              <StatusCategories counts={counts} />
            </div>
          ),
        )}
      </Examples>
      <GrowingExample />
      <EntranceExample />
      <Examples of="Project colors">
        {projectColors.map((color) => (
          <span key={color} className="flex items-center gap-1.5 text-sm">
            <ProjectDot color={color} />
            {color}
          </span>
        ))}
      </Examples>
      <Examples of="Progress">
        <ProjectProgress progress={null} />
        <ProjectProgress progress={0} />
        <ProjectProgress progress={60} />
        <ProjectProgress progress={100} />
      </Examples>
      <Examples of="Changing numbers">
        <ProjectProgress progress={done * 10} />
        <Count count={done} of="done" />
        <Button
          variant="outline"
          size="sm"
          onClick={() => setDone(done < 10 ? done + 1 : 0)}
        >
          One more
        </Button>
        <Button variant="outline" size="sm" onClick={() => setDone(0)}>
          None
        </Button>
        <Count count={120} of="unread" />
      </Examples>
    </>
  );
}

/** A Task does this on its way to its page and back, with another card. */
function GrowingExample() {
  const example = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState<Seen>();
  const [isOpen, setIsOpen] = useState(false);
  /** The large card, while it shrinks. */
  const [page, setPage] = useState<Seen>();

  useEffect(() => {
    if (!page) return;
    const moving = example.current!.getAnimations({ subtree: true });
    const end = () => setPage(undefined);
    Promise.all(moving.map(({ finished }) => finished)).then(end, end);
  }, [page]);

  function toggle() {
    const seen = see(
      example.current!.querySelector<HTMLElement>(
        isOpen ? '[data-slot="card"]' : '[data-slot="example-card"]',
      )!,
    );
    if (!isOpen) setCard(seen);
    setPage(isOpen && motionTime() > 0 ? seen : undefined);
    setIsOpen(!isOpen);
  }

  return (
    <Examples of="A Task's card">
      <div ref={example} className="w-full">
        {isOpen ? (
          <GrowingCard example={card}>
            <div className="flex">
              <GrowingTitle example={card} />
            </div>
            <p>It becomes the page of its Task.</p>
            <p>WEB-1</p>
          </GrowingCard>
        ) : (
          <div
            data-slot="example-card"
            className={cn(
              "w-56 rounded-lg bg-muted px-2.5 py-1.5",
              page && "opacity-0",
            )}
          >
            <p data-title className="font-medium">
              Dig the beds
            </p>
            <p className="text-sm text-muted-foreground">WEB-1</p>
          </div>
        )}
        {card && page && <ShrinkingCard example={{ card, page }} />}
      </div>
      <Button variant="outline" onClick={toggle}>
        {isOpen ? "Close the card" : "Open the card"}
      </Button>
    </Examples>
  );
}

/** Home itself only does this once, until the app is loaded again. */
function EntranceExample() {
  const [times, setTimes] = useState(0);

  return (
    <Examples of="Home's entrance">
      <div
        key={times}
        data-entrance={times > 0 ? "" : undefined}
        className="grid gap-3 sm:grid-cols-2"
      >
        <Card>
          <CardContent className="flex flex-col gap-3">
            <span className="text-3xl font-semibold">
              <EntranceNumber>{12}</EntranceNumber>
            </span>
            <ProjectProgress progress={60} />
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <StatusCategories
              counts={{ "not started": 8, active: 4, done: 27, canceled: 1 }}
            />
          </CardContent>
        </Card>
      </div>
      <Button variant="outline" onClick={() => setTimes(times + 1)}>
        Play it
      </Button>
    </Examples>
  );
}

function Pages() {
  return (
    <>
      <SectionHeading>Parts of pages</SectionHeading>
      <Rows aria-label="Example rows">
        <Row>Rows are a dense panel</Row>
        <Row>A background follows the mouse</Row>
      </Rows>
      <NoRows>What a list says when it has none.</NoRows>
      <section aria-labelledby="example-status" className={panel}>
        <StatusHeading
          id="example-status"
          status={{ id: "a", name: "In Progress", category: "active" }}
          count={2}
        />
        <Rows within="panel" aria-label="Example rows in a panel">
          <Row>Rows under a Status</Row>
        </Rows>
      </section>
      <SectionCard title="Part of a page">
        <p>Such as of its settings.</p>
        <Rows within="card" aria-label="Example rows in a card">
          <Row>Rows in it line up with the rest</Row>
        </Rows>
      </SectionCard>
      <Card className="max-w-sm">
        <CardHeader>
          <h3 className="text-lg font-semibold">Card</h3>
          <CardDescription>For reading and forms.</CardDescription>
        </CardHeader>
        <CardContent>
          Its content, with a <TextLink href="/">link</TextLink>.
        </CardContent>
        <CardFooter>And what else there is to do.</CardFooter>
      </Card>
      <div aria-hidden className={`${panel} flex flex-wrap items-center gap-3`}>
        <Line className="w-32 text-xl" />
        <Line className="w-48" />
        <Control isSmall className="ml-auto w-20" />
        <Control className="w-24" />
      </div>
      <Markdown people={[]}>
        {
          "### Written by Members\n\nWith **bold** words, `code`, [links](https://example.com) and\n\n- lists\n- of things\n\n> and what others said."
        }
      </Markdown>
    </>
  );
}
