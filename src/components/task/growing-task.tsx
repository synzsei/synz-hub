"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";

import { glideFrom } from "@/components/glide-to-place";
import { Card, CardContent } from "@/components/ui/card";
import { glideTiming, motionTime } from "@/lib/motion";
import {
  cardOf,
  isOneLine,
  openedCard,
  openedFrom,
  openFrom,
  returnedFrom,
  returnToPlace,
  type Seen,
  titleIn,
} from "@/lib/opened-task";
import { cn } from "@/lib/utils";
import type { TaskSummary } from "@/server/data/tasks";

/*
 * A Task's card grows into its page, and shrinks into its card again on the way
 * back. All of it is among the gray shapes that show meanwhile, so it's gone
 * with them, and there's never anything above a page that's there.
 */

/** Leads to a Task from its card or row, whose title has `data-title`. */
export function TaskLink({
  task,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "prefetch" | "onNavigate"> & {
  task: TaskSummary;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  return (
    <Link
      ref={link}
      // There can be hundreds. The sidebar loads what they share.
      prefetch={false}
      onNavigate={() => openFrom(link.current!, task)}
      {...props}
    />
  );
}

/**
 * Reads something of the page that's opened, once the address is the new one.
 * While React renders, it's still the last. This shows in the same frame.
 */
function useOnArrival<T>(read: () => T | undefined) {
  const [value, setValue] = useState<T>();
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useLayoutEffect(() => setValue(read()), [read]);
  return value;
}

/**
 * Where a Task's page leads back to: its Project, with the filters and sort it
 * was opened from.
 */
export function useWayBack(project: string) {
  const from = useOnArrival(openedFrom);
  return from?.split("?")[0] === project ? from : project;
}

type Left = { page: Seen; card: Seen };

/** The Task's page that someone left, and the card it shrinks into. */
function leftPage(): Left | undefined {
  const from = returnedFrom();
  if (!from?.page || from.place === "hidden" || motionTime() === 0) return;
  return { page: from.page, card: from.opened.card };
}

/** What changes size: a card without anything on it. */
const surface = "absolute inset-0 overflow-hidden rounded-2xl border";
const lit = "bg-linear-155 from-card-lit to-card to-55%";

/*
 * These three find out themselves where someone comes from. Only the page of all
 * components tells them, because it has no Task.
 */

/** The card of a Task's page while that loads, which grows from its card. */
export function GrowingCard({
  example,
  children,
}: {
  example?: Seen;
  children: React.ReactNode;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const opened = useOnArrival(openedCard);
  const from = example ?? opened;
  useLayoutEffect(() => {
    if (from) grow(holder.current!, from);
  }, [from]);

  return (
    <div ref={holder} className="relative max-w-4xl">
      <div data-slot="growing-card" className={cn(surface, lit)} />
      <Card className="relative border-transparent bg-none">
        <CardContent className="flex flex-col gap-4">{children}</CardContent>
      </Card>
    </div>
  );
}

/** The title of the Task that's opened, or a shape if that isn't known. */
export function GrowingTitle({
  example,
  children,
}: {
  example?: Seen;
  children?: React.ReactNode;
}) {
  const opened = useOnArrival(openedCard);
  const card = example ?? opened;
  if (!card) return children;
  return (
    <span
      data-title
      data-slot="growing-title"
      className="min-w-0 flex-1 text-2xl font-semibold"
    >
      {card.title.text}
    </span>
  );
}

/** Goes with the shapes of a Project, for the Task's page that someone left. */
export function ShrinkingCard({ example }: { example?: Left }) {
  const holder = useRef<HTMLDivElement>(null);
  const left = useOnArrival(leftPage);
  const seen = example ?? left;
  useLayoutEffect(() => {
    if (seen) shrink(holder.current!, seen.page, seen.card);
  }, [seen]);

  if (!seen) return null;
  const { x, y, width, height } = seen.card.box;
  return (
    <div
      ref={holder}
      className="pointer-events-none fixed z-10"
      style={{ left: x, top: y, width, height }}
    >
      <div
        data-slot="growing-card"
        className={cn(surface, lit, "border-transparent")}
        style={{ borderRadius: seen.card.radius }}
      />
    </div>
  );
}

/**
 * Brings a Project's page back to where it was, once it's there. If the Task has
 * another place by now, its card goes on there from where the page shrank to.
 */
export function useReturnToPlace(holder: React.RefObject<HTMLElement | null>) {
  const moving = useRef<ReturnType<typeof returnToPlace>>(undefined);
  useLayoutEffect(() => {
    moving.current = returnToPlace(holder.current!);
  }, [holder]);

  // The page may first show what the browser still had, with the card in its old
  // place, and the newest a moment later.
  useLayoutEffect(() => {
    if (!moving.current) return;
    const { task, from } = moving.current;
    const card = cardOf(task);
    const copy = document.querySelector(
      '[data-slot="leaving-shapes"] [data-slot="growing-card"]',
    )?.parentElement;
    if (!card || !copy) {
      moving.current = undefined;
      return;
    }
    const to = card.getBoundingClientRect();
    const [x, y] = [to.x - from.x, to.y - from.y];
    if (Math.hypot(x, y) < 1) return;
    moving.current = undefined;
    glideFrom(holder, card.dataset.glides!, from);
    // The copy among the shapes goes along, or it would seem to stay behind.
    copy.animate({ translate: ["0px", `${x}px ${y}px`] }, glideTiming());
  });
}

function grow(holder: HTMLElement, from: Seen) {
  if (motionTime() === 0) return;
  const [surface, content] = holder.children as Iterable<HTMLElement>;
  const title = titleIn(content)!;
  const timing = glideTiming();
  const to = surface.getBoundingClientRect();
  const radius = getComputedStyle(surface).borderRadius;

  const inset = sidesFrom(from.box, to);
  surface.animate(
    [{ offset: 0, inset, borderRadius: from.radius, borderColor: "#0000" }],
    timing,
  );
  content.animate(
    {
      clipPath: [
        `inset(${inset} round ${from.radius})`,
        `inset(0px round ${radius})`,
      ],
    },
    timing,
  );
  const old = fadeOut(from, surface, timing);
  glideTitle(title, from.title, titleIn(old)!, timing);
  fadeInAround(title, content, timing);
  keepShapesFrom(holder, timing);
}

function shrink(holder: HTMLElement, page: Seen, card: Seen) {
  const surface = holder.firstElementChild as HTMLElement;
  const timing = glideTiming();
  surface.animate(
    [
      {
        offset: 0,
        inset: sidesFrom(page.box, card.box),
        borderRadius: page.radius,
        borderColor: getComputedStyle(document.body).borderColor,
      },
    ],
    timing,
  );
  const old = fadeOut(page, surface, timing);

  const copy = card.copy.cloneNode(true) as HTMLElement;
  holder.append(copy);
  const title = titleIn(copy)!;
  // Someone may have changed it since.
  title.textContent = page.title.text;
  title.dataset.slot = "growing-title";
  copy.animate([{ offset: 0, backgroundColor: "#0000" }], timing);
  glideTitle(title, page.title, titleIn(old)!, timing);
  fadeInAround(title, copy, timing);
  keepShapesFrom(holder, timing);
}

/** Lets what was there before fade away on the surface. */
function fadeOut(
  { copy }: Seen,
  surface: HTMLElement,
  timing: KeyframeAnimationOptions,
) {
  const old = copy.cloneNode(true) as HTMLElement;
  Object.assign(old.style, { top: "-1px", left: "-1px", opacity: "0" });
  surface.append(old);
  old.animate({ opacity: [1, 0, 0], offset: [0, 0.5, 1] }, timing);
  return old;
}

/**
 * Lets a title glide from where it was. If its lines break in another way, the
 * old one fades away meanwhile, or words would jump.
 */
function glideTitle(
  title: HTMLElement,
  from: Seen["title"],
  old: HTMLElement,
  timing: KeyframeAnimationOptions,
) {
  const to = title.getBoundingClientRect();
  const scale = from.size / parseFloat(getComputedStyle(title).fontSize);
  const isSame = from.isOneLine && isOneLine(title);
  if (isSame) old.style.visibility = "hidden";
  const move = `translate(${from.box.x - to.x}px, ${from.box.y - to.y}px)`;
  title.style.transformOrigin = "0 0";
  title.animate(
    [
      {
        offset: 0,
        transform: `${move} scale(${scale})`,
        ...(!isSame && { opacity: 0 }),
      },
    ],
    timing,
  );
}

/** Lets everything in a holder fade in, except for one part of it. */
function fadeInAround(
  part: Element,
  holder: Element,
  timing: KeyframeAnimationOptions,
) {
  for (let kept = part; kept !== holder; kept = kept.parentElement!) {
    for (const other of kept.parentElement!.children) {
      if (other !== kept) other.animate([{ offset: 0, opacity: 0 }], timing);
    }
  }
}

/** Shapes fade in as a whole, but not what grows or shrinks among them. */
function keepShapesFrom(part: Element, timing: KeyframeAnimationOptions) {
  const shapes = part.closest('[data-slot="shapes"]');
  if (!shapes) return;
  for (const fade of shapes.getAnimations()) fade.cancel();
  fadeInAround(part, shapes, timing);
}

/** How far each side of a box is within that of another, as CSS has it. */
const sidesFrom = (from: DOMRect, to: DOMRect) =>
  [
    from.top - to.top,
    to.right - from.right,
    to.bottom - from.bottom,
    from.left - to.left,
  ]
    .map((distance) => `${distance}px`)
    .join(" ");
