// @vitest-environment node
import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
/** Each color's light and dark version. Some are the same in both. */
const colors = new Map(
  [
    ...css.matchAll(
      /--([\w-]+): (?:light-dark\()?(#[\da-f]{6})(?:, (#[\da-f]{6})\))?;/g,
    ),
  ].map(([, name, light, dark = light]) => [name, { light, dark }]),
);

/** Everything that text, edges and marks can lie on. */
const SURFACES = [
  "background",
  "card",
  "card-lit",
  "popover",
  "muted",
  "accent",
];

/** How bright a color is, as WCAG 2 defines it. */
function luminance(hex: string) {
  const [red, green, blue] = [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((part) =>
      part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4,
    );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a: string, b: string) {
  const [dark, light] = [luminance(a), luminance(b)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

test("the contrast of black on white is 21, as WCAG says", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
});

describe.each(["light", "dark"] as const)("in %s mode", (mode) => {
  const between = (a: string, b: string) =>
    contrast(colors.get(a)![mode], colors.get(b)![mode]);

  test.each([
    ...SURFACES.flatMap((surface) => [
      ["foreground", surface],
      ["muted-foreground", surface],
      ["destructive", surface],
    ]),
    ["primary-foreground", "primary"],
    ["primary-foreground", "primary-hover"],
    ["destructive-surface-foreground", "destructive-surface"],
    ["today-foreground", "today"],
  ])("%s can be read on %s", (text, surface) => {
    expect(between(text, surface)).toBeGreaterThanOrEqual(4.5);
  });

  test.each([
    ["input", "background"],
    ["input", "card"],
    ["input", "card-lit"],
    ["input", "popover"],
    ["input", "muted"],
    // What's drawn on a mark, such as Done's check.
    ["card", "primary"],
    ["card", "done"],
    ["card", "destructive"],
    ...SURFACES.flatMap((surface) => [
      ["gray", surface],
      ["primary", surface],
      ["done", surface],
    ]),
  ])("an edge, focus or mark in %s stands out on %s", (edge, surface) => {
    expect(between(edge, surface)).toBeGreaterThanOrEqual(3);
  });
});
