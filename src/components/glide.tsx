"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { animate, type Transition } from "motion/react";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { motionSpring } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Kind = "chosen" | "pointed";
type Place = { box: DOMRect; opacity: string };
/** A background that's on the page. */
type Shown = { place: () => Place; letGo: () => void };

/** What the items of a group have to know of each other. */
function createGroup() {
  const shown = new Map<Kind, Shown>();
  const left = new Map<Kind, Place>();
  /** The last one that was pressed, until the mouse moves. */
  let key: KeyboardEvent | undefined;

  return {
    /** Makes this the only one of its kind. Returns where the last one was. */
    take(kind: Kind, background: Shown) {
      const last = shown.get(kind);
      shown.set(kind, background);
      if (!last) return left.get(kind);
      const place = last.place();
      last.letGo();
      return place;
    },
    leave(kind: Kind, background: Shown) {
      if (shown.get(kind) !== background) return;
      shown.delete(kind);
      const place = background.place();
      left.set(kind, place);
      // Whichever gets it in the same change has done so by then.
      queueMicrotask(() => {
        if (left.get(kind) === place) left.delete(kind);
      });
    },
    /** Follows whether someone uses the keyboard. */
    watchKeys() {
      const press = (event: KeyboardEvent) => (key = event);
      const move = () => (key = undefined);
      window.addEventListener("keydown", press, true);
      window.addEventListener("pointermove", move, true);
      return () => {
        window.removeEventListener("keydown", press, true);
        window.removeEventListener("pointermove", move, true);
      };
    },
    /**
     * How a background moves. One that follows the keys is twice as fast for
     * them, and doesn't glide while one is held: that's too fast for any motion.
     */
    spring: (followsKeys: boolean) =>
      motionSpring(followsKeys && key ? (key.repeat ? 0 : 0.5) : 1),
  };
}
const GroupContext = createContext<ReturnType<typeof createGroup> | null>(null);

/**
 * Holds items that share a background, which glides to the one that's chosen. A
 * fainter one follows the mouse. In a menu, there's only one, which follows the
 * mouse and the arrow keys. They're only decoration: what's chosen has to be
 * marked for screen readers too.
 */
export function Glide({ render, ...props }: useRender.ComponentProps<"div">) {
  const [group] = useState(createGroup);
  useEffect(() => group.watchKeys(), [group]);
  const holder = useRender({
    render,
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        ...{ "data-glide": "" },
        // The backgrounds stay behind the text of all items, but not further.
        className: "isolate",
      },
      props,
    ),
  });

  return <GroupContext value={group}>{holder}</GroupContext>;
}

/** One item of a `Glide`. It can't have a background of its own. */
export function GlideItem({
  isChosen = false,
  isPointed,
  render,
  children,
  ...props
}: useRender.ComponentProps<"div"> & {
  isChosen?: boolean;
  /**
   * For an item of a menu: whether the mouse or the arrow keys are at it. Others
   * find out by themselves where the mouse is.
   */
  isPointed?: boolean;
  "data-shown"?: "hover";
}) {
  const [pointer, setPointer] = useState<"here" | "leaving" | undefined>(
    isPointed || props["data-shown"] === "hover" ? "here" : undefined,
  );
  const [wasPointed, setWasPointed] = useState(isPointed);
  if (isPointed !== wasPointed) {
    setWasPointed(isPointed);
    setPointer(isPointed ? "here" : "leaving");
  }
  const followsKeys = isPointed !== undefined;
  const isExample = props["data-shown"] !== undefined;

  const item = useRef<HTMLElement>(null);
  // React would also count a dialog that the item opens as a part of it.
  useEffect(() => {
    if (followsKeys || isExample) return;
    const element = item.current!;
    const enter = ({ pointerType }: PointerEvent) => {
      if (pointerType === "mouse") setPointer("here");
    };
    const leave = () => setPointer((pointer) => pointer && "leaving");
    element.addEventListener("pointerenter", enter);
    element.addEventListener("pointerleave", leave);
    return () => {
      element.removeEventListener("pointerenter", enter);
      element.removeEventListener("pointerleave", leave);
      // Next.js keeps a page that someone leaves, and may show it again.
      setPointer(undefined);
    };
  }, [followsKeys, isExample]);

  return useRender({
    render,
    ref: item,
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: "relative rounded-md",
        ...(isChosen && { "data-chosen": "" }),
        children: (
          <>
            {pointer && (
              <Background
                kind="pointed"
                className={cn("-z-2", followsKeys ? "bg-accent" : "bg-muted")}
                followsKeys={followsKeys}
                isLeaving={pointer === "leaving"}
                onGone={() => setPointer(undefined)}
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
  followsKeys = false,
  isLeaving = false,
  onGone,
}: {
  kind: Kind;
  className: string;
  followsKeys?: boolean;
  isLeaving?: boolean;
  onGone?: () => void;
}) {
  const group = useContext(GroupContext)!;
  const span = useRef<HTMLSpanElement>(null);
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });

  useLayoutEffect(() => {
    const element = span.current!;
    const holder = element.closest("[data-glide]")!;
    // Within the group, because that may stay in place while the page scrolls.
    const box = () => {
      const from = holder.getBoundingClientRect();
      const { x, y, width, height } = element.getBoundingClientRect();
      return new DOMRect(x - from.x, y - from.y, width, height);
    };
    const background = {
      place: () => ({
        box: box(),
        opacity: getComputedStyle(element).opacity,
      }),
      letGo: () => gone.current?.(),
    };

    // Next.js may have kept this page since it left in the middle of a glide.
    for (const side of ["top", "left", "right", "bottom"]) {
      element.style.removeProperty(side);
    }
    const from = group.take(kind, background);
    if (kind === "pointed") element.style.opacity = from?.opacity ?? "0";
    const spring = group.spring(followsKeys);
    const glide = from && glideFrom(from.box, box(), element, spring);
    return () => {
      group.leave(kind, background);
      glide?.stop();
    };
  }, [group, kind, followsKeys]);

  useEffect(() => {
    if (kind !== "pointed") return;
    let isCutShort = false;
    const fade = animate(
      span.current!,
      { opacity: isLeaving ? 0 : 1 },
      group.spring(followsKeys),
    );
    void fade.then(() => {
      if (isLeaving && !isCutShort) gone.current?.();
    });
    return () => {
      isCutShort = true;
      fade.stop();
    };
  }, [group, kind, followsKeys, isLeaving]);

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
function glideFrom(
  from: DOMRect,
  to: DOMRect,
  element: HTMLElement,
  spring: Transition,
) {
  // On phones, the menu may be closed.
  if (spring.duration === 0 || !from.width || !to.width) return;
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
  return animate(element, { top: 0, left: 0, right: 0, bottom: 0 }, spring);
}
