# Separator TODO

## Goal

Track Separator work with a single mandatory TODO format.

## Backlog

- [x] [S][P0][Area: Accessibility][Owner: Unassigned][Target: Done] Render `role="separator"` with `aria-orientation="vertical"` for a vertical line, and `role="none"` for a decorative one.
- [x] [S][P0][Area: Testing][Owner: Unassigned][Target: Done] Add coverage for the roles, the orientation, `bind:element` and SSR.
- [x] [M][P3][Area: API][Owner: Unassigned][Target: Done] Add the window splitter behind `value`: a tab stop with `aria-valuenow`, the arrow keys, `Home`, `End`, `Enter`, and a pointer drag along the parent.
- [x] [S][P1][Area: Behavior][Owner: Unassigned][Target: Done] Keep the line under the pointer in a drag: measure the pane that `aria-controls` names, and fall back to the parent without it.
