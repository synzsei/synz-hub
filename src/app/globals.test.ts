// @vitest-environment node
import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
/** Each color's light and dark version. */
const colors = new Map(
  [
    ...css.matchAll(/--([\w-]+): light-dark\((#[\da-f]{6}), (#[\da-f]{6})\)/g),
  ].map(([, name, light, dark]) => [name, { light, dark }]),
);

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
    ["foreground", "background"],
    ["foreground", "muted"],
    ["foreground", "accent"],
    ["foreground", "popover"],
    ["muted-foreground", "background"],
    ["muted-foreground", "muted"],
    ["muted-foreground", "accent"],
    ["muted-foreground", "popover"],
    ["primary-foreground", "primary"],
    ["primary-foreground", "primary-hover"],
    ["destructive", "background"],
    ["destructive", "muted"],
    ["destructive", "accent"],
    ["destructive", "destructive-muted"],
  ])("%s can be read on %s", (text, surface) => {
    expect(between(text, surface)).toBeGreaterThanOrEqual(4.5);
  });

  test.each([
    ["input", "background"],
    ["input", "popover"],
    ["primary", "background"],
    ["primary", "muted"],
    ["primary", "accent"],
    ["primary", "popover"],
  ])("a field's edge or focus in %s stands out on %s", (edge, surface) => {
    expect(between(edge, surface)).toBeGreaterThanOrEqual(3);
  });
});
