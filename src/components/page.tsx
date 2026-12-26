"use client";

import {
  type RefObject,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";

import { AnnounceLoading } from "@/components/loading";
import { motionTime } from "@/lib/motion";

const never = () => () => {};

/**
 * Fades in what a page consists of, each time it's opened. This isn't one of
 * React's view transitions: nothing that one of those changes can be pressed
 * until it ends, and the next page has to wait for it too.
 */
function useFadeIn(part: RefObject<HTMLElement | null>) {
  const isFromServer = useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
  /** What the server drew was already seen before React started. */
  const isSeen = useRef(isFromServer);
  useLayoutEffect(() => {
    if (isSeen.current) {
      isSeen.current = false;
      return;
    }
    const fade = part.current!.animate(
      { opacity: [0, 1] },
      { duration: motionTime(), easing: "ease-out" },
    );
    return () => fade.cancel();
  }, [part]);
}

const layout = "flex min-w-0 grow flex-col gap-4";

/** Everything on a page of a Workspace. */
export function Page({ children }: { children: React.ReactNode }) {
  const page = useRef<HTMLDivElement>(null);
  useFadeIn(page);
  return (
    <div ref={page} data-slot="page" className={layout}>
      {children}
    </div>
  );
}

/** The shapes of a page that loads. Screen readers only hear that it does. */
export function Shapes({ children }: { children: React.ReactNode }) {
  const shapes = useRef<HTMLDivElement>(null);
  // Before it fades in, because cleaning that up ends it.
  useLayoutEffect(() => {
    const element = shapes.current!;
    return () => fadeAway(element);
  }, []);
  useFadeIn(shapes);
  return (
    <>
      <AnnounceLoading />
      <div ref={shapes} aria-hidden data-slot="shapes" className={layout}>
        {children}
      </div>
    </>
  );
}

/**
 * Lets shapes fade away below the page that replaces them. Its cards would blink
 * otherwise, because they're where those of the shapes were. React removes the
 * shapes themselves, so this is a copy.
 */
function fadeAway(shapes: HTMLElement) {
  const time = motionTime();
  const { top, left, right, width, height } = shapes.getBoundingClientRect();
  if (time === 0 || width === 0) return;

  const holder = shapes.parentElement!;
  const from = holder.getBoundingClientRect();
  const copy = shapes.cloneNode(true) as HTMLElement;
  copy.dataset.slot = "leaving-shapes";
  Object.assign(copy.style, {
    position: "absolute",
    zIndex: "-1",
    pointerEvents: "none",
    top: `${top - from.top}px`,
    // Both, so that it still fits if the window changes.
    left: `${left - from.left}px`,
    right: `${from.right - right}px`,
    height: `${height}px`,
  });
  // It goes on breathing from where they are.
  const breath = shapes
    .querySelector('[data-slot="shape"]')
    ?.getAnimations()[0]?.currentTime;
  copy.style.setProperty("--breathed", `-${Number(breath ?? 0)}ms`);
  holder.prepend(copy);
  const fade = copy.animate(
    { opacity: [Number(getComputedStyle(shapes).opacity), 0] },
    // Slowly at first, until the page covers it.
    { duration: time, easing: "ease-in" },
  );
  const remove = () => copy.remove();
  fade.finished.then(remove, remove);
}
