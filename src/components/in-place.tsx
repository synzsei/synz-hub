"use client";

import { animate } from "motion/react";
import { Component, Fragment, useLayoutEffect, useRef, useState } from "react";

import { motionSpring } from "@/lib/motion";
import { cn } from "@/lib/utils";

type RoomProps = {
  /** Changes whenever what's in it is replaced. */
  of: unknown;
  /** Nothing is in it now, so it doesn't even need the space before it. */
  isEmpty?: boolean;
  children: React.ReactNode;
};

/** How much shows around what glides, in pixels. */
const AROUND = 4;

/**
 * Lets what's below it glide when its content is replaced by something higher
 * or lower. The content has its full size at once, so that it can be used right
 * away, and appears as far as there's room.
 *
 * It's a class because only those can measure what React is about to replace.
 */
export class MakeRoom extends Component<RoomProps> {
  private element: HTMLDivElement | null = null;
  /** How much more room it takes than its content, while it glides. */
  private extra: number | undefined;
  private stop: (() => void) | undefined;

  getSnapshotBeforeUpdate(before: RoomProps): number | null {
    if (before.of === this.props.of) return null;
    return this.height() + (this.extra ?? (before.isEmpty ? -this.gap() : 0));
  }

  componentDidUpdate(_: RoomProps, __: unknown, room: number | null) {
    if (room === null) return;
    this.stop?.();
    const element = this.element!;
    // From now on it's as good as gone when it's empty, by its margin.
    element.style.display = "flex";
    const end = this.props.isEmpty ? -this.gap() : 0;
    const spring = motionSpring();
    if (spring.duration === 0) return this.finish(end);

    const start = room - this.height();
    // At once, because Motion only starts with the next frame.
    this.take(start);
    const glide = animate(start, end, {
      ...spring,
      onUpdate: (extra) => this.take(extra),
      onComplete: () => this.finish(end),
    });
    this.stop = () => glide.stop();
  }

  componentWillUnmount() {
    // Next.js keeps this page after leaving it, and may show it again.
    if (this.stop) this.finish(this.props.isEmpty ? -this.gap() : 0);
  }

  private height() {
    const { offsetHeight, clientHeight } = this.element!;
    const border = offsetHeight - clientHeight;
    return this.element!.getBoundingClientRect().height - border;
  }

  /** The space that its parent leaves before it. */
  private gap() {
    const parent = this.element?.parentElement;
    return (parent && parseFloat(getComputedStyle(parent).rowGap)) || 0;
  }

  private take(extra: number) {
    this.extra = extra;
    Object.assign(this.element!.style, {
      // A little around it shows too, for the outline of the focus.
      border: `${AROUND}px solid transparent`,
      margin: `-${AROUND}px`,
      width: `calc(100% + ${2 * AROUND}px)`,
      marginBottom: `${extra - AROUND}px`,
      // What there's no room for would cover what's below. What opens gets a mask,
      // because what's clipped in another way can't be pressed. But a mask can't
      // show more than the box, which is too low for something larger that leaves.
      ...(extra > 0
        ? { clipPath: `inset(0 0 ${-extra}px)`, mask: "" }
        : {
            clipPath: "",
            mask: `linear-gradient(#000 0 0) 0 0 / 100% calc(100% + ${extra}px) no-repeat border-box`,
          }),
    });
  }

  private finish(extra: number) {
    this.stop?.();
    this.stop = undefined;
    this.extra = extra || undefined;
    const { style } = this.element!;
    style.border = style.width = style.clipPath = style.mask = "";
    style.margin = extra ? `0 0 ${extra}px` : "";
  }

  render() {
    return (
      <div
        ref={(element) => {
          this.element = element ?? this.element;
        }}
        className="relative flex w-full flex-col empty:hidden"
      >
        {this.props.children}
      </div>
    );
  }
}

/**
 * Shows something in place of something else, or of nothing: a form instead of
 * what it edits, or a message. They fade into each other, and what's below
 * makes room.
 */
export function InPlace({
  children,
  isOpen = Boolean(children),
  isKept = false,
  closed,
}: {
  /** What opens. While it leaves, it stays as it was last. */
  children: React.ReactNode;
  isOpen?: boolean;
  /** Keeps everything typed in it while it's closed, to open it again. */
  isKept?: boolean;
  /** What's there while it isn't open. */
  closed?: React.ReactNode;
}) {
  return (
    <MakeRoom of={isOpen} isEmpty={!isOpen && !closed}>
      <Layer isShown={!isOpen}>{closed}</Layer>
      <Layer isShown={isOpen} isKept={isKept}>
        {children}
      </Layer>
    </MakeRoom>
  );
}

/** One of the things that take turns. The one that leaves lies over the other. */
function Layer({
  isShown,
  isKept = false,
  children,
}: {
  isShown: boolean;
  isKept?: boolean;
  children: React.ReactNode;
}) {
  const [last, setLast] = useState({ isShown, isKept, children, round: 0 });
  const [isFading, setIsFading] = useState(false);
  const shown = isShown ? children : last.children;
  if (
    isShown !== last.isShown ||
    isKept !== last.isKept ||
    shown !== last.children
  ) {
    // It starts anew when it opens again, unless it was kept for that.
    const isNew = isShown && !last.isShown && !last.isKept;
    setLast({
      isShown,
      isKept,
      children: shown,
      round: last.round + (isNew ? 1 : 0),
    });
    if (isShown !== last.isShown) setIsFading(true);
  }

  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = layer.current;
    if (!isFading || !element) return;
    const finish = () => {
      if (isShown) element.style.opacity = "";
      setIsFading(false);
    };
    // The one that leaves is faster, so that they don't blur each other.
    const spring = motionSpring(isShown ? 1 : 0.5);
    if (spring.duration === 0) return finish();

    // One that comes back while it leaves continues from there.
    if (isShown) element.style.opacity ||= "0";
    let isCutShort = false;
    const fade = animate(element, { opacity: isShown ? 1 : 0 }, spring);
    void fade.then(() => {
      if (!isCutShort) finish();
    });
    return () => {
      isCutShort = true;
      fade.stop();
    };
  }, [isFading, isShown]);

  const isThere = isShown || isFading;
  if (!shown || (!isThere && !isKept)) return null;
  return (
    <div
      ref={layer}
      inert={!isShown}
      hidden={!isThere}
      className={cn(
        "flex w-full flex-col",
        !isShown && "absolute inset-x-0 top-0",
      )}
    >
      <Fragment key={last.round}>{shown}</Fragment>
    </div>
  );
}
