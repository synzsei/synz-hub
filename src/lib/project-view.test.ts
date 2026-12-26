import { expect, test, vi } from "vitest";

import {
  PROJECT_VIEW_COOKIE,
  projectView,
  projectViewScript,
} from "@/lib/project-view";

const iPhone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1";
const android =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
const mac =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

test("phones open to the list and everything else to the board", () => {
  expect(projectView(undefined, iPhone)).toBe("list");
  expect(projectView(undefined, android)).toBe("list");
  expect(projectView(undefined, mac)).toBe("board");
  expect(projectView(undefined, null)).toBe("board");
});

test("the last choice wins, unless it means nothing", () => {
  expect(projectView("board", iPhone)).toBe("board");
  expect(projectView("list", mac)).toBe("list");
  expect(projectView("calendar", mac)).toBe("board");
});

test("the shapes that show before React runs are those of the same view", () => {
  const userAgent = vi.spyOn(navigator, "userAgent", "get");
  for (const device of [iPhone, android, mac]) {
    userAgent.mockReturnValue(device);
    for (const chosen of [undefined, "board", "list", "calendar"]) {
      document.cookie = `${PROJECT_VIEW_COOKIE}=${chosen ?? "; max-age=0"}`;
      new Function(projectViewScript)();
      expect(
        document.documentElement.dataset.view,
        `${chosen} on ${device}`,
      ).toBe(projectView(chosen, device));
    }
  }
});
