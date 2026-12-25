# 03: The sidebar's selection glides

Status: resolved
Slice: 2 Gliding, menus and forms
Blocked by: 02
Spec: [spec.md](../spec.md)

## What to build

Opening a page makes the selected background in the sidebar glide to it, and a fainter one follows the mouse. This is the first use of Motion for React. It brings the shared part for gliding, one place for timing, and a complete stop for people who asked for less motion.

## Done when

- [x] The selected background glides and changes size between all links of the sidebar, also from one group to another
- [x] A fainter background follows the mouse, and fades when it leaves. Touch screens don't show it
- [x] Opening another page before the glide ends continues from where it is
- [x] The current page is still announced to screen readers as before
- [x] A page that isn't in the sidebar shows no selected background, and a Task's page selects its Project
- [x] With less motion, the background changes place at once and nothing fades
- [x] CSS and scripts take their timing from one place
- [x] The shared part is on the page of all components

## Notes

- Motion's own setting for reduced motion still lets things fade. The test for less motion expects 90 ms today, and now also covers the sidebar.

## Comments

2026-12-25: Built. `Glide` holds a group and `GlideItem` is one item of it. `/docs/components` shows them under Buttons.

- `--motion` in `globals.css` is now 250 ms, for everything that changes gradually, and CSS slows down towards the end instead of stopping at once. `motionSpring` gives Motion the same time.
- The spring is made from that time, without bounce, instead of from the prototype's three numbers. They would have been a second place that decides the time. It gets there about as fast.
- With less motion the time is 0, so nothing fades either. That also works when someone changes the setting while the app is open.
- A Task's page selects its Project, but only the Project's own page is announced as the current one, as before. A Project's settings select nothing, because they aren't in the sidebar.
- Motion's own way to share something between places (`layoutId`) isn't used. It measures from the top of the page, so the background came from off the screen when the page had been scrolled. Its remedy for that made the background skip ahead when the mouse left the link too soon. Now a new background starts where the last one was within its group.
- For 04: an item can't have a background of its own, because the gliding ones lie behind all items of the group.
- For later tickets: a setting around the whole app, such as Motion's `MotionConfig`, mustn't change right after the page loads. React then draws pages again that are still arriving, and for a moment they're there twice.
- The accessibility test waits until a menu has appeared before it measures contrast, now that this takes longer.
