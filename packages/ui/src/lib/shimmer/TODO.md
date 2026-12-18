# Shimmer TODO

## Goal

Track Shimmer work with a single mandatory TODO format.

## Backlog

- [x] [M][P0][Area: Architecture][Owner: Unassigned][Target: Done] Create the `root`, `text`, `status` and `elapsed` parts with namespace exports and a shared context.
- [x] [S][P0][Area: Accessibility][Owner: Unassigned][Target: Done] Make the root a polite `role="status"` live region, and keep the sweep out of the page, thus it makes no announcement.
- [x] [S][P0][Area: Accessibility][Owner: Unassigned][Target: Done] Change the text of `Shimmer.Status` once per label, and hide `Shimmer.Elapsed` from the screen reader while it counts.
- [x] [S][P1][Area: Motion][Owner: Unassigned][Target: Done] Settle the sweep at the end of its pass, and show `prefers-reduced-motion` in `data-reduced-motion`.
- [x] [M][P0][Area: Testing][Owner: Unassigned][Target: Done] Add coverage for the attributes, the settle, the reduced motion, the cycle, the count, the timers, SSR and hydration.
- [ ] [S][P2][Area: Formatting][Owner: Unassigned][Target: Backlog] Write the default text of `Shimmer.Elapsed` in the locale of `LocaleProvider`.
