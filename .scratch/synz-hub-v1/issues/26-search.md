# 26: Search with ⌘K

Status: resolved
Slice: 7 Finding things
Blocked by: 21
Spec: [spec.md](../spec.md)

## Done when

- [x] `⌘K` or `Ctrl+K` opens search from anywhere, and a visible button does the same
- [x] It finds Task Keys, titles, descriptions, Comments and Project names in the current Workspace only
- [x] An exact Task Key comes first, including an old one
- [x] A partly typed last word still matches
- [x] Results show where the match was found and open by keyboard
- [x] Results appear in under half a second with 10,000 Tasks
- [x] Tests prove nothing from another Workspace is ever returned

## Notes

- Use Postgres full-text search, not a separate service.

## Comments

2026-12-24: Built.
- The database keeps a searchable copy of each Task's and Comment's words, and updates it by itself. It treats every language the same, so "running" doesn't find "run".
- Every word must match, each from the start of a word, all in the same Task or Comment.
- Text is split at punctuation, so "plan" finds "example.com/plan".
- Each Task is found once: by its key, or else its title, description or newest Comment. Opening one found in a Comment goes right there.
- A mentioned person's name isn't part of the text, so searching for it doesn't find Mentions.
- It shows at most 20 Tasks and 5 Projects.
