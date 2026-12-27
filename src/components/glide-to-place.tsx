"use client";

import { Component, type RefObject } from "react";

import { glideTiming, motionTime } from "@/lib/motion";

type Place = { x: number; y: number };
/** An item right before a change. */
type Seen = {
  element: HTMLElement;
  list: HTMLElement;
  at: Place;
  width: number;
  height: number;
  opacity: number;
};
type Before = {
  holder: HTMLElement;
  /** Where the holder's content started on the screen. */
  start: Place;
  /** Every item there was, also those too far away to be seen. */
  keys: Set<string>;
  seen: Map<string, Seen>;
};
type Glide = {
  element: HTMLElement;
  animation: Animation;
  frames: Keyframe[];
  to: Place;
};

/** How far from the screen, in pixels, items still glide: they may come on it. */
const NEARBY = 200;

type Holder = RefObject<HTMLElement | null>;

/** What glides in one holder. */
class Gliding {
  /** How many components have a hand in it. */
  users = 0;
  private before?: Before;
  private moved?: string;
  private glides = new Map<string, Glide>();
  /** Items that are gone, while they fade. */
  private leaving = new Map<string, HTMLElement>();

  constructor(private holder: Holder) {}

  look(moved?: string, lifted?: HTMLElement | null) {
    const holder = this.holder.current;
    if (!holder || this.before || motionTime() === 0) return;
    // Next.js may be about to show a page again that it kept.
    if (!holder.checkVisibility()) return;
    this.moved = moved;
    const items = itemsIn(holder);
    const keys = new Set([...nearby(items), ...this.glides.keys()]);
    if (moved) keys.add(moved);

    const start = startOf(holder);
    const seen = new Map<string, Seen>();
    const see = (key: string, element: HTMLElement) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      const isFading = this.glides.get(key)?.frames[0].opacity !== undefined;
      seen.set(key, {
        element,
        list: element.parentElement!,
        at: minus({ x, y }, start),
        width,
        height,
        opacity: isFading ? opacityOf(element) : 1,
      });
    };
    for (const key of keys) {
      const element = items.get(key);
      if (element) see(key, element);
    }
    if (moved && lifted) see(moved, lifted);
    this.before = { holder, start, keys: new Set(items.keys()), seen };
    // So that they're measured, and scrolled to, where they belong. Their time
    // goes on, for those that this change turns out not to move.
    for (const { animation } of this.glides.values()) show(animation, []);
  }

  glide() {
    const { before, moved } = this;
    const holder = this.holder.current;
    this.before = undefined;
    if (!before || !holder) return;
    const start = startOf(holder);
    const isSameHolder = holder === before.holder;
    const timing = glideTiming();
    // Something else shows the same items now.
    if (!isSameHolder) holder.animate({ opacity: [0, 1] }, timing);

    const items = itemsIn(holder);
    /** No further from the screen than needed, or it would only flash by. */
    const near = ({ x, y }: Place) => ({
      x,
      y: Math.max(
        -NEARBY - start.y,
        Math.min(y, innerHeight + NEARBY - start.y),
      ),
    });
    // Further to the right, an item would give the holder more to scroll.
    const right =
      getComputedStyle(holder).overflowX === "clip"
        ? Infinity
        : holder.scrollWidth;
    /** How far from its place an item starts and ends. */
    const measure = (element: HTMLElement, seen?: Seen) => {
      const { x, y, width } = element.getBoundingClientRect();
      const to = minus({ x, y }, start);
      if (!seen) return { to, first: NOWHERE, last: NOWHERE };
      const from = near(
        isSameHolder ? seen.at : minus(plus(seen.at, before.start), start),
      );
      from.x = Math.min(from.x, Math.max(to.x, right - width));
      return { to, first: minus(from, to), last: minus(near(to), to) };
    };
    /** The item that this one is in moves it along already. */
    const within = (parent: HTMLElement | null) => {
      const around = parent?.closest<HTMLElement>("[data-glides]");
      if (!around || !holder.contains(around)) return;
      const key = around.dataset.glides!;
      return {
        ...measure(around, before.seen.get(key)),
        isNew: !before.keys.has(key),
      };
    };

    const gone = [...before.seen].filter(
      ([key, { element, list }]) =>
        isSameHolder &&
        !items.has(key) &&
        !element.isConnected &&
        list.isConnected,
    );
    for (const [key, seen] of gone) {
      this.remove(key);
      putBack(seen);
    }
    const leaving = gone.map(([key, seen]) => {
      const { first } = measure(seen.element, seen);
      const { x, y } = minus(first, within(seen.list)?.first ?? NOWHERE);
      return { key, seen, transform: `translate(${x}px, ${y}px)` };
    });
    const after = [...new Set([...before.seen.keys(), ...nearby(items)])]
      .filter((key) => items.has(key))
      .map((key) => {
        const element = items.get(key)!;
        const seen = before.seen.get(key);
        const own = measure(element, seen);
        const around = within(element.parentElement);
        const returning = this.leaving.get(key);
        const opacity =
          seen?.opacity ??
          (returning
            ? opacityOf(returning)
            : isSameHolder && !around?.isNew
              ? 0
              : 1);
        return {
          key,
          element,
          to: minus(own.to, around?.to ?? NOWHERE),
          first: seen ? minus(own.first, around?.first ?? NOWHERE) : NOWHERE,
          last: seen ? minus(own.last, around?.last ?? NOWHERE) : NOWHERE,
          opacity,
        };
      });

    const earlier = this.glides;
    this.glides = new Map();
    for (const { key, element, to, first, last, opacity } of after) {
      this.remove(key);
      const glide = earlier.get(key);
      earlier.delete(key);
      if (glide?.element === element && isSame(glide.to, to)) {
        show(glide.animation, glide.frames);
        this.glides.set(key, glide);
        continue;
      }
      glide?.animation.cancel();
      if (isSame(first, last) && opacity === 1) continue;
      const frames = [
        { at: first, opacity },
        { at: last, opacity: 1 },
      ].map((frame) => ({
        transform: `translate(${frame.at.x}px, ${frame.at.y}px)`,
        ...(opacity < 1 && { opacity: frame.opacity }),
        ...(key === moved && { zIndex: 1 }),
      }));
      // It passes above the lists on its way too.
      const around = element.parentElement?.closest("[data-glides]");
      if (key === moved) around?.animate({ zIndex: [1, 1] }, timing);
      const animation = element.animate(frames, timing);
      const added = { element, animation, frames, to };
      this.glides.set(key, added);
      animation.onfinish = () => {
        if (this.glides.get(key) === added) this.glides.delete(key);
      };
    }
    for (const { animation } of earlier.values()) animation.cancel();

    for (const { key, seen, transform } of leaving) {
      const frames = [
        { transform, opacity: seen.opacity },
        { transform, opacity: 0 },
      ];
      // Faster, so that it doesn't blur what takes its place.
      const duration = timing.duration / 2;
      const animation = seen.element.animate(frames, { ...timing, duration });
      animation.onfinish = () => this.remove(key);
      this.leaving.set(key, seen.element);
    }
  }

  /** Lets one item glide from a place on the screen, above the others. */
  glideFrom(key: string, from: Place) {
    // Unless this is part of a change, which was looked at already.
    this.look(key);
    this.moved = key;
    const seen = this.before?.seen.get(key);
    if (seen) seen.at = minus(from, this.before!.start);
    this.glide();
  }

  private remove(key: string) {
    this.leaving.get(key)?.remove();
    this.leaving.delete(key);
  }

  stop() {
    for (const { animation } of this.glides.values()) animation.cancel();
    this.glides.clear();
    for (const key of [...this.leaving.keys()]) this.remove(key);
    this.before = undefined;
  }
}

/** Components with the same holder work together. */
const all = new WeakMap<Holder, Gliding>();
function glidingIn(holder: Holder) {
  const gliding = all.get(holder) ?? new Gliding(holder);
  all.set(holder, gliding);
  return gliding;
}

/** Lets an item of a holder glide to its place from another on the screen. */
export const glideFrom = (holder: Holder, key: string, from: Place) =>
  glidingIn(holder).glideFrom(key, from);

type Props = {
  /**
   * What holds the items, each with its own key in `data-glides`. They're in
   * lists from top to bottom, and each list has to be `relative`. An item can
   * hold a list of others. If another element takes over as the holder, items
   * glide from the one to the other.
   */
  holder: Holder;
  /** The item that's being moved. It glides from anywhere, above the others. */
  moved?: string;
  /** What's shown under the pointer instead of it, which it glides from. */
  lifted?: Holder;
};

/**
 * Lets items glide to where a change puts them, and fades those that are new or
 * gone. Render it in every component whose change does that, whatever the
 * reason. One that knows what's moved comes before the others. Only items on or
 * near the screen are measured, and those that were elsewhere before fade in.
 *
 * It's a class because only those can look at the page right before a change.
 */
export class GlideToPlace extends Component<Props> {
  componentDidMount() {
    glidingIn(this.props.holder).users++;
  }

  getSnapshotBeforeUpdate() {
    const { holder, moved, lifted } = this.props;
    glidingIn(holder).look(moved, lifted?.current);
    return null;
  }

  componentDidUpdate() {
    // Still before anything is drawn, but after the focus is back in its place,
    // for which the page may scroll.
    queueMicrotask(() => glidingIn(this.props.holder).glide());
  }

  // Also when Next.js keeps a page that someone leaves.
  componentWillUnmount() {
    const gliding = glidingIn(this.props.holder);
    if (--gliding.users === 0) gliding.stop();
  }

  render() {
    return null;
  }
}

/** Shows an item again that React removed, where it can't be used any more. */
function putBack({ element, list, width, height }: Seen) {
  for (const item of [element, ...element.querySelectorAll("[data-glides]")]) {
    item.removeAttribute("data-glides");
  }
  element.inert = true;
  Object.assign(element.style, {
    position: "absolute",
    top: 0,
    left: 0,
    margin: 0,
    boxSizing: "border-box",
    width: `${width}px`,
    height: `${height}px`,
  });
  // First, because the last item of a list can look different.
  list.prepend(element);
}

const NOWHERE: Place = { x: 0, y: 0 };
const plus = (a: Place, b: Place) => ({ x: a.x + b.x, y: a.y + b.y });
const minus = (a: Place, b: Place) => ({ x: a.x - b.x, y: a.y - b.y });
const opacityOf = (element: HTMLElement) =>
  parseFloat(getComputedStyle(element).opacity);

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

/** Where a holder's content starts on the screen, however it's scrolled. */
function startOf(holder: HTMLElement): Place {
  const { x, y } = holder.getBoundingClientRect();
  return { x: x - holder.scrollLeft, y: y - holder.scrollTop };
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
