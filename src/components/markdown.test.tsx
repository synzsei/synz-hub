import { render } from "@testing-library/react";
import { expect, test } from "vitest";

import { Markdown } from "@/components/markdown";

const html = (text: string) =>
  render(<Markdown>{text}</Markdown>).container.querySelector(".markdown")!;

test("markdown is shown as formatted text", () => {
  const shown = html("# Plan\n\n- [x] **Bold** step\n\nhttps://example.com");
  expect(shown.querySelector("h3")).toHaveProperty("textContent", "Plan");
  expect(shown.querySelector("li strong")).toHaveProperty(
    "textContent",
    "Bold",
  );
  expect(shown.querySelector("input[type=checkbox]")).toHaveProperty(
    "disabled",
    true,
  );
  expect(shown.querySelector("a")?.getAttribute("href")).toBe(
    "https://example.com",
  );
});

test.each([
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "<a href='javascript:alert(1)'>x</a>",
  "[x](javascript:alert(1))",
  "[x](JaVaScRiPt:alert(1))",
  "[x](&#106;avascript:alert(1))",
  "[x](data:text/html,<script>alert(1)</script>)",
  "![x](javascript:alert(1))",
  "<javascript:alert(1)>",
  "[x]: javascript:alert(1)\n\n[x]",
  "![x](https://example.com/track.png)",
])("%j can't run a script or load anything", (text) => {
  const shown = html(text);
  expect(shown.querySelector("script, img, iframe, style")).toBeNull();
  for (const element of shown.querySelectorAll("*")) {
    for (const { name, value } of element.attributes) {
      expect(name).not.toMatch(/^on/);
      expect(value).not.toMatch(/^\s*(javascript|data):/i);
    }
  }
});

test("Mentions show names, also in code, and never as markdown", () => {
  const id = "00000001-0000-4000-8000-000000000000";
  const { container } = render(
    <Markdown people={[{ userId: id, name: "*Dana* [x](y)" }]}>
      {`**Ask @{${id}}**, \`@{${id}}\``}
    </Markdown>,
  );
  expect(container.textContent).toBe("Ask @*Dana* [x](y), @*Dana* [x](y)");
  expect(container.querySelector("strong .mention")?.innerHTML).toBe(
    "@*Dana* [x](y)",
  );
});
