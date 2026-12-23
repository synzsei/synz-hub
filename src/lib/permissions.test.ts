import { expect, test } from "vitest";

import {
  type Action,
  can,
  manageableRoles,
  type Role,
} from "@/lib/permissions";

// Copied from the spec, one line per row, so the two can be compared.
const table: [Action, contributor: boolean, admin: boolean, owner: boolean][] =
  [
    ["edit projects", true, true, true],
    ["edit tasks", true, true, true],
    ["write comments", true, true, true],
    ["delete others' comments", false, true, true],
    ["trash projects", false, true, true],
    ["manage members", false, true, true],
    ["manage owners", false, false, true],
    ["delete workspace", false, false, true],
    // Not a row of the table, but number 10 of the details below it.
    ["rename workspace", false, true, true],
  ];

test.each(table)(
  "%s: Contributor %s, Admin %s, Owner %s",
  (action, contributor, admin, owner) => {
    expect(can("contributor", action)).toBe(contributor);
    expect(can("admin", action)).toBe(admin);
    expect(can("owner", action)).toBe(owner);
  },
);

test.each<[Role, Role[]]>([
  ["contributor", []],
  ["admin", ["admin", "contributor"]],
  ["owner", ["owner", "admin", "contributor"]],
])("a Member who is %s manages %j", (role, managed) => {
  expect(manageableRoles(role)).toEqual(managed);
});
