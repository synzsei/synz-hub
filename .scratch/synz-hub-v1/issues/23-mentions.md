# 23: Mentions

Status: resolved
Slice: 6 Collaboration
Blocked by: 22
Spec: [spec.md](../spec.md)

## Done when

- [x] Typing `@` in a Comment or description suggests current Members, and works by keyboard
- [x] A mentioned Member is notified, unless they mentioned themselves
- [x] Editing text only notifies Members who weren't already mentioned in it
- [x] Someone both mentioned and assigned gets one Notification for that Comment
- [x] Mentions show a Member's current name, even after they change it
- [x] A Playwright test covers commenting and receiving a Notification

## Notes

- Store the User's id in the text, not their name.

## Comments

2026-12-24: Built.
- Saved text holds `@{User id}`. Forms show the name, and turn it back into the id. `src/lib/mentions.ts` does both.
- Two Members with the same name are suggested with their email.
- Typing a full name after "@" mentions someone too, without choosing a suggestion.
- The server refuses new Mentions of anyone who isn't a Member now. Old ones stay when a text is edited.
- Assigned and mentioned in one change is one Notification too.
