# 11: Pages fade in, with gray shapes while they load

Status: ready-for-agent
Slice: 5 Pages
Blocked by: 03, 07
Spec: [spec.md](../spec.md)

## What to build

Opening another page leaves the sidebar still while the new page fades in. If it has to load first, gray shapes like that page show instead of "Loading…".

## Done when

- [ ] Every page in a Workspace fades in, and the sidebar doesn't fade, move or lose its scroll position
- [ ] Home, the board, the list, a Task's page and the other lists each have gray shapes that match their layout, so little moves when the page arrives
- [ ] A page that's ready at once never shows gray shapes
- [ ] Screen readers hear once that the page is loading, and nothing of the shapes
- [ ] The scroll position, the focus and the skip link work as before
- [ ] Going to another page before the last one has loaded works
- [ ] With less motion, pages change at once and the shapes are still

## Notes

- React's view transitions run on links and the router, but not on the browser's back button. Read the guide on view transitions that comes with the installed Next.js.
