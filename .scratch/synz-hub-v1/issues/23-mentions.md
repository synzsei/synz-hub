# 23: Mentions

Status: ready-for-agent
Slice: 6 Collaboration
Blocked by: 22
Spec: [spec.md](../spec.md)

## Done when

- [ ] Typing `@` in a Comment or description suggests current Members, and works by keyboard
- [ ] A mentioned Member is notified, unless they mentioned themselves
- [ ] Editing text only notifies Members who weren't already mentioned in it
- [ ] Someone both mentioned and assigned gets one Notification for that Comment
- [ ] Mentions show a Member's current name, even after they change it
- [ ] A Playwright test covers commenting and receiving a Notification

## Notes

- Store the User's id in the text, not their name.
