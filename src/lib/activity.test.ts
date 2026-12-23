import { expect, test } from "vitest";

import { describeActivity } from "@/lib/activity";
import type { ActivityField } from "@/lib/task-rules";

test.each<[ActivityField, string | null, string | null, string]>([
  ["created", null, null, "created this Task"],
  ["title", "Old", "New", "renamed this from “Old” to “New”"],
  ["description", null, null, "edited the description"],
  ["status", "Todo", "Done", "moved this from Todo to Done"],
  ["project", "WEB-1", "APP-2", "moved this from WEB-1 to APP-2"],
  ["assignee", null, "Sam", "assigned this to Sam"],
  ["assignee", "Sam", "Alex", "reassigned this from Sam to Alex"],
  ["assignee", "Sam", null, "unassigned Sam"],
  ["priority", "none", "high", "changed the Priority from None to High"],
  ["due date", null, "2027-01-05", "set the Due Date to Jan 5"],
  [
    "due date",
    "2027-01-05",
    "2028-02-29",
    "changed the Due Date from Jan 5 to Feb 29, 2028",
  ],
  ["due date", "2027-01-05", null, "removed the Due Date"],
])("%s from %s to %s", (field, oldValue, newValue, sentence) => {
  const entry = { kind: "activity" as const, id: 1, field, oldValue, newValue };
  expect(describeActivity(entry, "2027-06-01")).toBe(sentence);
});
