# 12: Build the design system

Status: resolved
Slice: 3 Visual direction
Blocked by: 05, 09, 10, 11
Spec: [spec.md](../spec.md)

Turn the chosen board into shared settings, and restyle every screen built so far.

## Done when

- [x] Color, type, spacing, corners, shadows and motion are defined once and used by every shadcn/ui component
- [x] Light and dark both work, following the device by default with a manual switch
- [x] A page shows every component in all its states
- [x] Motion is reduced for people who ask their device for less
- [x] Text and controls meet WCAG AA contrast in both modes
- [x] Sign-in, Workspace, Members and Invitation screens all use it

## Comments

2026-12-24: Built from A Workbench, for every screen up to 32. `src/app/globals.css` decides the colors, type, spacing, corners, shadow and motion, each color as a light and a dark version. Anything it doesn't define, such as `bg-red-500` or `rounded-xl`, has no effect. `src/app/globals.test.ts` checks the contrast.

- `/docs/components` shows every component in all its states, to anyone signed in. When a component is added, add it there.
- The switch is at the bottom of the sidebar, and under the forms before signing in. The choice is kept on the device, not in the account.
- Workspace pages now have a sidebar with everything in it. On phones it opens with a button.
- Unlike in the prototype, other Tasks don't slide aside while one is dragged. Measuring 500 of them would cost the smoothness that 19 asks for, to show 90 ms of motion.
- After each run on GitHub, "pictures" holds every screen on a phone, in light and in dark.
