"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { animate } from "motion/react";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { motionSpring, motionTime } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Kind = "chosen" | "pointed";
type Place = { box: DOMRect; opacity: string };

/** What the items of a group have to know of each other. */
function createGroup() {
  const left = new Map<Kind, Place>();
  let forgetPointed = () => {};

  return {
    /** Where this background was, if an item gets it from another right now. */
    placeOf: (kind: Kind) => left.get(kind),
    leave(kind: Kind, place: Place) {
      left.set(kind, place);
      // Whichever gets it in the same change has done so by then.
      queueMicrotask(() => {
        if (left.get(kind) === place) left.delete(kind);
      });
    },
    /** Gives an item the fainter background, and takes it from the last one. */
    point(forget: () => void) {
      forgetPointed();
      forgetPointed = forget;
    },
  };
}
const GroupContext = createContext<ReturnType<typeof createGroup> | null>(null);

/**
 * Holds items that share a background, which glides to the one that's chosen. A
 * fainter one follows the mouse. Both are only decoration: what's chosen has to
 * be marked for screen readers too.
 */
export function Glide({ className, ...props }: React.ComponentProps<"div">) {
  const [group] = useState(createGroup);

  return (
    <GroupContext value={group}>
      <div
        data-slot="glide"
        // The backgrounds stay behind the text of all items, but not further.
        className={cn("isolate", className)}
        {...props}
      />
    </GroupContext>
  );
}

/** One item of a `Glide`. It can't have a background of its own. */
export function GlideItem({
  isChosen,
  render,
  children,
  ...props
}: useRender.ComponentProps<"div"> & {
  isChosen: boolean;
  "data-shown"?: "hover";
}) {
  const group = useContext(GroupContext)!;
  const [mouse, setMouse] = useState<"over" | "leaving" | undefined>(
    props["data-shown"] === "hover" ? "over" : undefined,
  );

  return useRender({
    render,
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: "relative rounded-md",
        ...(isChosen && { "data-chosen": "" }),
        onPointerEnter: ({ pointerType }) => {
          if (pointerType !== "mouse") return;
          group.point(() => setMouse(undefined));
          setMouse("over");
        },
        onPointerLeave: () => setMouse((mouse) => mouse && "leaving"),
        children: (
          <>
            {mouse && (
              <Background
                kind="pointed"
                className="-z-2 bg-muted"
                isLeaving={mouse === "leaving"}
                onGone={() => setMouse(undefined)}
              />
            )}
            {isChosen && (
              <Background kind="chosen" className="-z-1 bg-accent" />
            )}
            {children}
          </>
        ),
      },
      props,
    ),
  });
}

/** Lies behind its item, and gets there from the one that had it before. */
function Background({
  kind,
  className,
  isLeaving = false,
  onGone,
}: {
  kind: Kind;
  className: string;
  isLeaving?: boolean;
  onGone?: () => void;
}) {
  const group = useContext(GroupContext)!;
  const span = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const element = span.current!;
    const holder = element.closest('[data-slot="glide"]')!;
    // Within the group, because that may stay in place while the page scrolls.
    const place = () => {
      const { x, y } = holder.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return new DOMRect(box.x - x, box.y - y, box.width, box.height);
    };

    const from = group.placeOf(kind);
    if (kind === "pointed") element.style.opacity = from?.opacity ?? "0";
    const glide = from && glideFrom(from.box, place(), element);
    return () => {
      const was = { box: place(), opacity: getComputedStyle(element).opacity };
      glide?.stop();
      group.leave(kind, was);
    };
  }, [group, kind]);

  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    if (kind !== "pointed") return;
    let isCutShort = false;
    const fade = animate(
      span.current!,
      { opacity: isLeaving ? 0 : 1 },
      motionSpring(),
    );
    void fade.then(() => {
      if (isLeaving && !isCutShort) gone.current?.();
    });
    return () => {
      isCutShort = true;
      fade.stop();
    };
  }, [kind, isLeaving]);

  return (
    <span
      ref={span}
      data-slot={`glide-${kind}`}
      aria-hidden
      className={cn("absolute inset-0 rounded-md", className)}
    />
  );
}

/** Puts a background where it was, and lets it go to where it belongs. */
function glideFrom(from: DOMRect, to: DOMRect, element: HTMLElement) {
  // On phones, the menu may be closed.
  if (motionTime() === 0 || !from.width || !to.width) return;
  const start = {
    top: from.top - to.top,
    left: from.left - to.left,
    right: to.right - from.right,
    bottom: to.bottom - from.bottom,
  };
  // At once, because Motion only starts with the next frame.
  for (const [side, distance] of Object.entries(start)) {
    element.style.setProperty(side, `${distance}px`);
  }
  return animate(
    element,
    { top: 0, left: 0, right: 0, bottom: 0 },
    motionSpring(),
  );
}
