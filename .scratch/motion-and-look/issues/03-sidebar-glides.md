# 03: The sidebar's selection glides

Status: ready-for-agent
Slice: 2 Gliding, menus and forms
Blocked by: 02
Spec: [spec.md](../spec.md)

## What to build

Opening a page makes the selected background in the sidebar glide to it, and a fainter one follows the mouse. This is the first use of Motion for React. It brings the shared part for gliding, one place for timing, and a complete stop for people who asked for less motion.

## Done when

- [ ] The selected background glides and changes size between all links of the sidebar, also from one group to another
- [ ] A fainter background follows the mouse, and fades when it leaves. Touch screens don't show it
- [ ] Opening another page before the glide ends continues from where it is
- [ ] The current page is still announced to screen readers as before
- [ ] A page that isn't in the sidebar shows no selected background, and a Task's page selects its Project
- [ ] With less motion, the background changes place at once and nothing fades
- [ ] CSS and scripts take their timing from one place
- [ ] The shared part is on the page of all components

## Notes

- Motion's own setting for reduced motion still lets things fade. The test for less motion expects 90 ms today, and now also covers the sidebar.
