# ScrollArea TODO

## Goal

Track ScrollArea work with a single mandatory TODO format.

## Backlog

- [x] [M][P0][Area: Architecture][Owner: Unassigned][Target: Done] Build the root, the viewport, the scrollbar, the thumb and the corner over a native scroller.
- [x] [M][P0][Area: Interaction][Owner: Unassigned][Target: Done] Drag the thumb, and move by a page with a press and hold on the track, also in a right-to-left area.
- [x] [M][P0][Area: Accessibility][Owner: Unassigned][Target: Done] Make the viewport a tab stop while the content overflows, and hide the scrollbars from assistive technology.
- [x] [M][P0][Area: Performance][Owner: Unassigned][Target: Done] Move the thumb with a scroll timeline, and write no state while the content scrolls away from its edges.
- [x] [S][P1][Area: Interaction][Owner: Unassigned][Target: Done] Connect the scrollbars to the scroller of another component with `viewport`.
- [x] [S][P1][Area: Styling][Owner: Unassigned][Target: Done] Style the content element with `contentClass`, read the edges with `bind:context`, and keep the native scrollbar in a page with no script.
- [x] [M][P0][Area: Testing][Owner: Unassigned][Target: Done] Add coverage for the visibility, the pointer, the edges, RTL, nested areas, overlays, SSR and hydration.
