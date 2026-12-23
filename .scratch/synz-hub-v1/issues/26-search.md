# 26: Search with ⌘K

Status: ready-for-agent
Slice: 7 Finding things
Blocked by: 21
Spec: [spec.md](../spec.md)

## Done when

- [ ] `⌘K` or `Ctrl+K` opens search from anywhere, and a visible button does the same
- [ ] It finds Task Keys, titles, descriptions, Comments and Project names in the current Workspace only
- [ ] An exact Task Key comes first, including an old one
- [ ] A partly typed last word still matches
- [ ] Results show where the match was found and open by keyboard
- [ ] Results appear in under half a second with 10,000 Tasks
- [ ] Tests prove nothing from another Workspace is ever returned

## Notes

- Use Postgres full-text search, not a separate service.
