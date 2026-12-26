"use client";

import { Component, type RefObject } from "react";

import { glideTiming, motionTime } from "@/lib/motion";

type Props = {
  /**
   * What holds the items, each with its own key in `data-glides`. They're in
   * lists from top to bottom, and each list has to be `relative`.
   */
  holder: RefObject<HTMLElement | null>;
  /** The item that's being moved. It glides from anywhere, above the others. */
  moved?: string;
  /** What's shown under the pointer instead of it, which it glides from. */
  lifted?: RefObject<HTMLElement | null>;
};

type Place = { x: number; y: number };
type Glide = {
  element: HTMLElement;
  animation: Animation;
  frames: Keyframe[];
  to: Place;
};

/** How far from the screen, in pixels, items still glide: they may come on it. */
const NEARBY = 200;

/**
 * Lets items glide to where a change puts them. Render it in the component whose
 * change moves them, whatever the reason. Only items on or near the screen are
 * measured, and those that were elsewhere before are in their place at once.
 *
 * It's a class because only those can look at the page right before a change.
 */
export class GlideToPlace extends Component<Props> {
  /** Where items were seen before a change. */
  private before?: Map<string, Place>;
  private glides = new Map<string, Glide>();

  getSnapshotBeforeUpdate() {
    this.lookBefore();
    return null;
  }

  componentDidUpdate() {
    // Still before anything is drawn, but after the focus is back in its place,
    // for which the page may scroll.
    queueMicrotask(() => this.glide());
  }

  // Also when Next.js keeps a page that someone leaves.
  componentWillUnmount() {
    for (const { animation } of this.glides.values()) animation.cancel();
    this.glides.clear();
    this.before = undefined;
  }

  render() {
    return null;
  }

  private lookBefore() {
    const holder = this.props.holder.current;
    if (!holder || this.before || motionTime() === 0) return;
    // Next.js may be about to show a page again that it kept.
    if (!holder.checkVisibility()) return;
    const { moved, lifted } = this.props;
    const items = itemsIn(holder);
    const seen = new Set([...nearby(items), ...this.glides.keys()]);
    if (moved) seen.add(moved);

    const placeOf = placesIn(holder);
    this.before = new Map();
    for (const key of seen) {
      const element = items.get(key);
      if (element) this.before.set(key, placeOf(element));
    }
    if (moved && lifted?.current) {
      this.before.set(moved, placeOf(lifted.current));
    }
    // So that they're measured, and scrolled to, where they belong. Their time
    // goes on, for those that this change turns out not to move.
    for (const { animation } of this.glides.values()) show(animation, []);
  }

  private glide() {
    const { before } = this;
    const holder = this.props.holder.current;
    this.before = undefined;
    if (!before || !holder) return;
    const items = itemsIn(holder);
    const placeOf = placesIn(holder);
    const after = Array.from(before, ([key, from]) => {
      const element = items.get(key);
      return { key, from, element, to: element && placeOf(element) };
    });

    const top = holder.getBoundingClientRect().top - holder.scrollTop;
    /** No further from the screen than needed, or it would only flash by. */
    const near = ({ x, y }: Place) => ({
      x,
      y: Math.max(-NEARBY - top, Math.min(y, innerHeight + NEARBY - top)),
    });
    const timing = glideTiming();
    const earlier = this.glides;
    this.glides = new Map();
    for (const { key, element, from, to } of after) {
      const last = earlier.get(key);
      if (last && to && last.element === element && isSame(last.to, to)) {
        show(last.animation, last.frames);
        this.glides.set(key, last);
        continue;
      }
      last?.animation.cancel();
      if (!element || !to) continue;
      const [start, end] = [near(from), near(to)];
      if (isSame(start, end)) continue;
      const frames = [start, end].map(({ x, y }) => ({
        transform: `translate(${x - to.x}px, ${y - to.y}px)`,
        ...(key === this.props.moved && { zIndex: 1 }),
      }));
      const animation = element.animate(frames, timing);
      const glide = { element, animation, frames, to };
      this.glides.set(key, glide);
      animation.onfinish = () => {
        if (this.glides.get(key) === glide) this.glides.delete(key);
      };
    }
  }
}

const show = (animation: Animation, frames: Keyframe[]) =>
  (animation.effect as KeyframeEffect).setKeyframes(frames);

/** Less than a pixel apart can't be seen. */
const isSame = (a: Place, b: Place) =>
  Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;

const itemsIn = (holder: HTMLElement) =>
  new Map(
    Array.from(
      holder.querySelectorAll<HTMLElement>("[data-glides]"),
      (item) => [item.dataset.glides!, item],
    ),
  );

/** Measures where things are drawn in a holder, however it's scrolled. */
function placesIn(holder: HTMLElement) {
  const { x, y } = holder.getBoundingClientRect();
  const [left, top] = [x - holder.scrollLeft, y - holder.scrollTop];
  return (element: HTMLElement): Place => {
    const box = element.getBoundingClientRect();
    return { x: box.x - left, y: box.y - top };
  };
}

/** The keys of the items on or near the screen, without measuring the others. */
function nearby(items: Map<string, HTMLElement>): string[] {
  const lists = Map.groupBy(items, ([, item]) => item.parentElement!);
  return Array.from(lists, ([list, entries]) => {
    const { left, right } = list.getBoundingClientRect();
    if (right < -NEARBY || left > innerWidth + NEARBY) return [];
    const inList = entries.map(([, item]) => item);
    return entries
      .slice(
        countAbove(inList, -NEARBY, 1),
        countAbove(inList, innerHeight + NEARBY, 0),
      )
      .map(([key]) => key);
  }).flat();
}

/**
 * How many items of a list have their middle above a height on the screen, or
 * another `part` of them. It counts where they belong, also while they glide.
 */
export function countAbove(
  items: HTMLElement[],
  y: number,
  part = 0.5,
): number {
  const list = items[0]?.offsetParent;
  if (!list) return 0;
  const { top } = list.getBoundingClientRect();
  let [low, high] = [0, items.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    const { offsetTop, offsetHeight } = items[middle];
    if (top + offsetTop + offsetHeight * part < y) low = middle + 1;
    else high = middle;
  }
  return low;
}
